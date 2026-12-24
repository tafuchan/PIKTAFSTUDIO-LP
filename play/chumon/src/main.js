/* 注文の多い料理店 */
import * as THREE from 'three';
import { Post } from './post.js';
import { loadRoom, measure, dispose } from './rooms.js';
import { Walker, damp } from './walk.js';
import { wind, retry } from './materials.js';
import { audio } from './audio.js';
import { ui } from './ui.js';
import { Lens } from './lens.js';
import field from './r_field.js';
import hall from './r_hall.js';
import mirror from './r_mirror.js';
import gun from './r_gun.js';
import safe from './r_safe.js';
import perfume from './r_perfume.js';
import salt from './r_salt.js';
import plate from './r_plate.js';
import endField from './r_end.js';
import { Gent } from './gent.js';
import { blank } from './r_blank.js';
import { calm, arriveAs } from './stage.js';
const $ = (s) => document.querySelector(s);
const ORDER = ['field', 'hall', 'mirror', 'gun', 'safe', 'perfume', 'salt', 'plate'], MADE = { field, hall, mirror, gun, safe, perfume, salt, plate, end: endField };
/* 筋書きがまだ無い部屋も、中を見られるようにする */
const SCRIPTS = new Proxy(MADE, { get: (o, k) => o[k] || (o[k] = blank(k)) });

const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#171018');
const camera = new THREE.PerspectiveCamera(70, 1, .03, 80); scene.add(camera);
const post = new Post(renderer), me = new Walker(camera), ray = new THREE.Raycaster();
const app = { scene, camera, post, me, audio, ui, renderer, room: null, script: null, handle: null, t: 0, flags: { mud: true }, damp, shake: 0, target: null };
window.__chumon = app; app.lens = new Lens(renderer, post);
/* 操作を受けつけない区間。重なってもよいように数で持つ */
let locks = 0; app.grab = () => { locks++; }; app.free = () => { locks = Math.max(0, locks - 1); }; Object.defineProperty(app, 'busy', { get: () => locks > 0 });

/* ---------- 画面の大きさと解像度 ---------- */
let dpr = Math.min(window.devicePixelRatio || 1, 1.5); const Q = new URLSearchParams(location.search); if (Q.has('dpr')) dpr = +Q.get('dpr');
function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); post.size(Math.round(w * dpr), Math.round(h * dpr));
    const a = w / h; camera.aspect = a; camera.fov = a < .8 ? 75 : a > 1.2 ? 62 : 75 - 13 * (a - .8) / .4; camera.updateProjectionMatrix(); app.w = w; app.h = h;
}
addEventListener('resize', resize); resize();

/* ---------- 部屋: 今の部屋を原点に置き、次の部屋は扉の向こうに置いておく ---------- */
const WALL = .16, held = new Map(); let looping = false; app.order = ORDER;
const nextTick = () => looping ? new Promise((r) => app.anim(.001, () => { }, r)) : Promise.resolve();
/* うらで読みこむ。同じ部屋を2度読まない */
let loading = 0; app.load = (id) => { if (!held.has(id)) { loading++; const p = (async () => {
    const sc = SCRIPTS[id], room = await loadRoom(sc.dir || id, renderer, id); room.script = sc; room.root.visible = false; room.exit = room.info.exit || [0, 0]; room.targets = [];
    await sc.setup(app, room); await renderer.compileAsync(room.root, camera, scene); scene.add(room.root); room.root.updateMatrixWorld(true);
    await measure(renderer, scene, room, new THREE.Vector3(0, 1.5, -room.info.len / 2), sc.probes, nextTick); room.ready = true; return room;
})(); held.set(id, p); p.finally(() => { loading--; slow = []; }).catch(() => { }); p.catch(() => { if (held.get(id) === p) held.delete(id); }); } return held.get(id); };
app.drop = (room) => { if (!room || room === app.room || room === app.next) return; held.delete(room.id); room.script.leave && room.script.leave(app, room); dispose(room); if (app.prev === room) app.prev = null; };
/* 次の部屋を扉の向こうに置いて、見えるようにする。door = 戸口 {x, y, w, h}（今の部屋の座標） */
const entryOf = (n) => n.script.entry || n.info.entry, eyeOf = (n) => (n.info.eye || 1.57) - (app.flags.bare ? .03 : 0);
const doorOf = (room) => room.info.door || { x: room.script.exitX ?? 0, y: room.info.len, w: .95, h: 2.15 };
app.reveal = async (id = app.nextId) => {
    if (!id) return null; const n = await app.load(id), c = app.room, d = doorOf(c); if (app.next === n && n.root.visible) return n; app.next = n;
    n.off = { x: d.x, z: -(d.y + WALL) }; n.root.position.set(n.off.x, 0, n.off.z); n.root.updateMatrixWorld(true); n.portal.value.set(d.x - d.w / 2, d.x + d.w / 2, d.h, -d.y); n.portalOn.value = 1; n.root.visible = true; (n.node.doors || []).forEach((o) => { o.visible = false; }); n.script.peek && n.script.peek(app, n); return n;
};
/* 今いる部屋を切りかえる。見た目は何も変わらない */
function become(n, d) {
    const c = app.room, { x, z } = n.off || { x: 0, z: 0 }; n.root.position.set(0, 0, 0); n.portalOn.value = 0;
    if (c) { c.root.position.set(-x, 0, -z); if (d) { c.portal.value.set(-d.w / 2, d.w / 2, d.h, 0); c.portalOn.value = -1; } c.root.updateMatrixWorld(true); app.prev = c; app.follow = null; if (!d) c.portalOn.value = 0; (c.node.doors_next || []).forEach((o) => { o.visible = false; }); (n.node.doors || []).forEach((o) => { o.visible = true; }); }
    n.root.updateMatrixWorld(true); n.info.boxes = n.info.boxes || []; if (!n.gentBox) { n.gentBox = [0, 0, -9]; n.info.boxes.push(n.gentBox); } me.setRoom(n.info); me.shift(x, z); camera.position.x -= x; camera.position.z -= z; camera.updateMatrixWorld(true); const G = app.gent; if (G) { G.x -= x; G.z -= z; if (G.path) { G.path.x -= x; G.path.z -= z; } G.pr = n.pr; G.key = n.script.key; arriveAs(app, n.id); }
    scene.environment = n.env; app.room = n; app.script = n.script; app.next = null; app.nextId = Q.get('next') || n.script.next || null; app.targets = n.targets; app.floor = n.script.floor || 'tile'; audio.mood && audio.mood(n.id); n.root.visible = true;
}
/* 扉をくぐる。扉が開き、連れが先に入り、そのあとを止まらずに歩いていく。暗転なし */
app.pass = async ({ open, sec, gentFirst = true, to } = {}) => {
    if (app.passing) return; app.passing = true; app.grab(); app.follow = null; const c = app.room, d = doorOf(c), G = app.gent; const n = await app.reveal(to).catch(() => null); if (!n) { app.free(); app.passing = false; return; }
    const e = entryOf(n), nx = n.off.x, nz = n.off.z, mark = n.script.mark; let crossed = false; const cross = new Promise((r) => { app.onCross = () => { crossed = true; r(); }; }); app.crossAt = -(d.y + WALL * .5);
    const walk = (x, y, f) => Object.getPrototypeOf(G).walkTo.call(G, x, y, f); G.walkTo = () => new Promise(() => { }); G.ik.L = G.ik.R = G.extra = G.grip = G.look = null; G.set({}); G.shiver = 0; G.emote({ smile: 1 }); calm();
    const opened = open ? open(n) : null; if (gentFirst && G.root.visible) { G.speed = 1.6; const run = async () => { await walk(d.x, d.y - .25); await walk(crossed ? 0 : nx, crossed ? .75 : -nz + .75); if (mark) { const o = crossed ? { x: 0, y: 0 } : { x: nx, y: -nz }; await walk(mark.x + o.x, mark.y + o.y, mark.yaw === undefined ? null : Math.PI - mark.yaw * Math.PI / 180); } G.speed = .95; }; app.gentIn = run(); await after(Math.min(2.4, Math.max(.7, Math.hypot(G.x - d.x, G.z + d.y) / 1.5 - Math.hypot(me.x - d.x, me.z + d.y) / 2 + .9))); } else await after(.5);
    const far = Math.hypot(me.x - d.x, me.z + d.y) > .9; const pts = [...(far ? [[d.x, -(d.y - .55)]] : []), [d.x, -(d.y + .08)], [nx, nz - .55], [nx + e.pos[0], nz - e.pos[1]]];
    let L = 0, a = [me.x, me.z]; for (const p of pts) { L += Math.hypot(p[0] - a[0], p[1] - a[1]); a = p; }
    const ride = me.ride(pts, { yaw: -e.yaw * Math.PI / 180, pitch: e.pitch * Math.PI / 180, eye: eyeOf(n) }, sec || Math.max(1.8, L / 1.45)); if (gentFirst && me.tw) me.tw.pace = () => { const dx = G.x - me.x, dz = G.z - me.z, q = Math.hypot(dx, dz), front = (-Math.sin(me.yaw) * dx - Math.cos(me.yaw) * dz) / (q || 1); return front > .35 ? Math.max(.06, Math.min(1, (q - .75) / .5)) : 1; }; await cross; await ride; await opened;
    app.free(); app.passing = false; delete G.walkTo; G.speed = .95; n.script.start && n.script.start(app, n);
};
/* 毎フレーム: 敷居をまたいだか */
let purrNow = 0; function purrTick(dt) { purrNow = damp(purrNow, app.purr || 0, .8, dt); if (Math.abs(purrNow - (purrTick.p || 0)) > .003) audio.set('purr', purrTick.p = purrNow); }
function crossing() { if (app.crossAt === undefined || !app.next || me.z > app.crossAt) return; const d = doorOf(app.room), n = app.next; app.crossAt = undefined; become(n, d); app.onCross(); n.script.enter && n.script.enter(app, n); const c = app.prev; after(n.script.shutAfter ?? 1.0).then(async () => { n.script.shut && await n.script.shut(app, n); c.root.visible = false; app.drop(c); if (app.nextId) app.load(app.nextId).catch(console.error); }); }
app.begin = async (id) => { const gp = app.gent ? null : retry(() => Gent.load()); gp && gp.catch(() => { }); const n = await app.load(id); if (!app.gent) { app.gent = await gp; scene.add(app.gent.root); } app.gent.root.visible = true; for (const o of [app.room, app.next, app.prev]) if (o && o !== n) { app.next = null; const q = app.room; app.room = n; app.drop(o); app.room = q === o ? null : q; } app.prev = null; app.room = null; become(n, null); const e = entryOf(n); me.place(e.pos[0], e.pos[1], e.yaw, e.pitch); me.eye = eyeOf(n); me.update(0); const k = n.script.mark; if (k) app.gent.place(k.x, k.y, k.yaw || 0); n.script.enter && n.script.enter(app, n); };
/* 部屋を半回転させて置きなおす（見た目は変わらない）。うしろの扉から出ていくときに使う。このあと扉は { x: 0, y: 0 } */
app.flip = () => {
    const c = app.room, G = app.gent; c.root.rotation.y += Math.PI; c.root.updateMatrixWorld(true); me.x *= -1; me.z *= -1; me.yaw += Math.PI; me.poly = me.poly.map(([x, z]) => [-x, -z]); me.boxes.forEach((b) => { if (b[2] > 0) { b[0] *= -1; b[1] *= -1; } });
    G.x *= -1; G.z *= -1; G.yaw += Math.PI; if (G.wantYaw !== null) G.wantYaw += Math.PI; if (G.path) { G.path.x *= -1; G.path.z *= -1; } c.pr = c.pr.map((p) => ({ x: -p.x, z: -p.z, sh: p.sh.map((v, i) => v.clone().multiplyScalar(i > 1 && i < 6 ? -1 : 1)) })); G.pr = c.pr; const k = c.script.key; G.key = { ...k, x: -k.x, y: -k.y };
    for (const m of Object.values(c.mats)) if (m.envMapRotation) m.envMapRotation.y += Math.PI; c.flipped = !c.flipped; c.info.door = { x: 0, y: 0, w: .95, h: 2.15 }; me.update(0); camera.updateMatrixWorld(true);
};
/* 今の部屋が上から煙になって消え、下から次の景色があらわれる。カメラはそのまま。at = 次の景色の座標で、今の部屋の原点にあたる所。keep = 消えずに残る箱 [x0,x1,y0,y1]（今の座標） */
app.melt = async ({ to = 'end', at = [0, 0], sec = 5, keep, onLevel } = {}) => {
    const c = app.room, n = await app.load(to); n.off = { x: -at[0], z: at[1] }; app.next = n; n.root.position.set(n.off.x, -.02, n.off.z); n.portalOn.value = 0; const b = new THREE.Box3(); for (const [x, z] of me.poly) b.expandByPoint(new THREE.Vector3(x, 0, z)); b.expandByScalar(.25); if (!keep) { b.min.x -= 1; b.max.x += 1; b.min.z -= .75; b.max.z += .75; }
    for (const r of [c, n]) { r.meltBox.value.set(b.min.x, b.max.x, b.min.z, b.max.z); if (keep) r.meltKeep.value.set(keep[0], keep[1], -keep[3], -keep[2]); } c.melt.value.set(1, 5.2); n.melt.value.set(-1, 5.2); n.script.peek && n.script.peek(app, n); n.root.visible = true; n.root.updateMatrixWorld(true);
    await new Promise((r) => app.anim(sec, (k) => { const y = 5.2 - 6.2 * k; c.melt.value.y = n.melt.value.y = y; onLevel && onLevel(k, y); }, r)); n.melt.value.set(0, 9); if (!keep) c.root.visible = false; else { const q = c.meltKeep.value, b2 = c.meltBox.value, { x, z } = n.off; for (const v of [q, b2]) v.set(v.x - x, v.y - x, v.z - z, v.w - z); } become(n, null); n.script.enter && n.script.enter(app, n); if (!keep) app.drop(c); return n;
};
/* 結末。もういちど = 野原を読み直し、今の場面が明るく溶けて野原に重なる */
const DOORS = { kekko: 7, kamikuzu: 6, hikeba: 6, heiten: 6 };
app.finish = (id) => { if (app.ended) return; app.ended = id; app.goal = null; ui.hand(null); ui.todo(''); ui.hush(); ui.result(id, DOORS[id], app.again); after(2.5).then(() => app.load(ORDER[0])).catch(console.error); };
app.again = async () => { if (app.redo || !app.ended) return; app.redo = true; const first = app.load(ORDER[0]); app.follow = null; app.flags = { mud: true }; app.purr = 0; await app.fade(1, 1.1, '#f6d9cf'); app.lens.off(); post.u.uSour.value = post.u.uBlur.value = 0; post.u.uLift.value = 1; post.u.uSat.value = 1.04; me.roll = me.lean = 0; me.lock = false; app.handle = null; app.crossAt = undefined; app.shake = 0; await first.catch(() => location.reload()); const rs = (await Promise.all([...held.values()])).filter((r) => r.id !== ORDER[0]); app.room = app.next = app.prev = null; held.clear(); held.set(ORDER[0], first); for (const r of rs) app.drop(r); await app.begin(ORDER[0]); app.ended = null; app.redo = false; locks = 0; app.passing = false; delete app.gent.walkTo; audio.waltz({ vol: .42 }); app.fade(0, 1.2); if (app.nextId) app.load(app.nextId); app.script.start && app.script.start(app, app.room); };
app.fade = (to, sec, col) => { if (col) post.u.uFadeCol.value.set(col); const f = post.u.uFade; const from = f.value; return new Promise((r) => app.anim(sec, (k) => { f.value = from + (to - from) * k; }, r)); };
const anims = new Set();
app.anim = (sec, fn, done) => { const a = { t: 0, sec, fn, done }; anims.add(a); return a; };
const after = (s) => new Promise((r) => app.anim(s, () => { }, r));
/* 部屋の芝居で使う待ち時間。部屋を出たら、続きは行われない */
app.wait = (s) => { const at = app.room; return new Promise((r) => app.anim(s, () => { }, () => { if (app.room === at) r(); })); };
/* 今、画面に入っているか（余裕 deg 度） */
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere();
app.sees = (o, pad = 0) => { camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); new THREE.Box3().setFromObject(o).getBoundingSphere(sp); sp.radius += pad; return fr.intersectsSphere(sp); };

/* ---------- 指・マウス・キー ---------- */
const P = { id: null }; const v2 = new THREE.Vector2();
const cast = (x, y, objs) => { v2.set(x / app.w * 2 - 1, 1 - y / app.h * 2); ray.setFromCamera(v2, camera); return ray.intersectObjects(objs, true); };
/* タップした先の「さわれる物」。指の太さぶん周りも探す */
function pick(x, y) {
    const solid = [app.room.root]; const off = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [20, 20], [-20, 20], [20, -20], [-20, -20]];
    for (const [a, b] of off) { const h = cast(x + a, y + b, solid).find((q) => !(q.object.userData.pass)); if (!h) continue; for (const t of app.targets) if (!t.off || !t.off()) { let o = h.object; while (o) { if (t.nodes.includes(o)) return { t, p: h.point }; o = o.parent; } if (t.near && h.point.distanceTo(t.near) < t.r) return { t, p: h.point }; } if (!a && !b) app.lastHit = h; }
    return null;
}
canvas.addEventListener('pointerdown', (e) => {
    if (P.id !== null || !app.room || !app.titled) return; audio.start(); canvas.setPointerCapture(e.pointerId);
    Object.assign(P, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, held: false, on: null, vx: 0 });
    if (app.busy) return; if (app.handle) { app.handle.down && app.handle.down(e.clientX, e.clientY); return; }
    P.on = onHand(e.clientX, e.clientY) || pick(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== P.id) return; const dx = e.clientX - P.x, dy = e.clientY - P.y; P.x = e.clientX; P.y = e.clientY;
    if (!P.moved && Math.hypot(P.x - P.sx, P.y - P.sy) > (e.pointerType === 'mouse' ? 8 : 14)) P.moved = true; if (!P.moved || app.busy) return;
    if (app.handle) { app.handle.move && app.handle.move(dx, dy, P.x, P.y); return; }
    if (P.on && P.on.t.swipe && !P.held) { if (P.on.t.swipe(P.x - P.sx, P.y - P.sy)) { P.on = null; P.done = true; } if (P.on && Math.abs(P.y - P.sy) > Math.abs(P.x - P.sx) * 1.2) return; }
    if (!P.done) me.drag(dx, dy);
});
const end = (e) => {
    if (e.pointerId !== P.id) return; const tap = e.type !== 'pointercancel' && !P.moved && (P.on || app.handle || performance.now() - P.t < 450); if (tap) ui.ripple(P.x, P.y); const was = P.done; P.id = null; P.done = false; me.hold = 0;
    if (app.busy || was) return; if (app.handle) { app.handle.up && app.handle.up(tap, P.x, P.y); return; } if (!tap || P.held) return;
    if (P.on) return act(P.on.t); if (onGent(P.x, P.y)) return app.script.greet && app.script.greet(); const h = cast(P.x, P.y, [app.room.root])[0]; if (h) { const n = new THREE.Vector3(h.point.x - me.x, 0, h.point.z - me.z); const d = n.length(); if (h.point.y > .15) n.multiplyScalar(Math.max(0, d - .7) / d); me.goTo(me.x + n.x, me.z + n.z); }
};
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
/* 物に近づいて、手をかける。お手本の途中なら、お手本を早送りする */
async function act(t) {
    if (app.demo) { app.ff = 5; return; }
    if (t.stop && !app.busy) { const s = t.stop(); if (Math.hypot(s.x - me.x, s.z - me.z) > .12 || t.face) { app.grab(); const d = Math.hypot(s.x - me.x, s.z - me.z); const there = await me.glide(s, Math.max(.5, Math.min(2.2, d / 1.9))); app.free(); if (!there || app.busy || app.demo || app.handle || (t.off && t.off())) return; } }
    t.use && t.use();
}
app.act = act;
app.hold = (h) => { app.handle = h; me.lock = true; app.quietFor = 0; };
app.release = () => { const h = app.handle; app.handle = null; me.lock = false; h && h.exit && h.exit(); };
let looking = 1;
app.turn = () => {
    if (!app.titled || app.ended) return;
    if (app.demo && !app.handle) { app.ff = 5; return; } if (app.busy || !app.room) return; if (app.handle) return app.release(); audio.start(); ui.glow(false);
    const back = Math.cos(me.yaw) > 0; const e = { entry: entryOf(app.room) }; let z = me.z, x = me.x; if (back && me.z > -2.0) z = -2.0; if (!me.ok(x, z)) { x = me.x; z = me.z; }
    me.glide({ yaw: back ? Math.PI - Math.atan2(-x, 6) * .3 : e.entry.yaw * -Math.PI / 180, pitch: back ? .14 : e.entry.pitch * Math.PI / 180, x, z }, .6); audio.step(app.floor || 'tile', .6);
};
$('#turn').addEventListener('click', (e) => { app.turn(); if (e.detail) e.currentTarget.blur(); });
addEventListener('keydown', (e) => { if (e.repeat || !app.titled || ((e.code === 'Space' || e.code === 'Enter') && e.target.closest && e.target.closest('button'))) return; me.keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); app.turn(); } if (e.code === 'Escape' && app.handle) app.release(); if (e.code === 'KeyE' && !app.busy && app.room) { if (app.handle) return app.handle.stroke && app.handle.stroke(); const h = (app.goal && app.goal.t) || pick(app.w / 2, app.h / 2) || nearest(); if (h) act(h.t || h); } });
addEventListener('keyup', (e) => { me.keys[e.code] = 0; }); addEventListener('blur', () => { me.keys = {}; }); document.addEventListener('visibilitychange', () => audio.pause(document.hidden));
function nearest() { let best = null, bd = 2.4; const p = new THREE.Vector3(); for (const t of app.targets) { if (t.off && t.off()) continue; const n = t.near || new THREE.Box3().setFromObject(t.nodes[0]).getCenter(p.clone()); const d = Math.hypot(n.x - me.x, n.z - me.z); const c = p.set(n.x - me.x, 0, n.z - me.z).normalize().dot(new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw))); if (c > .5 && d < bd) { bd = d; best = t; } } return best; }
$('#mute').addEventListener('click', (e) => { if (e.detail) e.currentTarget.blur(); app.muted = !app.muted; audio.mute(app.muted); $('#mute').classList.toggle('off', app.muted); });
me.onStep = () => { audio.step(app.flags.bare && app.floor !== 'soil' ? 'bare' : app.floor || 'tile'); app.script && app.script.step && app.script.step(app); };

/* ---------- 手のマーク: 今やることを、いつも1つだけ指す ---------- */
const hv = new THREE.Vector3(); let hp = null;
const onHand = (x, y) => (!app.demo && hp && app.goal && app.goal.t && Math.hypot(x - hp.x - 6, y - hp.y - 34) < 52) ? { t: app.goal.t, p: app.goal.at } : null;
const onGent = (x, y) => { const g = app.gent; if (!g || !g.root.visible) return false; const h = cast(x, y, [app.room.root])[0]; const a = new THREE.Vector3(g.x, .2, g.z), b = new THREE.Vector3(g.x, 1.55, g.z), q = new THREE.Vector3(); return ray.ray.distanceSqToSegment(a, b, q) < .09 && (!h || q.distanceTo(camera.position) < h.distance); };
function hides(at) { const g = app.gent; if (!g.root.visible) return false; const d = hv.copy(at).sub(camera.position), len = d.length(); ray.ray.origin.copy(camera.position); ray.ray.direction.copy(d.normalize()); const q = new THREE.Vector3(); return ray.ray.distanceSqToSegment(new THREE.Vector3(g.x, .1, g.z), new THREE.Vector3(g.x, 1.6, g.z), q) < .16 && q.distanceTo(camera.position) < len - .1; }
function guide(dt) {
    const S = app.script; if (app.ended) { app.goal = null; app.demo = false; hp = null; ui.button('none'); return; } app.demo = !!(app.titled && S.demo && S.demo()); if (!app.demo) app.ff = 1;
    let g = app.titled && !app.demo && S.goal ? S.goal() : null; if (g && !g.of && app.busy) g = null; app.goal = g;
    ui.button(!app.titled ? 'none' : app.demo ? 'skip' : app.busy ? 'none' : app.handle ? 'back' : S.canTurn && S.canTurn() ? 'turn' : 'none');
    ui.todo(g && g.of ? g.label : '', g ? g.n : 0, g ? g.of : 0);
    if (g && g.label !== app.goalId) { app.goalId = g.label; app.quietFor = 0; app.shown = false; app.hid = 0; if (!g.of) ui.say(g.label); } if (!g) app.goalId = null;
    // 指が動いているあいだは手を消し、止まったらまた出す
    if (P.id !== null && P.moved) app.quietFor = g && g.of ? 1.6 : .5; else app.quietFor = Math.max(0, (app.quietFor || 0) - dt);
    if (!g || app.quietFor > 0 || (g.of && (app.busy || g.n >= g.of))) { hp = null; ui.hand(null); return; }
    // 紳士が前に立っているあいだは、どくまで待つ（長くても4秒）
    if (!g.of && !app.shown && hides(g.at) && (app.hid += dt) < 4) { hp = null; app.side = 'x'; ui.hand(null); return; } app.shown = true;
    if (g.of) { hp = null; ui.hand({ m: g.m, x: app.w * .5, y: app.h * (g.m === 'down' ? .30 : .60), side: '', label: g.label }); return; }
    hv.copy(g.at).applyMatrix4(camera.matrixWorldInverse); const behind = hv.z > -.05, sx = hv.x; hv.copy(g.at).project(camera); let x = (hv.x + 1) / 2 * app.w, y = (1 - hv.y) / 2 * app.h, side = '';
    if (behind || x < 30 || x > app.w - 40) { side = sx < 0 ? 'l' : 'r'; x = side === 'l' ? 62 : app.w - 62; if (behind) y = app.h * .45; }
    const far = !side && (y > app.h * .74 || y < app.h * .16); x = Math.max(62, Math.min(app.w - 62, x)); y = Math.max(80, Math.min(app.h - (x > app.w - 140 ? 215 : 122), y)); hp = { x, y }; app.side = side || far; ui.hand({ m: 'tap', x, y, side, label: g.label });
}

/* ---------- 毎フレーム ---------- */
let last = 0, slow = [], frame = 0, fit = false, last0 = 0, stuck = false; const top = dpr;
const STEP = Q.has('step'); let quiet = false;
app.advance = async (sec) => { for (let i = 0; i < sec * 30; i++) { quiet = i < sec * 30 - 2; frameStep(1 / 30); await null; await new Promise((r) => setTimeout(r)); } quiet = false; };
function loop(now) { requestAnimationFrame(loop); if (STEP && app.titled) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; frameStep(dt); }
function frameStep(dt) {
     app.t += dt; wind.time.value = app.t; post.u.uTime.value = app.t;
    const ff = app.ff || 1; for (const a of [...anims]) { a.t = Math.min(1, a.t + dt * ff / a.sec); const k = a.t < .5 ? 2 * a.t * a.t : 1 - (2 - 2 * a.t) ** 2 / 2; a.fn(k, a.t); if (a.t >= 1) { anims.delete(a); a.done && a.done(); } }
    if (!app.room) return;
    if (P.id !== null && !P.moved && !P.held && !app.handle && !app.busy && performance.now() - P.t > 250 && !P.on) { P.held = true; me.hold = 1; }
    if (!app.titled) me.yaw += Math.sin(app.t * .25) * .00035;
    // さわっていないあいだは、芝居をしている所へ視線がゆっくり流れる
    if (P.id !== null || Object.values(me.keys).some(Boolean) || me.path.length) app.idle = 0; else app.idle = (app.idle || 0) + dt;
    // 目当てが画面の外なら、そちらへ向きなおる
    const aim = app.goal && app.goal.t && app.side && app.idle > .9 ? app.goal.at : app.follow && app.follow();
    if (aim && app.idle > .9 && !me.tw && !me.lock && app.titled) { const q = me.lookAt(aim), k = 1 - Math.exp(-dt * 1.7 * Math.min(1, app.idle - .9)); let d = ((q.yaw - me.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (Math.abs(d) < 1.9) { d = Math.sign(d) * Math.max(0, Math.abs(d) - .04); me.yaw += d * k; me.pitch += (q.pitch - me.pitch) * k; } }
    me.ff = app.demo ? ff : 1; me.update(dt, app.speed || 2);
    if (app.shake > .001) { camera.position.x += (Math.random() - .5) * app.shake * .03; camera.position.y += (Math.random() - .5) * app.shake * .03; app.shake *= Math.exp(-5 * dt); }
    camera.updateMatrixWorld(); crossing(); purrTick(dt); app.script.update && app.script.update(app, app.room, dt, app.t); const G = app.gent; G.lit(app.room.sun.value, app.room.lamp.value); for (let i = 0; i < ff; i++) G.update(dt, camera); guide(dt); const gb = me.boxes[me.boxes.length - 1]; gb[0] = G.x; gb[1] = G.z; gb[2] = G.root.visible && !app.passing ? .30 : -9;
    app.lens.step(dt, app.t); if (quiet) return; if (fit) { fit = false; resize(); } renderer.info.reset(); post.render(scene, camera); app.stats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures };
    // 重い端末では解像度を少しずつ下げる
    if (!Q.has('dpr')) { slow.push(dt); if (slow.length === 90) { const m = slow.sort((a, b) => a - b)[45]; slow = []; if (loading) return; if (last0 && !stuck && m > last0 * .9) { dpr = Math.min(top, dpr + .15); fit = stuck = true; } else if (m > .018 && dpr > 1 && !stuck) { last0 = m; dpr = Math.max(1, dpr - .15); fit = true; } else last0 = 0; } }
    frame++;
}
app.ready = (async () => {
    await app.begin(Q.get('room') || ORDER[0]); looping = true; requestAnimationFrame(loop); if (app.nextId) app.load(app.nextId).catch(console.error); $('#load').classList.add('gone'); await app.fade(0, 1.2); $('#go').disabled = false;
})().catch((e) => { console.error(e); $('#load').textContent = '読み込めませんでした。ページを開きなおしてください。'; });
$('#go').addEventListener('click', () => { if (app.titled) return; $('#go').disabled = true; audio.start(); audio.mood(app.room.id); audio.waltz({ vol: .42 }); app.titled = true; window.gtag && window.gtag('event', 'game_start', { game: 'chumon' }); app.gent.onStep = () => { const g = app.gent, d = Math.hypot(g.x - me.x, g.z - me.z); audio.step(app.floor !== 'soil' && !g.on.boots ? 'bare' : app.floor, .55 / (1 + d * .5)); }; document.body.classList.add('play'); $('#title').classList.add('gone'); setTimeout(() => { $('#title').hidden = true; }, 700); app.script.start && app.script.start(app, app.room); });

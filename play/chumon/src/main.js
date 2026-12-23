/* 注文の多い料理店 */
import * as THREE from 'three';
import { Post } from './post.js';
import { loadRoom, reflections } from './rooms.js';
import { Walker, damp } from './walk.js';
import { wind } from './materials.js';
import { audio } from './audio.js';
import { ui } from './ui.js';
import mirror from './r_mirror.js';
import { Gent } from './gent.js';
const $ = (s) => document.querySelector(s);
const SCRIPTS = { mirror };

const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#171018');
const camera = new THREE.PerspectiveCamera(70, 1, .03, 60); scene.add(camera);
const post = new Post(renderer), me = new Walker(camera), ray = new THREE.Raycaster();
const app = { scene, camera, post, me, audio, ui, renderer, room: null, script: null, handle: null, t: 0, flags: { mud: true }, damp, shake: 0, target: null };
window.__chumon = app;
/* 操作を受けつけない区間。重なってもよいように数で持つ */
let locks = 0; app.grab = () => { locks++; }; app.free = () => { locks = Math.max(0, locks - 1); }; Object.defineProperty(app, 'busy', { get: () => locks > 0 });

/* ---------- 画面の大きさと解像度 ---------- */
let dpr = Math.min(window.devicePixelRatio || 1, 1.5); const Q = new URLSearchParams(location.search); if (Q.has('dpr')) dpr = +Q.get('dpr');
function resize() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); post.size(Math.round(w * dpr), Math.round(h * dpr));
    const a = w / h; camera.aspect = a; camera.fov = a < .8 ? 75 : a > 1.2 ? 62 : 75 - 13 * (a - .8) / .4; camera.updateProjectionMatrix(); app.w = w; app.h = h;
}
addEventListener('resize', resize); resize();

/* ---------- 部屋に入る ---------- */
app.enter = async (id, { fade = true } = {}) => {
    const sc = SCRIPTS[id]; if (fade) await app.fade(1, .5);
    const room = await loadRoom(id, renderer);
    if (app.room) { scene.remove(app.room.root); app.room.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); Object.values(app.room.mats).forEach((m) => m.dispose()); app.room.A.dispose(); app.room.B.dispose(); }
    room.info.boxes = [...(room.info.boxes || []), [0, 0, -9]]; app.room = room; app.script = sc; app.targets = []; scene.add(room.root); me.setRoom(room.info);
    const e = room.info.entry; me.place(e.pos[0], e.pos[1], e.yaw, e.pitch); me.update(0);
    if (!app.gent) { app.gent = await Gent.load(); scene.add(app.gent.root); } app.gent.root.visible = false;
    await sc.setup(app, room); reflections(renderer, scene, room, new THREE.Vector3(.1, 1.5, -room.info.len / 2));
    await app.gent.probes(renderer, scene, sc.probes, sc.key); app.gent.root.visible = true;
    if (fade) app.fade(0, .9);
    sc.enter && sc.enter(app, room);
};
app.fade = (to, sec, col) => { if (col) post.u.uFadeCol.value.set(col); const f = post.u.uFade; const from = f.value; return new Promise((r) => app.anim(sec, (k) => { f.value = from + (to - from) * k; }, r)); };
const anims = new Set();
app.anim = (sec, fn, done) => { const a = { t: 0, sec, fn, done }; anims.add(a); return a; };
app.wait = (s) => new Promise((r) => app.anim(s, () => { }, r));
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
    if (!app.titled) return;
    if (app.demo && !app.handle) { app.ff = 5; return; } if (app.busy || !app.room) return; if (app.handle) return app.release(); audio.start(); ui.glow(false);
    const back = Math.cos(me.yaw) > 0; const e = app.room.info; let z = me.z, x = me.x; if (back && me.z > -2.0) z = -2.0; if (!me.ok(x, z)) { x = me.x; z = me.z; }
    me.glide({ yaw: back ? Math.PI - Math.atan2(-x, 6) * .3 : e.entry.yaw * -Math.PI / 180, pitch: back ? .14 : e.entry.pitch * Math.PI / 180, x, z }, .6); audio.step(app.floor || 'tile', .6);
};
$('#turn').addEventListener('click', (e) => { app.turn(); if (e.detail) e.currentTarget.blur(); });
addEventListener('keydown', (e) => { if (e.repeat || !app.titled || ((e.code === 'Space' || e.code === 'Enter') && e.target.closest && e.target.closest('button'))) return; me.keys[e.code] = 1; if (e.code === 'Space') { e.preventDefault(); app.turn(); } if (e.code === 'Escape' && app.handle) app.release(); if (e.code === 'KeyE' && !app.busy && app.room) { if (app.handle) return app.handle.stroke && app.handle.stroke(); const h = (app.goal && app.goal.t) || pick(app.w / 2, app.h / 2) || nearest(); if (h) act(h.t || h); } });
addEventListener('keyup', (e) => { me.keys[e.code] = 0; }); addEventListener('blur', () => { me.keys = {}; });
function nearest() { let best = null, bd = 2.4; const p = new THREE.Vector3(); for (const t of app.targets) { if (t.off && t.off()) continue; const n = t.near || new THREE.Box3().setFromObject(t.nodes[0]).getCenter(p.clone()); const d = Math.hypot(n.x - me.x, n.z - me.z); const c = p.set(n.x - me.x, 0, n.z - me.z).normalize().dot(new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw))); if (c > .5 && d < bd) { bd = d; best = t; } } return best; }
$('#mute').addEventListener('click', (e) => { if (e.detail) e.currentTarget.blur(); app.muted = !app.muted; audio.mute(app.muted); $('#mute').classList.toggle('off', app.muted); });
me.onStep = () => { audio.step(app.floor || 'tile'); app.script && app.script.step && app.script.step(app); };

/* ---------- 手のマーク: 今やることを、いつも1つだけ指す ---------- */
const hv = new THREE.Vector3(); let hp = null;
const onHand = (x, y) => (!app.demo && hp && app.goal && app.goal.t && Math.hypot(x - hp.x - 6, y - hp.y - 34) < 52) ? { t: app.goal.t, p: app.goal.at } : null;
const onGent = (x, y) => { const g = app.gent; if (!g || !g.root.visible) return false; const h = cast(x, y, [app.room.root])[0]; const a = new THREE.Vector3(g.x, .2, g.z), b = new THREE.Vector3(g.x, 1.55, g.z), q = new THREE.Vector3(); return ray.ray.distanceSqToSegment(a, b, q) < .09 && (!h || q.distanceTo(camera.position) < h.distance); };
function hides(at) { const g = app.gent; if (!g.root.visible) return false; const d = hv.copy(at).sub(camera.position), len = d.length(); ray.ray.origin.copy(camera.position); ray.ray.direction.copy(d.normalize()); const q = new THREE.Vector3(); return ray.ray.distanceSqToSegment(new THREE.Vector3(g.x, .1, g.z), new THREE.Vector3(g.x, 1.6, g.z), q) < .16 && q.distanceTo(camera.position) < len - .1; }
function guide(dt) {
    const S = app.script; app.demo = !!(app.titled && S.demo && S.demo()); if (!app.demo) app.ff = 1;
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
let last = 0, slow = [], frame = 0;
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
    me.update(dt, app.speed || 2);
    if (app.shake > .001) { camera.position.x += (Math.random() - .5) * app.shake * .03; camera.position.y += (Math.random() - .5) * app.shake * .03; app.shake *= Math.exp(-5 * dt); }
    camera.updateMatrixWorld(); app.script.update && app.script.update(app, app.room, dt, app.t); const G = app.gent; G.lit(app.room.sun.value, app.room.lamp.value); for (let i = 0; i < ff; i++) G.update(dt, camera); guide(dt); me.boxes[me.boxes.length - 1] = [G.x, G.z, G.root.visible ? .30 : -9];
    if (quiet) return; renderer.info.reset(); post.render(scene, camera); app.stats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures };
    // 重い端末では解像度を少しずつ下げる
    if (!Q.has('dpr')) { slow.push(dt); if (slow.length === 90) { const m = slow.sort((a, b) => a - b)[45]; slow = []; if (m > .018 && dpr > 1) { dpr = Math.max(1, dpr - .15); resize(); } } }
    frame++;
}
app.ready = (async () => {
    await app.enter(Q.get('room') || 'mirror', { fade: false }); requestAnimationFrame(loop); $('#load').classList.add('gone'); await app.fade(0, 1.2); $('#go').disabled = false;
})().catch((e) => { console.error(e); $('#load').textContent = '読み込めませんでした。ページを開きなおしてください。'; });
$('#go').addEventListener('click', () => { audio.start(); app.titled = true; document.body.classList.add('play'); $('#title').classList.add('gone'); setTimeout(() => { $('#title').hidden = true; }, 700); app.script.start && app.script.start(app, app.room); });

/* どの部屋でも使う道具: 扉・手がかり・ほめる・紳士の「どうぞ」 */
import * as THREE from 'three';
import { audio } from './audio.js';
export const V = (x, y, z) => new THREE.Vector3(x, z, -y);           // Blender の座標（x, 奥, 高さ）で書く
export const center = (o) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
export const near = (app, o, d) => { const b = center(o); return Math.hypot(b.x - app.me.x, b.z - app.me.z) < d; };
export const swing = (app, d, to, sec) => { const f = d.rotation.y - d.userData.y0; return new Promise((r) => app.anim(sec, (k) => { d.rotation.y = d.userData.y0 + f + (to - f) * k; }, r)); };
/* 向きを決めて立つ場所: 物の中心 p を、dist 離れた (x,y) から見る */
export const stand = (x, y, look, eye = 1.57) => { const s = { x, z: -y, eye }; const dx = look.x - s.x, dz = look.z - s.z; return { ...s, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(look.y - eye, Math.hypot(dx, dz)) }; };
const DARK = new THREE.MeshBasicMaterial({ color: '#0d070c' });

/* 扉のしたく。front / back は部品の一覧 [{o, dir}]（dir: 開くとき回る向き。左の蝶番 = 1、右の蝶番 = -1） */
export function doors(app, room, { front = [], back = [], note, backtext, isOpen, onOpen, locked, openSec = 1.5, wide = 1.62, shutW = 1, onBack } = {}) {
    const N = room.node, D = { front: front.map((f) => ({ dir: 1, ...f, o: N[f.n] })), back: back.map((f) => ({ dir: 1, ...f, o: N[f.n] })) };
    for (const { o } of [...D.front, ...D.back]) o.userData.y0 = o.rotation.y;
    for (const [n, k] of [[note, D.front], [backtext, D.back]]) for (const x of [n].flat()) if (x && N[x]) { const i = k.length > 1 && /_R$/.test(x) ? 1 : 0; k[i].o.attach(N[x]); }
    N.doors = D.back.map((d) => d.o); N.doors_next = D.front.map((d) => d.o);
    // となりの部屋が無いとき、すきまの向こうは暗やみ
    const wall = (z, flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3), DARK); m.position.set(flip ? 0 : room.script.exitX || 0, 1.5, z); if (flip) m.rotation.y = 0; m.userData.pass = true; m.raycast = () => { }; m.visible = false; room.root.add(m); return m; };
    const dv = D.back.length ? wall(.55, true) : null; if (dv) dv.rotation.y = Math.PI, dv.position.z = .55, dv.material.side = THREE.DoubleSide; const fv = D.front.length ? wall(-(room.info.len + .62)) : null;
    room.dark = () => { if (dv) dv.visible = !(app.prev && app.prev.root.visible) && app.room === room && !room.flipped; if (fv) fv.visible = !(app.next && app.next.root.visible) && app.room === room && !room.flipped; };
    const st = room.door = { tries: 0, shut: true };
    room.open = async (to = wide, sec = openSec, quiet) => { if (!quiet) { audio.knob(); audio.latch(); audio.creak(sec); } await Promise.all(D.front.map((d) => swing(app, d.o, d.dir * to, sec))); };
    /* 前の扉: 用事がすんでいれば、そのまま歩いて通る。まだなら、がたがた鳴るだけ */
    room.push = async () => {
        if (app.busy || app.passing) return; if (isOpen()) { onOpen && onOpen(); return app.pass({ open: () => room.open() }); }
        app.grab(); audio.knob(); await app.wait(.16); audio.rattle(); app.shake = .25; await rattle(app, D.front); app.free(); st.tries++; locked && locked(st.tries);
    };
    /* うしろの扉: 押すと開かない。引くとすきまが開く */
    room.behind = async (pull) => {
        if (app.busy || app.passing) return; if (onBack && await onBack(pull)) return; app.grab();
        if (!pull) { audio.knob(); audio.rattle(); app.shake = .25; await rattle(app, D.back); }
        else { st.doubt = true; app.purr = 0; audio.latch(); audio.creak(1.1); audio.musicVol(.06, .2); await Promise.all(D.back.map((d) => swing(app, d.o, d.dir * .20, 1.0))); await app.wait(.9); await Promise.all(D.back.map((d) => swing(app, d.o, 0, .5))); audio.shut(1); audio.musicVol(.42, 1); }
        app.free();
    };
    const L = room.info.len, X = room.script.exitX || 0;
    const T = { front: { nodes: D.front.map((d) => d.o), swipe: (dx, dy) => dy < -40 && near(app, D.front[0].o, 2.3) && (room.push(), true), stop: () => near(app, D.front[0].o, 1.6) ? { x: app.me.x, z: app.me.z } : { x: X, z: -(L - 1.1), yaw: 0, pitch: -.03 }, use: () => room.push() }, back: { nodes: D.back.map((d) => d.o), swipe: (dx, dy) => near(app, D.back[0].o, 2.4) && Math.abs(dy) > 40 && (room.behind(dy > 0), true), stop: () => ({ x: 0, z: -1.45, yaw: Math.PI, pitch: .02 }), use: () => room.behind(false) } };
    room.arrive = () => { D.back.forEach((d) => { d.o.rotation.y = d.o.userData.y0 + d.dir * wide; }); };
    room.shut = async () => { await Promise.all(D.back.map((d) => swing(app, d.o, 0, 1.1))); audio.shut(shutW); app.shake = .15 * shutW; };
    return T;
}
const rattle = (app, ds) => new Promise((r) => app.anim(.44, (k, t) => { ds.forEach((d) => { d.o.rotation.y = d.o.userData.y0 + Math.sin(t * 38) * .010 * (1 - t); }); }, () => { ds.forEach((d) => { d.o.rotation.y = d.o.userData.y0; }); r(); }));

/* うまくできたとき: ごろごろが少し大きくなり、紳士がよろこぶ */
export const praise = (app) => { app.purr = Math.min(.5, (app.purr || 0) + .05); };
let gladT = 0; export const calm = () => { gladT++; };
export function glad(app, sec = .9) { const g = app.gent, my = ++gladT; g.emote({ joy: 1 }); g.extra = (add, t) => add('head', Math.sin(t * 9) * .05); app.wait(sec).then(() => { if (my === gladT) { g.emote({ smile: 1 }); g.extra = null; } }); }
/* 紳士を見つづけるための目線 */
export const him = (app, h = 1.30, side = 0) => () => new THREE.Vector3(app.gent.x + side, h, app.gent.z);
/* 「どうぞ」: (x,y) へよけて、手をさし出す。side: -1 = 彼の右手, 1 = 左手 */
let inv = 0; export const cancelInvite = (app) => { inv++; app.gent.ik.L = app.gent.ik.R = null; app.gent.extra = null; };
export async function invite(app, x, y, { side = -1, faceTo, at, h = 1.35, stay } = {}) {
    const g = app.gent, my = ++inv, room = app.room, on = () => my === inv && app.room === room && !app.passing, eye = () => app.camera.position; app.follow = him(app, h); await g.walkTo(x, y); if (!on()) return; g.look = eye; const f = faceTo || { x: app.me.x, z: app.me.z }; await Promise.race([g.faceTo(f.x, f.z), app.wait(1.4)]); if (!on()) return;
    g.emote({ joy: 1 }); g.ik[side < 0 ? 'R' : 'L'] = { at: () => g.root.localToWorld(new THREE.Vector3(side * .52, 1.08, .34)), down: -1 }; g.extra = (add) => add('chest', .10); audio.voice('C', 'ささ'); g.say(.5); await app.wait(1.2); if (!on()) return;
    if (at) { app.follow = typeof at === 'function' ? at : () => at; app.wait(3).then(() => { if (on()) app.follow = null; }); } else app.follow = null; if (stay) return; await app.wait(.9); if (!on()) return; g.ik.R = g.ik.L = null; g.extra = null; g.emote({ smile: 1 });
}
/* こする操作。need 回こすると done。どの向きでもよく、つつくだけでも1回になる。
   o: { need, dist, onStep(n), onMove(dx,dy,x,y), onTap(次へ), done(), exit(完了したか) } → s.n が今の回数 */
export function strokes(app, o) {
    const s = { n: o.from || 0, need: o.need, on: true }; let run = 0, tapping = false;
    const pass = () => { if (!s.on || s.n >= s.need) return; run = 0; s.n++; praise(app); navigator.vibrate && navigator.vibrate(12); o.onStep && o.onStep(s.n); if (s.n === s.need) { app.grab(); app.wait(o.after ?? .6).then(() => { app.free(); s.finished = true; if (app.handle === h) app.release(); o.done && o.done(); }); } };
    const tap = () => { if (tapping || s.n >= s.need) return; if (!o.onTap) return pass(); tapping = true; o.onTap(() => { tapping = false; pass(); }); };
    const h = { move(dx, dy, x, y) { run += Math.hypot(dx, dy); o.onMove && o.onMove(dx, dy, x, y, Math.min(1, run / (o.dist || 130))); if (run >= (o.dist || 130)) pass(); }, up(t) { o.onUp && o.onUp(); if (t) tap(); }, stroke: tap, exit() { s.on = false; o.exit && o.exit(!!s.finished); } }; app.hold(h); return s;
}

/* ---------- 物のあつかい ---------- */
let blobT, puffT; const canvasTex = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return new THREE.CanvasTexture(c); };
const radial = (stops) => (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 1, n / 2, n / 2, n / 2 - 1); stops.forEach(([k, c]) => q.addColorStop(k, c)); g.fillStyle = q; g.fillRect(0, 0, n, n); };
/* 丸い影。(x,y,z) は部屋の座標、w,d は大きさ(m)。normal: 'up' 床や台 / 'x+' 'x-' 'y-' その向きを向いた壁 */
export function blob(room, x, y, z, w, d = w, { a = .55, normal = 'up', parent } = {}) {
    blobT = blobT || canvasTex(64, radial([[0, 'rgba(46,20,38,1)'], [.45, 'rgba(46,20,38,.55)'], [1, 'rgba(46,20,38,0)']]));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: a, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); if (normal === 'up') m.rotation.x = -Math.PI / 2; else m.rotation.y = { 'x+': Math.PI / 2, 'x-': -Math.PI / 2, 'y-': 0 }[normal];
    m.position.copy(V(x, y, z + (normal === 'up' ? .003 : 0))); m.userData.pass = true; m.raycast = () => { }; m.renderOrder = 1; (parent || room.root).add(m); return m;
}
/* けむり。p = 世界の点。n 個、広がり r、上がる高さ up */
export function smoke(app, room, p, { n = 14, r = .2, up = .3, size = .16, sec = 1.6, col = '#efe6da', a = .34 } = {}) {
    puffT = puffT || canvasTex(64, radial([[0, 'rgba(255,255,255,1)'], [.5, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']])); const S = [];
    for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false, opacity: 0, color: col })); s.position.copy(p).add(new THREE.Vector3((Math.random() - .5) * r * 2, (Math.random() - .5) * r, (Math.random() - .5) * r * 2)); s.userData = { d: Math.random() * .4, y: s.position.y, x: (Math.random() - .5) * r * .5, s: size * (.6 + Math.random() * .8), pass: true }; s.raycast = () => { }; s.renderOrder = 6; room.root.add(s); S.push(s); }
    return new Promise((done) => app.anim(sec, (k, t) => S.forEach((s) => { const q = THREE.MathUtils.clamp((t - s.userData.d) / .6, 0, 1), o = s.userData; s.material.opacity = Math.sin(q * Math.PI) * a; s.position.y = o.y + q * up; s.scale.setScalar(o.s * (1 + q * 1.6)); }), () => { S.forEach((s) => { s.removeFromParent(); s.material.dispose(); }); done(); }));
}
/* 置き場所をおぼえる（setup で呼ぶ）。hide: 置くまで見せない */
export const rest = (o, hide = true) => { o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }; if (hide) o.visible = false; return o; };
/* 置き場所へ動かす。from: 'hand' = 自分の手もと（画面の右下）/ 世界の点（紳士の手など）。arc = 弧の高さ */
export function put(app, o, { from = 'hand', sec = .75, arc = .12, turn = [.5, .6, .3], hand = [.17, -.30, -.55] } = {}) {
    const R = o.userData.rest, par = o.parent, cam = app.camera; cam.updateMatrixWorld(true); par.updateWorldMatrix(true, false); const w = from === 'hand' ? cam.localToWorld(new THREE.Vector3(...hand)) : from.clone(), a = par.worldToLocal(w), qa = R.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)));
    o.visible = true; o.position.copy(a); return new Promise((r) => app.anim(sec, (k) => { o.position.lerpVectors(a, R.p, k); o.position.y += Math.sin(k * Math.PI) * arc; o.quaternion.slerpQuaternions(qa, R.q, k); }, () => { o.position.copy(R.p); o.quaternion.copy(R.q); r(); }));
}
/* その部屋に入るときの姿。途中の部屋から始めても、正しい姿になる */
const ORD = ['field', 'hall', 'mirror', 'gun', 'safe', 'perfume', 'salt', 'plate'];
export function arriveAs(app, id) {
    const g = app.gent, f = app.flags, i = id === 'end' ? 9 : ORD.indexOf(id) < 0 ? 2 : ORD.indexOf(id), un = i > 3; g.hatOff = null; g.grip = null; g.wear({ hat: !un, coat: !un, boots: !un, socks: !un, belt: true, tie: i < 5, gun: !un });
    f.bare = un; f.mud = i < 3; if (i !== 9) { g.cream(i > 4 ? 1 : 0); g.wet(i > 5 ? 1 : 0); g.salt(0); if (i > 4 && i < 7) app.lens.rim(); if (i > 5) app.post.u.uSour.value = Math.max(app.post.u.uSour.value, .12); if (i < 5) app.lens.off(); app.post.u.uBlur.value = Math.min(app.post.u.uBlur.value, i === 5 ? .06 : 0); }
}

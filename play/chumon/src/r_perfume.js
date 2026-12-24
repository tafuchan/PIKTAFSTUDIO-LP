/* 香水の部屋: 耳にクリームをぬる・香水（じつは酢）を頭にふりかける・前かけがいつのまにか消える・日が沈む */
import * as THREE from 'three';
import { V, doors, glad, praise, invite, cancelInvite, strokes, stand, blob } from './stage.js';
let F, N, app, room, A, sh, drops, beads, C0;
const PIL = [0, 3.3], EAR = [.35, 4.35], SIDE = [-.54, 3.54], HOOK = [.46, 4.60], NEED = 5, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const eye = () => app.camera.position, later = (s) => app.wait(s), run = (sec, fn) => new Promise((r) => { const at = app.room; app.anim(sec, fn, () => { if (app.room === at) r(); }); });
const here = () => ({ x: app.me.x, z: app.me.z }), at = (x, y, look, e) => stand(x, y, look, e);
const DUSK = new THREE.Color('#ff9f80');

export default {
    exitX: 0, next: 'salt', floor: 'tile', mark: { x: -.42, y: 2.90, yaw: 172 }, probes: [[0, 1.5], [-.45, 3.0], [0, 3.8], [.5, 4.4]], key: { x: -1.6, y: 2.4, h: 2.3, c: '#ffc48f', i: 1.5 },
    async setup(a, r) {
        app = a; room = r; N = r.node; A = r.targets; r.windX.value = -1;
        F = { ears: 0, pour: 0, demo: 0, w: 0, wk: 0, who: null, sh: 0, shT: 0, vsh: 0, soak: 0, sour: 0, hot: 0, drip: 0, sun: 1, swing: 0, lid: 0, cap: 0, open: false };
        const T = doors(app, room, { front: [{ n: 'door_next' }], back: [{ n: 'door_prev' }], note: 'perfume_note', backtext: 'perfume_backtext', isOpen: () => F.open, openSec: 1.3 });
        // 焼きつけていない影
        sh = { b: blob(r, 0, 3.3, 1.002, .40, .40, { a: .6 }), s: blob(r, .155, 3.145, 1.002, .14, .14, { a: 0 }), a: blob(r, 1.388, 4.6, 1.27, .50, .98, { a: .38, normal: 'x-' }) };
        C0 = N.backdrop.material.color.clone(); for (const n of ['perf_stopper', 'perf_potlid']) N[n].userData.p0 = N[n].position.clone();
        // しずく
        const g = new THREE.IcosahedronGeometry(1, 2), m = new THREE.MeshBasicMaterial({ color: '#f0ab2e', transparent: true, opacity: .92 }); drops = Array.from({ length: 26 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.raycast = () => { }; o.userData = { pass: true, t: 9, v: new THREE.Vector3() }; r.root.add(o); return o; });
        beads = Array.from({ length: 9 }, () => { const o = new THREE.Mesh(g, m); o.visible = false; o.raycast = () => { }; o.userData = { pass: true, k: 9 }; r.root.add(o); return o; });
        A.push({ nodes: [N.perf_pot, N.perf_potlid], near: V(-.8, 3.92, .90), r: .30, off: () => F.ears >= 2 || F.hold, stop: here, use: () => doEars() });
        A.push({ nodes: [N.perf_bottle, N.perf_stopper], near: V(0, 3.3, 1.12), r: .28, off: () => F.pour >= NEED || F.hold, stop: here, use: () => doPour() });
        // 扉へは、柱をよけて歩く
        const push = async () => { if (near(0, 5.2, 1.6) || await go({ x: .10, z: -3.85, yaw: 0, pitch: -.03 })) room.push(); }, back = async () => { if (await go({ x: 0, z: -1.45, yaw: Math.PI, pitch: .02 })) room.behind(false); };
        A.push({ ...T.front, stop: here, use: push, swipe: (dx, dy) => dy < -40 && near(0, 5.2, 2.3) && (push(), true) }, { ...T.back, stop: here, use: back });
    },
    enter() { room.arrive(); app.gent.emote({ smile: 1 }); app.post.u.uSour.value = 0; app.lens.drip = 0; if (app.prev && app.lens.on) { app.lens.open = 1; app.lens.thin = 1.2; app.anim(4, () => { }, () => { app.lens.thin = app.lens.open = 0; }); } }, shut: () => room.shut(),
    start() { if (!app.prev) room.shut(); intro(); },
    leave() { earMark(0); drops.forEach((o) => o.material.dispose()); },
    demo: () => !!F.demo, canTurn: () => F.open,
    greet() { if (F.demo || F.ending) return; const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.6); app.audio.voice('C', 'ささ'); glad(app); },
    /* 手のマークが指す所。順番は自由だが、指すのは1つだけ */
    goal() {
        if (F.ear) return { label: 'do_ears', m: 'side', n: F.ears, of: 2 }; if (F.hold) return { label: 'do_perfume', m: 'down', n: F.pour, of: NEED };
        if (F.open) return { label: 'door', at: V(.36, 5.18, 1.06), t: A[2] }; if (F.ending) return null;
        if (F.ears < 2) return { label: 'ears', at: V(-.8, 3.92, .95), t: A[0] }; if (F.pour < NEED) return { label: 'perfume', at: V(0, 3.3, 1.14), t: A[1] }; return null;
    },
    update(a, r, dt, t) {
        room.dark(); N.perf_lamp.rotation.z = Math.sin(t * .9) * .015; N.perf_lamp.rotation.x = Math.sin(t * .7 + 1) * .012;
        // 日が沈んでいく
        r.sun.value = app.damp(r.sun.value, F.sun, .9, dt); const k = clamp((1 - r.sun.value) / .28, 0, 1); r.lamp.value = 1 + .10 * k + Math.sin(t * 2.1) * .01; N.backdrop.material.color.copy(C0).lerp(DUSK, k * .62).multiplyScalar(1 - .16 * k);
        // 瓶: 自分の頭の上（画面の上のほう）へ
        F.vsh += ((F.shT - F.sh) * 190 - F.vsh * 17) * dt; F.sh += F.vsh * dt; if (!app.handle) F.shT = 0; if (F.who === 'me') bottle(mine);
        sh.b.material.opacity = .6 * Math.max(0, 1 - F.w * 3); sh.s.material.opacity = .5 * clamp(F.cap * 4 - 3, 0, 1);
        for (const o of drops) { const d = o.userData; if (d.t > d.life) { o.visible = false; continue; } d.t += dt; d.v.y -= 5.2 * dt; o.position.addScaledVector(d.v, dt); o.scale.set(d.s, d.s * (1.2 + Math.min(1.2, -d.v.y * .5)), d.s); }
        if (F.soak > 0) F.soak -= dt; trickle(dt);
        // すっぱい黄緑: 0.6 まで上がって、0.12 が残る
        F.hot = Math.max(0, F.hot - dt); const u = app.post.u.uSour; u.value = app.damp(u.value, F.hot > 0 ? .6 : F.sour, F.hot > 0 ? 4 : 1.8, dt); F.drip = Math.max(0, F.drip - dt * .55); if (app.lens.on) app.lens.drip = Math.min(1, F.drip);
        // 見ていないあいだに、前かけが消える
        if (!F.gone && F.pour >= 2 && F.hold && !seen(N.perf_apron)) noApron();
        F.swing = app.damp(F.swing, 0, .45, dt); N.perf_hook.rotation.x = Math.sin(t * 5.4) * .5 * F.swing;
    }
};
/* 画面に入っているか（箱の8つの角で、きびしめに） */
const q = new THREE.Vector3(), bx = new THREE.Box3();
function seen(o) { bx.setFromObject(o); let l = 1, r = 1, b = 0; for (let i = 0; i < 8; i++) { q.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).applyMatrix4(app.camera.matrixWorldInverse); if (q.z > -.05) { b++; continue; } q.applyMatrix4(app.camera.projectionMatrix); if (q.x < 1.02) r = 0; if (q.x > -1.02) l = 0; } return b < 8 && !l && !r; }
function noApron() { F.gone = true; N.perf_apron.visible = false; sh.a.visible = false; F.swing = 1; }
const near = (x, y, d) => Math.hypot(app.me.x - x, app.me.z + y) < d;
/* 柱と台をよけて歩く。着いたら true */
async function go(s, sec) {
    const m = app.me; if (app.busy || app.passing) return false; app.grab(); const dx = s.x - m.x, dz = s.z - m.z, L = Math.hypot(dx, dz), k = L > .01 ? clamp(((PIL[0] - m.x) * dx + (-PIL[1] - m.z) * dz) / (L * L), 0, 1) : 0, cx = m.x + dx * k, cz = m.z + dz * k, hit = Math.hypot(cx - PIL[0], cz + PIL[1]) < .40 && k > .02 && k < .98;
    const T = sec || clamp(L / 1.7, .55, 2.2); if (hit) await m.ride([[(cx < -.05 ? -1 : 1) * .60, -PIL[1]], [s.x, s.z]], s, T * 1.35); else if (L > .10 || Math.abs(m.yaw - (s.yaw ?? m.yaw)) > .02) await m.glide(s, T); app.free(); return !app.busy && !app.passing && !app.handle;
}
/* ---------- 瓶 ---------- */
const P0 = V(0, 3.3, 1), Q0 = new THREE.Quaternion(), pp = new THREE.Vector3(), qq = new THREE.Quaternion(), qe = new THREE.Euler();
/* get(p, q) = 持った時の場所。F.w = 0 台の上 / 1 手の中 */
function bottle(get) { const b = N.perf_bottle, w = F.w, s = get(pp, qq); b.position.lerpVectors(P0, pp, w); b.position.y += Math.sin(w * Math.PI) * .10; if (F.who === 'gent') b.position.x -= Math.sin(w * Math.PI) * .20; b.quaternion.slerpQuaternions(Q0, qq, w); b.scale.setScalar(lerp(1, s, w)); b.updateMatrixWorld(true); if (F.w === 0 && F.who && !F.hold && F.who !== 'gent') F.who = null; }
const hold = (to, sec) => { const my = ++F.wk, a = F.w; return run(sec, (k) => { if (my === F.wk) F.w = a + (to - a) * k; }); };
function mine(p, o) { const c = app.camera, h = Math.tan(c.fov * Math.PI / 360) * .52, w = h * c.aspect; p.set(app.w > app.h ? w * .20 : Math.min(.055, w * .32), h * .66 + F.sh * h * .15, -.52); c.localToWorld(p); o.copy(c.quaternion).multiply(new THREE.Quaternion().setFromEuler(qe.set(.35, 0, 2.05 + F.sh * .22))); return .62; }
const mouth = () => N.perf_bottle.localToWorld(new THREE.Vector3(0, .27, 0));
function spill(n, s, sp = .25) { const p = mouth(); for (const o of drops) { const d = o.userData; if (o.visible || !n) continue; n--; o.visible = true; o.position.copy(p); d.t = 0; d.life = .34 + Math.random() * .12; d.s = s * (.6 + Math.random() * .7); d.v.set((Math.random() - .5) * sp, -.2 - Math.random() * .4, (Math.random() - .5) * sp); } }
/* 紳士の髪から、おでこ・ほおをつたうしずく。高さ → 顔の表面の奥行き（真ん中 / 横） */
const FY = [.30, .26, .22, .17, .12, .06, 0, -.04], FC = [.072, .123, .145, .140, .150, .153, .152, .120], FS = [.030, .082, .108, .112, .138, .143, .110, .092];
function trickle(dt) {
    const h = app.gent.bone.head; for (let i = 0; i < beads.length; i++) {
        const o = beads[i], d = o.userData; if (d.k >= 1) { o.visible = false; if (!(F.soak > 0) || Math.random() > dt * 5) continue; d.k = 0; d.x = (Math.random() - .5) * .19; d.s = .0055 + Math.random() * .0035; d.v = .42 + Math.random() * .35; o.visible = true; }
        d.k += dt * d.v * (.45 + 1.1 * Math.abs(Math.sin(d.k * 9 + i))); const y = lerp(FY[0], FY[7], Math.min(1, d.k)); let j = 0; while (j < 6 && y < FY[j + 1]) j++; const q = clamp((FY[j] - y) / (FY[j] - FY[j + 1]), 0, 1), w = Math.abs(d.x) / .1;
        o.position.set(d.x * (.75 + .25 * Math.min(1, d.k * 3)), y, lerp(lerp(FC[j], FC[j + 1], q), lerp(FS[j], FS[j + 1], q), w) + .007 * clamp((.27 - y) / .05, 0, 1) + d.s * .4); h.localToWorld(o.position); o.scale.set(d.s, d.s * 1.7, d.s);
    }
}
/* 栓をぬいて、台のすみに置く */
const CAP = V(.155, 3.145, 1.017), uncork = () => { if (F.cap) return; F.cap = .01; const o = N.perf_stopper; app.audio.cork(); return run(.55, (k) => { F.cap = Math.max(.01, k); o.position.lerpVectors(o.userData.p0, CAP, k); o.position.y += Math.sin(k * Math.PI) * .13; o.rotation.z = Math.sin(k * Math.PI) * -.5; }); };
const LID = V(-.71, 3.775, .846), unlid = () => { if (F.lid) return; F.lid = 1; const o = N.perf_potlid; app.audio.lid(); return run(.55, (k) => { o.position.lerpVectors(o.userData.p0, LID, k); o.position.y += Math.sin(k * Math.PI) * .10; o.rotation.set(1.15 * k, 0, 0); }); };

/* ---------- プレイヤー ---------- */
/* こする手のマークを、画面の左はし・右はしへ寄せる */
const earMark = (s) => { const h = document.querySelector('#hand'); if (h) h.style.marginLeft = s ? s * app.w * .30 + 'px' : ''; };
const POT = () => at(-.42, 2.95, V(-.62, 3.95, 1.02)), FACE = () => at(-.50, 3.20, V(.54, 4.28, 1.36));
/* 耳のクリームは、塗り終わったらすぐ薄れて、はしに少しだけ残る */
const wipeEars = () => { let was = 0; run(2.0, (k, t) => { const amt = 1 - Math.pow(.06, t - was); was = t; for (const x of [0, app.w]) app.lens.stroke(x, app.h * .22, x, app.h * .58, 'wipe', { rad: Math.min(.10, app.w * .16 / app.h), amt }); }); };
/* 紳士も向かいで、同じ側の耳をこすってみせる */
const rub = (e) => { const g = app.gent, s = e === 'L' ? 1 : -1; g.putHand(e, () => g.bone.head.localToWorld(new THREE.Vector3(s * .175, .055 + Math.sin(app.t * 11) * .030, -.01 + Math.cos(app.t * 11) * .025)), { palm: .07, out: 1, down: -.6 }); };
async function doEars() {
    if (F.ear || F.hold || F.ears >= 2 || F.demo || app.handle) return; const g = app.gent; if (!await go(POT())) return; app.follow = null; cancelInvite(app);
    app.grab(); g.walkTo(...EAR).then(() => g.faceTo(app.me.x, app.me.z)); await unlid(); app.audio.squish(1); await later(.3); await app.me.glide(FACE(), .8); app.free(); if (app.handle || F.ear || F.hold) return;
    F.ear = true; g.look = eye; g.emote({ joy: 1 }); let p = null, wet = 0;
    const side = () => F.ears ? 1 : -1, show = () => { g.ik.L = g.ik.R = null; if (F.ears < 2) { rub(F.ears ? 'L' : 'R'); earMark(side()); } else earMark(0); }; show();
    // どこをこすっても、今の側のはしに、耳の形に塗られる
    const paint = (k) => { const a = -1.35 + 2.7 * k, R = app.h * .13, n = [Math.cos(a) * Math.min(app.w * .055, R * .5), app.h * .40 + Math.sin(a) * R]; if (side() > 0) n[0] = app.w - n[0]; if (p) app.lens.stroke(p[0], p[1], n[0], n[1], 'cream', { rad: Math.min(.024, app.w * .035 / app.h), amt: .85 }); p = n; if (!wet) { wet = 1; app.audio.musicVol(.03, .12); } };
    const pop = () => { wet = 0; p = null; app.audio.squish(.8); app.audio.drop(1.5); app.audio.musicVol(.34, .15); };
    strokes(app, {
        need: 2, from: F.ears, dist: 150, after: .7, onMove(dx, dy, x, y, k) { paint(k); F.rubv = Math.min(1, Math.hypot(dx, dy) / 24); app.audio.set('cream', .20 * F.rubv, 480); }, onUp() { app.audio.set('cream', 0); },
        onTap(next) { const s = side(); app.audio.set('cream', .16, 480); run(.42, (k, t) => { if (F.ear) paint(t); }).then(() => { app.audio.set('cream', 0); p = null; if (F.ear && side() === s) next(); }); },
        onStep(n) { F.ears = n; pop(); show(); if (n === 2) glad(app); }, exit() { F.ear = false; earMark(0); g.ik.L = g.ik.R = null; app.audio.set('cream', 0); if (wet) app.audio.musicVol(.34, .2); if (F.ears < 2) app.me.glide(at(-.42, 2.55, V(-.55, 3.95, 1.05)), .8); }, done: () => pourShow()
    });
}
async function doPour() {
    if (F.ear || F.hold || F.pour >= NEED || F.demo || app.handle) return; const g = app.gent, wide = Math.max(0, app.w / app.h - 1.7) * .22; const s = at(.10, 2.50, V(SIDE[0] + .05, SIDE[1], 1.44)); s.yaw += wide; if (!await go(s)) return; app.follow = null; cancelInvite(app);
    F.hold = true; F.who = 'me'; g.look = null; g.walkTo(...SIDE).then(() => { g.look = eye; g.faceTo(app.me.x, app.me.z); }); uncork(); app.audio.clink(.6); hold(1, .7); g.emote({ joy: 1 });
    const shake = () => { F.shT = 1; return run(.16, () => { }).then(() => { F.shT = -1; return run(.18, () => { }); }).then(() => { F.shT = 0; }); };
    strokes(app, {
        need: NEED, from: F.pour, dist: 130, after: .9, onMove(dx, dy, x, y) { F.shT = clamp(F.shT * .8 - (dy + (Math.abs(dx) > Math.abs(dy) ? dx : 0)) * .06, -1.1, 1.1); }, onUp() { F.shT = 0; }, onTap(next) { shake().then(() => { if (F.hold) next(); }); },
        onStep(n) {
            F.pour = n; F.hot = 1.5; F.sour = .12; F.drip = 1.15; F.sun = 1 - .28 * (.35 + .65 * n / NEED); app.audio.pour(.55); app.audio.drop(.9 + n * .06); app.shake = .10; spill(6, .0036, .10);
            // しずくが、画面の上から流れる
            for (let i = 0; i < 5; i++) { const x = app.w * (.08 + .84 * (i + Math.random()) / 5), y = app.h * (.02 + Math.random() * .05), l = app.h * (.05 + Math.random() * .16); run(.05 + i * .07, () => { }).then(() => { app.lens.stroke(x, -10, x + (Math.random() - .5) * 8, y + l, 'water', { rad: .014 + Math.random() * .020 }); }); }
            if (n === 3) { g.emote({ worry: .7, smile: .3 }); app.audio.sniff(); }
        },
        exit() { F.hold = false; F.shT = 0; F.home = hold(0, .7).then(() => { app.audio.clink(.5); }); }, done: () => { app.grab(); F.home.then(() => { app.free(); finish(); }); }
    });
}

/* ---------- 紳士の芝居（先にやって見せる） ---------- */
/* ふり返ると、扉の裏に「耳にもよく塗りましたか」。紳士が壺から耳へ */
async function intro() {
    const g = app.gent; F.demo = 1; g.look = null; g.speed = 1.25; app.grab(); app.me.glide({ x: .03, z: app.w > app.h ? -1.25 : -1.72, yaw: Math.PI * .985, pitch: 0 }, .85); const w = g.walkTo(-.30, 4.17, 0); await later(1.9);
    app.me.glide(at(-.40, 2.35, V(-.42, 4.15, 1.25)), .95); await later(1); g.speed = .95; app.free(); g.look = eye; g.emote({ shock: 1 }); g.jump(.05); g.ik.L = ear('L'); g.ik.R = ear('R'); g.say(1.8); app.ui.line('perfume.ears'); await later(1.5);
    // ふたを取って、指でひとすくい
    const lid = N.perf_potlid; g.emote({ smile: 1 }); g.ik.L = null; g.look = () => V(-.8, 3.92, .9); g.extra = (add) => add('chest', .16, 0, .10); g.putHand('R', () => lid.localToWorld(new THREE.Vector3(.02, .07, 0)), { palm: .06, out: 1 }); await later(.4); await unlid(); g.putHand('R', () => V(-.78, 3.94, .95), { palm: .07, out: 1 }); await later(.45); app.audio.squish(1); await later(.15);
    g.extra = null; g.look = eye; g.emote({ joy: 1 }); rub('R'); rub('L'); await later(.45); app.audio.squish(.8); await later(.45); app.audio.squish(.8); await later(.45); g.ik.L = g.ik.R = null; praise(app); F.demo = 0; g.emote({ smile: 1 });
    invite(app, ...EAR, { side: -1, at: V(-.7, 3.92, 1.05) });
}
const ear = (e) => ({ at: () => app.gent.bone.head.localToWorld(new THREE.Vector3((e === 'L' ? 1 : -1) * .170, .06, -.01)), palm: .07, out: 1, down: -.6 });
/* 瓶を頭の上でふる: 彼の体から見た場所。口が頭のてっぺんへ向く */
function his(p, o) { const g = app.gent, s = F.gs || 0; p.set(-.315 + s * .035, 1.785 + Math.abs(s) * .035, .06); g.root.localToWorld(p); o.copy(g.root.quaternion).multiply(new THREE.Quaternion().setFromEuler(qe.set(.10, 0, -1.90 - s * .16))); return .84; }
async function pourShow() {
    if (F.poured) return F.pour >= NEED ? finish() : 0; const g = app.gent; F.poured = true; F.demo = 2; F.gs = 0; cancelInvite(app); g.look = null; g.emote({ smile: 1 }); app.follow = null;
    app.grab(); app.me.glide(at(-.02, 2.42, V(-.07, 3.74, 1.55)), 1.0); wipeEars(); await g.walkTo(0, 3.81, 0); g.emote({ joy: .7 }); g.look = () => V(0, 3.3, 1.3); await later(.15);
    // 栓をぬく
    const cap = N.perf_stopper, b = N.perf_bottle; g.extra = (add) => add('chest', .16); g.putHand('L', () => cap.localToWorld(new THREE.Vector3(0, .07, -.03)), { palm: .06, out: 1 }); g.putHand('R', () => b.localToWorld(new THREE.Vector3(-.115, .11, -.02)), { palm: .07, out: 1 }); await later(.45); g.grip = { L: .6, R: .5 }; await (uncork() || later(.1)); g.ik.L = null;
    // 頭の上へ。手は瓶の底についていく
    F.who = 'gent'; g.after = () => bottle(his); g.look = null; g.putHand('R', () => b.localToWorld(new THREE.Vector3(-.10 + .03 * F.w, lerp(.11, .035, F.w), -.02 * (1 - F.w))), { palm: .06, out: 1, down: -.4 }); await hold(1, .8); g.extra = (add) => { add('head', .10, 0, .16); add('chest', 0, 0, .05); }; g.emote({ joy: 1 });
    g.wet(1, 1.8); F.sun = Math.min(F.sun, .92); F.soak = 4.2; for (let i = 0; i < 3; i++) { app.audio.pour(.35); let c = 0; await run(.46, (k, t) => { F.gs = Math.sin(t * Math.PI * 2); if (t * 4 > c) { c++; spill(4, .0085, .14); } }); } F.gs = 0; g.extra = null; await hold(0, .95); app.audio.clink(.5); g.after = null; F.who = null; g.ik.R = null; g.grip = null;
    // くんくん……へんな顔
    app.me.glide(at(-.02, 2.58, V(-.02, 3.76, 1.52)), .7); app.audio.sniff(); g.emote({ joy: .4 }); g.extra = (add, t) => add('head', -.10 + Math.sin(t * 15) * .03, 0, .06); await later(.45);
    // すっぱい！ 顔をしかめてのけぞり、首をふって、手でぱたぱたあおぐ（顔はクリームで見えにくいので、体で見せる）
    g.emote({ cry: .8, worry: .6 }); g.tremble(1, .8); g.look = eye; g.extra = (add, t) => { add('head', -.16, Math.sin(t * 24) * .22, 0); add('chest', -.12); }; g.putHand('R', () => g.bone.head.localToWorld(new THREE.Vector3(-.27 + Math.sin(app.t * 17) * .06, .02, .16)), { palm: .07, out: 1, down: -.9 }); await later(.6); g.emote({ worry: 1, shock: .8 }); g.extra = (add) => { add('head', -.08, 0, .24); add('chest', -.10); }; g.say(1.1); app.ui.line('perfume.poured'); await later(1.7); app.ui.hush(); g.ik.R = null; g.extra = null; g.emote({ smile: 1 }); F.demo = 0; app.free(); if (F.pour >= NEED) return finish();
    invite(app, ...SIDE, { side: 1, at: V(-.02, 3.3, 1.25) });
}
/* 前かけの無くなった掛け具がゆれている。日は沈み、紳士はもう扉の前 */
async function finish() {
    if (F.ending || F.ears < 2) return; if (!F.poured) return pourShow(); F.ending = true; const g = app.gent; app.grab(); cancelInvite(app); app.follow = null; F.sun = .72; g.look = eye; g.emote({ joy: 1 }); g.extra = (add, t) => add('head', Math.sin(t * 8) * .06); g.say(.9); app.ui.line('perfume.poured2'); await later(1.3); g.extra = null; g.emote({ smile: 1 }); g.look = null;
    // 掛け具のほうへ歩いて、首をかしげる
    if (!F.gone) noApron(); F.swing = 1; app.reveal().then(() => { F.next = true; }); app.audio.clink(.7); app.me.glide(at(.60, 2.45, V(.93, 4.60, 1.42)), 1.5); g.speed = 1.2; await Promise.race([g.walkTo(...HOOK), later(1.8)]); g.look = () => V(1.36, 4.6, 1.7); g.faceTo(1.33, -4.6); F.swing = 1; app.audio.clink(.5); await later(.5);
    g.emote({ shock: .7 }); g.extra = (add) => add('head', 0, 0, .22); g.putHand('R', () => g.bone.head.localToWorld(new THREE.Vector3(-.10, .20 + Math.sin(app.t * 14) * .018, -.09)), { palm: .07, out: 1, down: -.2 }); await later(.9); g.look = eye; g.emote({ smile: 1 }); await later(.5);
    // まあいいか、と扉のわきへ
    g.ik.R = null; g.extra = null; g.look = null; g.walkTo(-.58, 4.66).then(() => { g.speed = .95; F.at = true; }); await later(.25); await app.me.glide(at(.46, 2.90, V(-.04, 5.0, 1.30)), .9); app.free(); while (!F.next) await later(.2); F.open = true; while (!F.at) await later(.1); if (app.passing) return;
    g.look = eye; await Promise.race([g.faceTo(app.me.x, app.me.z), later(1)]); if (app.passing) return; g.emote({ joy: 1 }); g.putHand('L', () => g.root.localToWorld(new THREE.Vector3(.52, 1.10, .22)), { down: -1 }); app.audio.voice('C', 'ささ'); g.say(.5); await later(1.8); if (app.passing) return; g.ik.L = null; g.emote({ smile: 1 });
}

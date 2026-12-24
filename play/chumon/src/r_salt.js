/* 塩の部屋: 気がつく・かぎ穴の目・4つの結末の分かれ道 */
import * as THREE from 'three';
import { portal } from './materials.js';
import { V, doors, swing, stand, strokes, blob, smoke, him } from './stage.js';
let F, N, T, G, app, room, eyes, wares, darks, paws, key, blobs;
const SHUT = .873, WAIT = 20, KEEP = [-.80, .80, 5.02, 5.62], HOLE = V(.205, 5.22, 1.44), YAW_IN = Math.PI;      // 紳士の向き: 0 = うしろの扉、PI = さいごの扉
const eye = () => app.camera.position, tween = (sec, fn) => new Promise((r) => app.anim(sec, fn, r)), wait = (s) => app.wait(s), upTo = (p, s) => Promise.race([p, app.wait(s)]);
/* 全体が見わたせる所: 左に紳士、正面に目、右に塩の壺 */
const wide = () => app.w > app.h ? stand(-.08, 1.55, V(.14, 5.2, 1.22)) : stand(-.20, .75, V(.41, 5.2, 1.18));
const mine = (m) => { m.onBeforeCompile = (s) => portal(s, room); m.customProgramCacheKey = () => 'salt_own' + (m.map ? 'm' : ''); return m; };   // 煙になるとき、部屋といっしょに消える材質

export default {
    exitX: 0, next: 'plate', floor: 'tile', mark: { x: .88, y: .62, yaw: 180 },      // 入ってくるプレイヤーの前に立つと、道がつまる
    probes: [[0, 1.4], [0, 3], [0, 4.5], [-.6, 3.6], [.7, 2.4]], key: { x: -1.35, y: 2.78, h: 2.0, c: '#fff0e2', i: 2.8 },
    async setup(a, r) {
        app = a; room = r; N = r.node; G = { tok: 0 }; F = { salt: 0, wipe: 0, wait: 0, clat: 0, face: 0, lid: SHUT, dim: 1, blink: 2, hb: .4, said: 0 };
        // 目は、気づくまで隠しておく
        eyes = ['L', 'R'].map((s) => ({ o: N['salt_eye_' + s], lid: N['salt_lid_' + s], low: N['salt_lidlow_' + s] })); for (const e of eyes) { e.x0 = e.lid.rotation.x; e.p = e.o.position.clone(); e.o.scale.setScalar(.985); } showEyes(false);
        // 壁の皿と塩入れ（がたがた鳴る）
        wares = []; for (let i = 1; i <= 18; i++) for (const [n, k] of [['salt_plate_', 0], ['salt_shaker_', 1]]) { const o = N[n + i]; if (o) wares.push({ o, k, q: o.quaternion.clone(), x: o.position.x, ph: i * 1.7 + k * .6, s: o.position.x > 0 ? 1 : -1 }); }
        F.lidAt = N.salt_jarlid.position.clone(); F.heapY = N.salt_heap.position.y; blobs = [blob(r, .84, 3.62, .95, .46, .46, { a: .5 })];
        const had = new Set(r.root.children);
        T = doors(a, r, { front: [{ n: 'salt_door' }], back: [{ n: 'door_prev' }], note: 'salt_backtext2', backtext: 'salt_backtext', isOpen: () => false, locked: () => pushed(), onBack: async () => { if (!F.over && !F.salted) await (F.eyes ? pulled() : F.began ? notice() : read()); return true; } });
        darks = r.root.children.filter((o) => !had.has(o)); darks.forEach((m) => { m.material = mine(new THREE.MeshBasicMaterial({ color: '#0d070c', side: THREE.DoubleSide })); });
        T.front.off = () => F.over || F.salted; T.front.stop = () => stand(-.10, 3.45, V(-.02, 5.2, 1.36)); T.back.off = () => F.over || F.salted;
        T.jar = { nodes: [N.salt_jar, N.salt_jarlid, N.salt_heap], near: V(.84, 3.62, 1.10), r: .34, off: () => F.over || F.salted, stop: () => stand(.24, 2.95, V(.85, 3.62, 1.12), 1.66), face: true, use: () => F.eyes ? salting() : notice() };
        T.lock = { nodes: [], stop: () => stand(.02, 4.12, V(.06, 5.22, 1.42)), face: true, off: () => F.over || F.salted, use: () => locked() };
        T.sign = { nodes: [], stop: spot, face: true, off: () => F.began || F.eyes, use: () => read() };
        // 開いた戸口（何もない所）も、さわれるように
        const gate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.5), new THREE.MeshBasicMaterial()); gate.visible = false; gate.position.copy(V(0, 5.18, 1.25)); const cast = gate.raycast; gate.raycast = function (...q) { if (F.open) cast.apply(this, q); }; r.root.add(gate);
        T.gate = { nodes: [gate], off: () => !F.open || F.gone, use: () => { if (F.gone) return; F.gone = true; leaveIn(); } };
        r.targets.push(T.jar, T.front, T.back, T.gate); makeSlab(); makePaws(); makeKey();
    },
    enter() { room.arrive(); app.gent.emote({ smile: 1 }); app.purr = 0; app.audio.musicVol(0, .5); app.audio.set('wind', .008, 240); }, shut: () => room.shut(),
    start() { if (!app.prev && N.door_prev.rotation.y > .5) room.shut(); app.load('end').catch(console.error); arrived(); },
    demo: () => !!F.demo, canTurn: () => !F.over && !F.salted,
    greet() { if (F.demo || F.over || F.salted) return; if (!F.began && !F.eyes) return read(); const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); app.audio.voice('C', F.eyes ? 'うううう' : 'ささ'); if (F.eyes) { F.wait += 3; g.wipe(1.4, { hand: 'LR' }); } },
    goal() {
        if (F.wiping) return { label: 'do_wipe', m: 'side', n: F.wipe, of: 3 }; if (F.rub) return { label: 'do_salt', m: 'side', n: F.salt, of: 3 };
        if (F.over || F.gone) return null; if (F.open) return { label: 'go_in', at: V(.08, 5.2, 1.15), t: T.gate }; if (F.salted) return null;
        if (!F.eyes && !F.began) return F.here ? { label: 'see', at: V(.12, .05, 1.50), t: T.sign } : null;
        if (!F.eyes) return F.read && F.seen ? { label: 'door', at: V(-.30, 5.2, 1.08), t: T.front } : null;
        if (away()) return { label: 'pull', at: V(.34, .1, 1.04), t: T.back };
        if (app.flags.key && -app.me.z > 3.4) return { label: 'lock', at: HOLE, t: T.lock };
        return { label: 'salt', at: V(.84, 3.62, 1.16), t: T.jar };
    },
    update(a, r, dt, t) {
        r.dark(); if (F.melting) darks.forEach((m) => { m.visible = true; }); const q = Math.min(1, F.wait / WAIT);
        // 皿と塩入れ
        F.clat = Math.max(0, F.clat - dt * .55); if (F.clat > 0 || F.faceWas !== F.face) { F.faceWas = F.face; for (const w of wares) { const k = F.clat * (w.k ? .30 : .085); Q1.setFromAxisAngle(AX, Math.sin(t * (w.k ? 23 : 34) + w.ph) * k); if (!w.k && F.face) { Q1.premultiply(Q2.setFromAxisAngle(AY, w.s * .62 * F.face)); w.o.position.x = w.x - w.s * .09 * F.face; } w.o.quaternion.multiplyQuaternions(Q1, w.q); } }
        // 灯がほそり、心臓が鳴る
        F.dimv = a.damp(F.dimv ?? 1, F.dim, 2.2, dt); const fl = F.dim < 1 ? (Math.sin(t * 13) * Math.sin(t * 7.1) > .72 ? -.12 : 0) + Math.sin(t * 2.3) * .03 : 0; const L = Math.max(.1, F.dimv + fl); r.lamp.value = L; r.sun.value = .45 + .55 * F.dimv; for (const n of ['shade', 'bulb']) { const m = r.mats[n]; if (m) m.emissiveIntensity = m.userData.glow * L; }
        if (F.heart && (F.hb -= dt) < 0) { a.audio.heart(F.heart); F.hb = 1.05 - .4 * q; }
        // かぎ穴の目
        if (F.eyes) { if ((F.blink -= dt) < -.16) F.blink = 1.8 + Math.random() * 3; const to = F.lid + (F.blink < 0 && F.lid < .3 ? (SHUT - F.lid) * (1 - Math.abs(F.blink + .08) / .08) : 0); F.lv = a.damp(F.lv ?? SHUT, to, F.blink < 0 ? 45 : F.lidk || 9, dt);
            const c = F.gaze || a.camera.position; for (const e of eyes) { e.lid.rotation.x = e.x0 + F.lv; const dx = c.x - e.p.x, dz = c.z - e.p.z, dy = c.y - e.p.y, k = THREE.MathUtils.clamp; e.o.rotation.y = a.damp(e.o.rotation.y, k(Math.atan2(dx, dz) + Math.sin(t * 1.9) * .015, -.25, .25), 11, dt); e.o.rotation.x = a.damp(e.o.rotation.x, k(-Math.atan2(dy, Math.hypot(dx, dz)), -.2, .2), 11, dt); } }
        // 紳士が押しているあいだ、扉がゆれる
        if (F.shove) { F.shove = Math.max(0, F.shove - dt); N.salt_door.rotation.y = N.salt_door.userData.y0 + Math.sin(t * 40) * .007 * Math.min(1, F.shove * 4); }
        // えらばずにいると、声がつづき、涙がたまっていく
        const free = F.eyes && !F.demo && !F.over && !F.salted && !a.handle && !a.busy && !a.passing;
        if (free) { if (!away() && !(a.flags.key && -a.me.z > 3.4)) F.wait += dt; F.talk = (F.talk || 0) + dt; const next = SAID[F.said]; if (next && F.talk > next[0]) { F.said++; a.ui.line(next[1], { valid: () => !F.over && !F.salted && !F.rub }); if (next[1] === 'salt.v5') a.ui.glow(true); } if (F.wait >= WAIT) tears(); }
        if (F.eyes && !F.over && !F.salted) { const want = F.wiping ? .58 * (1 - F.wipe / 3) + .02 : THREE.MathUtils.smoothstep(F.wait, 11, WAIT) * .52; if (want > .001) a.lens.wake(); a.lens.rise = a.damp(a.lens.rise, want, 2.5, dt); a.lens.drip = want > .05 ? .35 : 0; } else if (a.lens.rise > 0) { a.lens.rise = Math.max(0, a.lens.rise - dt * .5); a.lens.drip = 0; }
        if (F.wiping && !F.touched && (F.lazy += dt) > 9) a.release();
        if (paws.run) runPaws(dt);
        // 鍵を持っていれば、えらぶ間は画面の左下に見えている
        if (!F.over) { key.visible = !!(a.flags.key && F.eyes && !F.salted && !a.handle && !a.passing); if (key.visible) { key.position.copy(corner()); key.quaternion.copy(a.camera.quaternion).multiply(Q1.setFromEuler(TILT)); key.scale.setScalar(.5); } }
    }
};
const TILT = new THREE.Euler(-.5, 1.25, .35), corner = () => { const h = Math.tan(app.camera.fov * Math.PI / 360) * .42, w = h * app.camera.aspect; app.camera.updateMatrixWorld(true); return app.camera.localToWorld(new THREE.Vector3(-w + .05, -h + .06, -.42)); };
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
const SAID = [[1.2, 'salt.v3'], [5.6, 'salt.v4'], [10.4, 'salt.v5'], [14.6, 'salt.v6']];
const away = () => Math.cos(app.me.yaw) < -.35;
const showEyes = (v) => { for (const e of eyes) e.o.visible = e.lid.visible = e.low.visible = v; };
const crumpled = { crumple: 1, cry: 1, fear: .4 };

/* 入ってきた。紳士はもう、扉の裏の文字を読んでいる。手のマークがそちらを指す（ほうっておいても、読みはじめる） */
const spot = () => stand(...(app.w > app.h ? [-.55, 2.75] : [-.78, 3.05]), V(.17, .30, 1.36));
function arrived() {
    const g = app.gent; F.here = true; g.emote({ smile: 1 }); g.walkTo(.44, 1.12, 0); g.look = () => V(-.05 + .16 * Math.sin(app.t * 2.6), .05, 1.75 - Math.min(.5, (app.t % 9) * .06)); g.say(1.2); app.audio.voice('C', 'むむむむ'); app.wait(6).then(() => { if (!F.began && !F.eyes) read(); });
}
/* 紳士が扉の裏の長い文字を読む。笑顔が消えて、さいごの扉へ走る */
async function read() {
    if (F.began || F.eyes || F.over) return; const g = app.gent, my = ++G.tok, on = () => my === G.tok && !F.eyes; F.began = true; F.demo = 1; app.me.glide(spot(), 1.1); g.say(.8); app.audio.voice('C', 'むむむむ'); await wait(.8); if (!on()) return;
    // ふり返ると、もう笑っていない
    g.emote({ smile: .25, worry: .5 }); await wait(.3); g.look = eye; g.faceTo(app.me.x + .1, app.me.z); await wait(.4); if (!on()) return; app.follow = him(app, 1.42, -.05); g.emote({ worry: 1 }); g.say(1.0); app.ui.line('salt.read'); await wait(1.45); if (!on()) return;
    // 自分の手のクリームを見る
    app.ui.line('salt.read2'); g.look = () => g.world('handL').add(g.world('handR')).multiplyScalar(.5); for (const [e, s] of [['L', 1], ['R', -1]]) g.putHand(e, () => g.root.localToWorld(new THREE.Vector3(s * .13, 1.20, .36)), { out: 1, twist: [0, s * 1.2, 0] }); await wait(1.6); if (!on()) return;
    g.look = eye; g.emote({ fear: .8, worry: .6 }); g.tremble(.5); g.say(2.4); app.ui.line('salt.realise'); await wait(2.0); if (!on()) return; F.read = true; F.demo = 0; app.wait(.6).then(() => { F.seen = true; }); g.putHand('L', null); g.putHand('R', null); push(my);
}
/* 「遁げ……。」 さいごの扉をがたがた押す。手のマークも扉を指すので、いっしょに押す */
async function push(my) {
    const g = app.gent, on = () => my === G.tok && !F.eyes && !F.over; app.follow = null; wait(1.1).then(() => on() && app.ui.line('salt.push')); app.me.glide(stand(-.70, 2.50, V(app.w > app.h ? -.05 : .02, 5.2, 1.22)), 1.3); g.look = null; g.emote({ fear: 1 }); g.tremble(.6);
    await upTo(g.runTo(.42, 2.9), 2); if (!on()) return; await upTo(g.runTo(.32, 4.60, YAW_IN), 2.5); if (!on()) return; g.putHand('L', V(.18, 5.19, 1.30)); g.putHand('R', V(.46, 5.19, 1.22)); await wait(.3);
    while (on()) { app.audio.rattle(); F.shove = .55; g.extra = (add, t) => add('spine', .10 + Math.sin(t * 34) * .03); F.clat = Math.max(F.clat, .18); await wait(.7); if (!on()) return; g.extra = null; await wait(1.0); }
}
/* 扉を押した。気づく前なら目が開く。そのあとは、にらまれるだけ */
function pushed() { if (!F.eyes) return notice(); F.wait += 4; F.clat = .6; app.audio.plates(.6); F.blink = 0; app.audio.voice('N1', 'ふふふ'); if (!F.over && !F.salted) sob(); }

/* かぎ穴の奥で、青い目が2つひらく */
async function notice() {
    if (F.eyes || F.over) return; const g = app.gent; G.tok++; F.eyes = true; F.read = true; F.demo = 2; F.lid = SHUT; app.grab(); app.follow = null; app.ff = 1; g.path = null; g.extra = null; g.putHand('L', null); g.putHand('R', null);
    // しいんとして、皿がひとりでに鳴り、灯がほそる
    F.dim = .58; F.heart = .9; F.clat = 1; app.audio.plates(1); app.audio.set('wind', 0); g.emote({ fear: 1 }); g.look = V(0, 5.3, 1.46); g.speed = 1.3; upTo(g.walkTo(1.02, 4.32), 2).then(() => F.demo === 2 && !F.crum && g.faceTo(0, -5.3));
    app.me.glide(stand(.03, app.w > app.h ? 3.95 : 3.72, V(0, 5.3, app.w > app.h ? 1.27 : 1.44), 1.50), .9); showEyes(true); await wait(.95);
    app.audio.eyeOpen(); F.lidk = 5; F.lid = 0; F.gaze = V(-.9, 3.6, 1.2); await wait(.5); F.gaze = V(.9, 3.6, 1.2); await wait(.35); F.gaze = null; F.lidk = 0; app.ui.line('salt.v1'); await wait(1.45);
    // 紳士の顔が、くしゃくしゃの紙くずになる
    F.crum = true; g.walkTo(.17, 4.0, 0); app.me.glide(app.w > app.h ? stand(-.12, 2.85, V(.04, 4.0, 1.24), 1.47) : stand(-.10, 2.75, V(.12, 4.0, 1.30), 1.47), .8); g.look = eye; await wait(.65); app.audio.paper(); app.ui.line('salt.v2');
    g.emote({ crumple: .45, fear: 1 }); for (const [e, s] of [['L', 1], ['R', -1]]) g.putHand(e, () => g.root.localToWorld(new THREE.Vector3(s * .17, 1.12, .34)), { out: 1, down: -.8 }); await wait(.45); app.audio.paper(); g.emote(crumpled); g.tremble(1); await wait(1.5);
    // 見わたせる所へもどり、手のマークが塩の壺を指す
    g.putHand('L', null); g.putHand('R', null); g.tremble(.5); app.me.glide(wide(), 1.2); await wait(.45); F.demo = 0; app.free(); sob();
}
/* 泣きながら、うろうろする */
async function sob() {
    const g = app.gent, my = ++G.tok, on = () => my === G.tok && !F.over && !F.salted; g.emote(crumpled); g.speed = .8; g.look = V(0, 5.3, 1.4); const front = () => -app.me.z > 3.1;        // かぎ穴の前にいるあいだは、うしろへよける
    while (on()) { await upTo(g.walkTo(...(front() ? [-.88, 2.65] : [-.50, 3.35])), 3); if (!on()) return; g.look = eye; upTo(g.faceTo(app.me.x, app.me.z), 1); await wait(1.0); if (!on()) return; await upTo(g.wipe(2.0, { hand: 'LR', rate: 7 }), 2.4); if (!on()) return; await wait(1.4); if (!on()) return; g.look = V(0, 5.3, 1.4); await upTo(g.walkTo(...(front() ? [-.80, 2.95] : [-.66, 3.95])), 3); if (!on()) return; await wait(1.2); }
}

/* ---------- 1. kekko: 塩をもみこむ ---------- */
function salting() {
    if (F.rub || F.salted || F.over) return; F.rub = true; app.follow = null; app.ui.glow(false); const g = app.gent, lid = N.salt_jarlid;
    if (!F.lidOff) { F.lidOff = true; app.audio.lid(); const to = F.lidAt.clone().add(new THREE.Vector3(.155, -.135, .150)), q0 = lid.quaternion.clone(), q1 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(.69, 0, -.72), 1.15); app.anim(.6, (k) => { lid.position.lerpVectors(F.lidAt, to, k); lid.position.y += Math.sin(k * Math.PI) * .16; lid.quaternion.slerpQuaternions(q0, q1, k); }, () => app.audio.lid()); }   // ふたは壺に立てかける
    const dust = () => smoke(app, room, V(.80, 3.58, 1.24), { n: 7, r: .07, up: .10, size: .05, sec: .7, col: '#ffffff', a: .5 }), line = (x0, y0, x1, y1, rad = .15) => app.lens.stroke(x0, y0, x1, y1, 'salt', { rad, amt: .62 });
    strokes(app, {
        need: 3, from: F.salt, dist: 170, after: .7, onMove: (dx, dy, x, y) => { line(x - dx, y - dy, x, y); F.sv = (F.sv || 0) + Math.hypot(dx, dy); if (F.sv > 60) { F.sv = 0; app.audio.salt(.8); } },
        onTap: (next) => { const s = F.salt % 2 ? -1 : 1, h = app.h * (.35 + .16 * F.salt); app.audio.salt(1); let was = 0; app.anim(.32, (k) => { const X = (u) => app.w * (.5 + s * (u - .5) * .9); line(X(was), h, X(k), h + 20); was = k; }, next); },
        onStep: (n) => { F.salt = n; F.wait = Math.min(F.wait, 8); app.audio.salt(1.2); app.audio.squish(.4); dust(); tween(.4, (k) => { N.salt_heap.position.y = F.heapY - .014 * (n - 1 + k); });
            // 紳士も、つられて自分にもみこむ
            if (n === 1) { G.tok++; g.path = null; g.faceTo(app.me.x, app.me.z); g.look = eye; g.emote({ crumple: .75, worry: .6 }); } if (n === 2) { g.salt(1, 2.2); g.wipe(2.6, { hand: 'LR' }); g.emote({ crumple: .35, smile: .5, tear: 1 }); } if (n === 3) app.ui.line('salt.salting'); },
        done: () => served(), exit: (ok) => { F.rub = false; if (!ok) { app.me.glide(wide(), .9); if (F.eyes && !F.over && !F.salted) sob(); } }
    });
}
/* 塩が肌にしみこみ、残ったつぶは上から順に、ぱらぱら落ちる（ふちにだけ少し残る） */
function soak() {
    app.anim(1.9, (k, t) => { const y = app.h * (-.05 + 1.1 * t); for (const d of [0, .06]) app.lens.stroke(app.w * .20, y - app.h * d, app.w * .80, y - app.h * d, 'wipe', { rad: .10, amt: .85 }); });
    const n = 90, P = new Float32Array(n * 3), S = [], h = Math.tan(app.camera.fov * Math.PI / 360) * .5, w = h * app.camera.aspect; for (let i = 0; i < n; i++) S.push({ x: (Math.random() * 1.5 - .75) * w, y: (1 - 2 * i / n) * h, z: -.5 + Math.random() * .06, d: i / n * .62, v: (Math.random() - .5) * .04 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.PointsMaterial({ color: '#ffffff', size: .0052 }), o = new THREE.Points(g, m); o.frustumCulled = false; o.raycast = () => { }; app.camera.add(o);
    app.anim(2.6, (k, t) => { S.forEach((s, i) => { const q = Math.max(0, t - s.d) * 2.6; P[i * 3] = s.x + s.v * q; P[i * 3 + 1] = q ? s.y - .55 * q * q : 9; P[i * 3 + 2] = s.z; }); g.attributes.position.needsUpdate = true; }, () => { o.removeFromParent(); g.dispose(); m.dispose(); });
}
/* さいごの扉が、ひとりでに開く */
async function served() {
    if (F.salted || F.over) return; F.salted = true; app.grab(); G.tok++; const g = app.gent; g.path = null; g.tremble(0); g.emote({ smile: .8, tear: 1 }); F.heart = 0; F.gaze = null; F.lid = .42; g.look = V(0, 5.3, 1.4); g.walkTo(-.50, 4.10, null).then(() => g.faceTo(app.me.x, app.me.z));
    soak(); const go = app.me.glide(app.w > app.h ? stand(.16, 2.25, V(-.04, 5.3, 1.28)) : stand(.26, 1.95, V(-.24, 5.3, 1.20)), 1.3); await app.reveal(); await go; await wait(.35); F.lidk = 6; F.lid = SHUT; await wait(.5); showEyes(false); N.salt_backtext2.visible = true;
    app.anim(2.2, (k) => { app.post.u.uLift.value = 1 - .85 * k; }); room.open(2.4, 2.2); F.dim = .42; await wait(1.5); F.open = true; app.free(); g.look = eye; g.emote({ smile: 1 });
}
async function leaveIn() { await app.pass(); const e = await app.load('end'); if (app.room !== e) app.drop(e); }

/* ---------- 2. kamikuzu: 従わない。涙をぬぐい、犬が来る ---------- */
async function tears() {
    if (F.wiping || F.over || F.salted) return; F.wiping = true; F.lazy = 0; F.touched = false; app.follow = null; app.ui.glow(false); app.me.glide(wide(), .8);
    const sweep = (x0, y0, x1, y1) => { F.touched = true; app.lens.stroke(x0, y0, x1, y1, 'wipe', { rad: .13 }); };
    strokes(app, {
        need: 3, dist: 170, after: .35, onMove: (dx, dy, x, y) => { sweep(x - dx, y - dy, x, y); F.sv = (F.sv || 0) + Math.hypot(dx, dy); if (F.sv > 130) { F.sv = 0; app.audio.squish(.35); } },
        onTap: (next) => { let was = 0; const s = F.wipe % 2 ? -1 : 1; app.audio.squish(.4); app.anim(.34, (k) => { const X = (u) => app.w * (.5 + s * (u - .5)); sweep(X(was), app.h * .74, X(k), app.h * .70); was = k; }, next); },
        // ぬぐうたびに、部屋がかわる
        onStep: (n) => { F.wipe = n; F.touched = true; if (n === 1) { app.audio.plates(.8); F.clat = .7; tween(.7, (k) => { F.face = k; }); } if (n === 2) { F.dim = .34; app.audio.lid(); F.heart = 1; } if (n === 3) { F.gaze = V(.2, 0, 1.0); app.audio.dogs(2, .25); } },
        exit: () => { F.wiping = false; for (let i = 0; i < 7; i++) app.lens.stroke(0, app.h * (.28 + i * .12), app.w, app.h * (.28 + i * .12), 'wipe', { rad: .10, amt: .9 }); dogs(); }
    });
}
/* うしろの扉をつき破って、犬が2ひき。見えるのは足あとだけ */
async function dogs() {
    if (F.over || F.salted) return; F.over = true; F.demo = 3; app.grab(); G.tok++; const g = app.gent, bd = N.door_prev; app.lens.rise = 0; F.heart = 0; F.lid = 0; F.gaze = V(.2, 0, 1.0); g.look = V(0, 0, 1.2); g.emote({ crumple: 1, shock: 1, tear: 1 }); g.runTo(.82, 2.72, null).then(() => g.faceTo(0, 0));
    app.audio.dogs(5, .6); app.ui.line('salt.dogs'); const spot = app.w > app.h ? [-.95, 2.60] : [-.92, 2.72]; F.slab.visible = true; app.me.glide(stand(...spot, V(.10, .2, .95)), .9); await wait(.65);
    for (let i = 0; i < 2; i++) { app.audio.shut(1.3); app.shake = .5; F.clat = .6; await tween(.26, (k, t) => { bd.rotation.x = -.045 * Math.sin(t * Math.PI); }); await wait(.10); }
    // 破れて、たおれる
    app.audio.burst(); app.shake = 1.2; F.clat = 1; smoke(app, room, V(0, .5, .3), { n: 22, r: .6, up: .5, size: .34, sec: 1.8, col: '#d9b9a6' }); app.audio.dogs(5, 1); tween(.42, (k, t) => { bd.rotation.x = -1.545 * Math.min(1, t * t * 1.12); bd.position.y = .02 * t; }).then(() => { app.audio.shut(1.6); app.shake = .9; }); await wait(.30);
    paws.t = 0; paws.run = true; paws.o.visible = true; await wait(.22); app.me.glide(stand(spot[0] + .02, spot[1] - .25, V(.02, 5.2, .98)), .95); g.fall(4.5); await wait(.72);
    // さいごの扉へ飛びこむ
    app.audio.burst(); app.shake = 1.3; showEyes(false); F.clat = 1; F.dim = .22; tween(.7, (k, t) => { N.salt_door.rotation.y = N.salt_door.userData.y0 + 1.5 * Math.min(1, t * 4) - (t > .25 ? .30 * Math.sin((t - .25) * 9) * (1 - t) : 0); }); await wait(.25); app.audio.yowl(1); app.audio.plates(1); app.ui.line('salt.dogs2'); await wait(.55); app.audio.dogs(4, .7); app.shake = .7; F.clat = 1; await wait(.5); g.look = eye; app.me.glide(app.w > app.h ? stand(-.62, 1.45, V(.55, 3.0, 1.05)) : stand(-.66, 1.40, V(.74, 2.85, 1.0)), 1.2); await wait(.3);
    vanish('kamikuzu');
}
/* 部屋が煙になって、野原があらわれる */
async function vanish(how, o = {}) {
    F.melting = how === 'kamikuzu'; app.flags.how = how; F.dim = 1; app.audio.fade(4); app.follow = null; app.ui.glow(false); blobs.forEach((b) => app.anim(1.6, (k) => { b.material.opacity = .5 * (1 - k); })); app.free(); await app.melt({ to: 'end', at: [.35, 9.0], sec: 3.3, ...o }); unload(); app.script.start && app.script.start(app, app.room);
}
/* 使わなくなった皿の間を片づける */
function unload() { app.load('plate').then((r) => app.drop(r)).catch(() => { }); }
/* 破れてたおれた扉の、むこうがわの面 */
function makeSlab() {
    const d = N.door_prev; d.updateWorldMatrix(true, true); const b = new THREE.Box3(); d.traverse((o) => { if (o.isMesh && !/backtext/.test(o.name + o.parent.name)) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); b.translate(d.getWorldPosition(new THREE.Vector3()).negate());
    const wood = room.mats.dark.map, z = b.max.z + .004, g = F.slab = new THREE.Group(), add = (x0, x1, y0, y1, dz, c) => { const q = new THREE.PlaneGeometry(x1 - x0, y1 - y0), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (x1 - x0), u.getY(i) * (y1 - y0)); const m = new THREE.Mesh(q, mine(new THREE.MeshBasicMaterial({ map: wood, color: c }))); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z + dz); m.raycast = () => { }; m.userData.pass = true; g.add(m); };
    const { x: X0, y: Y0 } = b.min, { x: X1, y: Y1 } = b.max; add(X0, X1, Y0, Y1, 0, '#8d6472'); for (const [y0, y1] of [[.12, .78], [.92, Y1 - .12]]) { add(X0 + .11, X1 - .11, y0, y1, .002, '#4a2a38'); add(X0 + .125, X1 - .125, y0 + .015, y1 - .015, .004, '#7d5564'); } g.visible = false; d.add(g); F.slabZ = z;
}
/* 足あと: 2ひきぶんの並びを先に作り、走る速さで1つずつ出す */
function makePaws() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#3a1622'; for (const [a, b, r, s] of [[32, 42, 13, .8], [13, 25, 6, 1.3], [25, 14, 6.5, 1.3], [39, 14, 6.5, 1.3], [51, 25, 6, 1.3]]) { x.beginPath(); x.ellipse(a, b, r, r * s, 0, 0, 7); x.fill(); } const map = new THREE.CanvasTexture(c); map.anisotropy = 4;
    const L = []; for (const [x0, ph] of [[-.17, 0], [.19, .31]]) for (let y = .25 + ph; y < 5.05; y += .62) for (const [dx, dy] of [[-.075, 0], [.065, .10], [-.06, .27], [.075, .36]]) L.push({ x: x0 + Math.sin(y * 1.3 + ph * 9) * .10 + dx, y: y + dy }); L.sort((a, b) => a.y - b.y);
    const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(.135, .135), mine(new THREE.MeshBasicMaterial({ map, transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })), L.length), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    L.forEach((p, i) => o.setMatrixAt(i, M.compose(V(p.x, p.y, p.y < 2.16 ? F.slabZ + .032 + .026 * p.y : .006), Q.setFromEuler(E.set(-Math.PI / 2, 0, (i % 5 - 2) * .09)), one))); o.count = 0; o.visible = false; o.frustumCulled = false; o.raycast = () => { }; o.userData.pass = true; o.renderOrder = 2; room.root.add(o); paws = { o, L, t: 0, run: false };
}
function runPaws(dt) { paws.t += dt; const y = .2 + paws.t * 4.6; let n = paws.o.count; while (n < paws.L.length && paws.L[n].y < y) { if (n % 2 === 0) app.audio.step('bare', .9); n++; } paws.o.count = n; if (n === paws.L.length) paws.run = false; }

/* ---------- 3. hikeba: うしろの扉は、引けば開く ---------- */
async function pulled() {
    if (F.over || F.salted || app.passing) return; F.over = true; F.demo = 3; app.grab(); G.tok++; app.follow = null; app.ui.glow(false); const g = app.gent, bd = N.door_prev; g.look = V(0, 0, 1.1); g.emote({ crumple: .8, worry: 1 }); g.path = null; blobs.forEach((b) => { b.visible = false; }); const near = upTo((-g.z > 2.8 ? upTo(g.runTo(.40, 2.7), 1).then(() => g.runTo(.42, .95, null)) : g.runTo(.42, .95, null)).then(() => g.faceTo(0, 0)), 1.4); F.lid = 0;
    const [there] = await Promise.all([app.me.glide(stand(-.45, 2.5, V(.36, 0, 1.12)), 1.0), app.load('end'), near]);
    // 扉のむこうは、もう野原。見た目を変えずに半回転して、先に置いておく
    g.look = null; g.wantYaw = null; app.flags.how = 'hikeba'; app.flip(); await app.reveal('end'); g.look = eye; app.audio.latch(); app.audio.creak(1.1); app.audio.set('wind', .10, 420); await swing(app, bd, .26, .75); app.ui.line('salt.pulled'); g.emote({ crumple: .5, shock: .8 }); g.jump(.05); F.lid = 0; await wait(.65);
    F.heart = 0; F.demo = 0; app.free(); app.pass({ to: 'end', open: () => { app.audio.creak(.7); g.emote({ joy: 1 }); return swing(app, bd, 1.62, .75); } }).then(unload);
}

/* ---------- 4. heiten: 金庫の鍵で、外からしめる ---------- */
function makeKey() {
    const m = mine(new THREE.MeshStandardMaterial({ color: '#d8a548', roughness: .32, metalness: .85, emissive: '#5a3410', emissiveIntensity: .5 })); m.customProgramCacheKey = () => 'salt_key'; key = new THREE.Group(); const add = (g, x, y, z, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.raycast = () => { }; o.userData.pass = true; key.add(o); };
    add(new THREE.TorusGeometry(.026, .0065, 10, 24), 0, 0, .092); add(new THREE.CylinderGeometry(.0065, .0065, .10, 12), 0, 0, .016, Math.PI / 2); add(new THREE.BoxGeometry(.007, .030, .010), 0, -.016, -.022); add(new THREE.BoxGeometry(.007, .022, .010), 0, -.013, -.004); key.children[0].rotation.y = Math.PI / 2; key.visible = false; room.root.add(key);
}
async function locked() {
    if (F.over || F.salted) return; F.over = true; F.demo = 3; app.grab(); G.tok++; app.follow = null; app.ui.glow(false); const g = app.gent, hole = HOLE.clone().add(new THREE.Vector3(0, -.01, .03)); g.look = () => HOLE; upTo(g.walkTo(-.92, 3.95), 2).then(() => g.faceTo(0, -5.3)); g.emote({ crumple: .7, worry: 1 }); app.me.glide(stand(.05, 4.12, V(.08, 5.22, app.w > app.h ? 1.28 : 1.42), 1.52), .6);
    // 手もとの鍵が、かぎ穴へ
    app.camera.updateMatrixWorld(true); F.gaze = hole; await wait(.3); const from = corner(); key.visible = true; app.audio.coin(); await tween(.8, (k) => { key.position.lerpVectors(from, hole, k); key.scale.setScalar(.5 + .5 * k); key.position.y += Math.sin(k * Math.PI) * .05; key.rotation.set(.5 * (1 - k), -.7 * (1 - k), .5 * (1 - k)); F.gaze = key.position; }); app.audio.knob(); F.blink = 0; await wait(.25);
    await tween(.32, (k) => { key.rotation.z = -1.5 * k; }); app.audio.lockUp(); app.shake = .3; F.heart = 0; await wait(.25);
    // 目が、しぶしぶ閉じる
    F.gaze = V(-.6, 4.0, 1.0); g.emote({ crumple: .4, shock: .6 }); await wait(.3); app.ui.line('salt.locked'); F.lidk = 4; F.lid = SHUT; await wait(1.1); showEyes(false); app.audio.rattle(); F.shove = .5; app.shake = .2; await wait(.2);
    room.root.updateMatrixWorld(true); N.salt_door.attach(key); vanish('heiten', { keep: KEEP });
}

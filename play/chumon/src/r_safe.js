/* 金庫とクリームの部屋: 金物を金庫へ・ひとりでに鍵がかかる・顔じゅうにクリーム・椅子がこちらを向く */
import * as THREE from 'three';
import { SIGNS } from './text.js';
import { V, doors, swing, glad, calm, praise, invite, cancelInvite, him, stand, rest, put, blob } from './stage.js';
let F, N, app, room, T;
const FULL = .78, RAD = Math.PI / 180, OPEN = 113 * RAD, SHUT = 30 * RAD, eye = () => app.camera.position, wide = () => app.w > app.h, plain = (k) => SIGNS[k].split('／').join('');
/* 立つ所。W: 金庫と紳士を見る / S: 金庫に物を置く / B: つぼの前 / P: 塗る / L: 食堂をふりかえる / X: 出口の前 */
const at = (x, y, tx, ty, h, e) => stand(x, y, V(tx, ty, h), e);
const W = () => at(.24, 1.52, -.86, 3.35, wide() ? 1.05 : 1.0), S = () => wide() ? at(0, 2.30, -.92, 3.62, .92) : at(-.10, 2.74, -.70, 3.90, .84), B = () => at(.16, 5.72, .26, 7.6, wide() ? 1.34 : 1.24), P = () => at(.06, 6.34, .02, 7.6, 1.16, 1.50), Q = () => at(.06, 6.34, .0, 7.6, 1.40, 1.52), L = () => wide() ? at(.46, 4.72, .30, 3.0, .50, 1.40) : at(.50, 5.30, .32, 3.0, .56, 1.46), X = () => at(.34, 6.02, .42, 8, 1.24);
const THINGS = [['put_pin', ['safe_pin']], ['put_cuff', ['safe_cuff_1', 'safe_cuff_2']], ['put_wallet', ['safe_wallet']], ['put_glasses', ['safe_glasses']]];
/* カメラの移動。お手本の間は「とばす」で早くなる */
const go = (to, sec) => { const p = app.me.glide(to, sec); app.me.tw.pace = () => app.demo ? app.ff || 1 : 1; return p; };

export default {
    exitX: .75, next: 'perfume', floor: 'tile', mark: { x: -1.08, y: 3.12, yaw: 146 },
    probes: [[0, 1.4], [-.6, 2.9], [.6, 3.3], [.1, 5.7], [.25, 7.45]], key: { x: -1.45, y: 4.6, h: 2.0, c: '#ffd2b0', i: 1.5 },
    async setup(a, r) {
        app = a; room = r; N = r.node; r.windX.value = -1; F = { n: 0, chairs: [], v: 0, demo: 0 };
        N.safe_door.rotation.set(0, OPEN, 0); N.safe_door.updateMatrixWorld(true);
        // 紳士のピンと財布は、同じ物をもう1つずつ、下の段に置く
        const twin = (o, x, y, z, ry) => { const m = o.clone(); room.root.add(m); m.position.copy(V(x, y, z)); m.rotation.set(0, ry, 0); return rest(m); };
        F.hisWallet = twin(N.safe_wallet, -.70, 3.80, .322, .75); F.hisPin = twin(N.safe_pin, -.70, 3.60, .305, .4);
        for (const [, k] of THINGS) for (const n of k) rest(N[n]);
        // 動く物の足もとの影
        for (const [n, x, y] of [['safe_chair_1', .86, 3.20], ['safe_chair_2', .34, 2.92], ['safe_chair_3', -.18, 2.66]]) { const o = N[n]; blob(room, 0, 0, 0, .62, .62, { a: .5, parent: o }); F.chairs.push({ o, x, y, yaw: Math.atan2(x - .50, 5.30 - y) }); }
        blob(room, 0, 7.1, .80, .52, .52, { a: .5 });
        T = doors(app, room, { front: [{ n: 'door_next' }], back: [{ n: 'door_prev' }], note: 'safe_note', backtext: 'safe_backtext', isOpen: () => F.open, openSec: 1.2, shutW: 1.2, locked: () => app.ui.read(plain('cream_front')) });
        // 出るときは、紳士が先に扉へ向きなおってから。つぼの右にいれば、その場で待って後ろをついていく（顔に近づきすぎない）
        const stop = T.front.stop; T.front.stop = () => F.open && app.me.x > .1 && app.me.z < -5.4 ? { x: app.me.x, z: app.me.z } : stop();
        const push = room.push; room.push = async () => { if (F.open && !F.off && !app.busy && !app.passing) { F.off = true; app.grab(); const g = app.gent; g.ik.L = null; g.look = null; g.walkTo(.50, 7.72); await app.wait(.6); app.free(); } return push(); };
        F.tSafe = { nodes: [N.safe_door, N.safe_tray, ...THINGS.flatMap(([, k]) => k.map((n) => N[n]))], near: V(-.70, 3.72, .66), r: .52, off: () => F.shut || F.shutting, use: () => F.n < 4 ? place() : shutSafe() };
        F.tKey = { nodes: [N.safe_key], near: V(-.84, 3.40, .66), r: .12, off: () => !F.shut || app.flags.key, use: () => takeKey() };
        F.tBowl = { nodes: [N.cream_bowl, N.cream_fill], near: V(0, 7.1, .9), r: .42, off: () => !F.go || F.done, use: () => F.arr ? paint() : goCream() };
        room.targets.push(F.tKey, F.tSafe, F.tBowl, { nodes: [N.safe_note], stop: () => at(.75, 7.35, .75, 8.2, 1.52), face: true, off: () => F.open || !F.ready, use: () => app.ui.read(plain('cream_front')) }, T.front, T.back);
    },
    enter() { room.arrive(); app.gent.emote({ smile: 1 }); }, shut: () => room.shut(), start() { if (!app.prev && Math.abs(N.door_prev.rotation.y - N.door_prev.userData.y0) > .1) room.shut(); demoSafe(); },
    leave() { if (N.safe_key.parent === app.camera) N.safe_key.removeFromParent(); },
    demo: () => !!F.demo, canTurn: () => F.open, greet() { if (F.demo || F.walking || app.busy) return; const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.6); app.audio.voice('C', 'ささ'); glad(app); },
    /* 手のマークが指す所 */
    goal() {
        if (F.demo || !F.go && F.shut) return null; if (F.paint) return { label: 'do_cream', m: 'side', n: F.done ? 6 : Math.min(5, app.lens.cover / FULL * 6 | 0), of: 6 };
        if (F.open) return { label: 'door', at: V(.90, 8.18, 1.05), t: T.front }; if (F.done || F.moving) return null;
        if (!F.shut) return F.n < 4 ? { label: THINGS[F.n][0], at: V(...[[-.84, 3.75, .64], [-.66, 3.80, .64], [-.67, 4.02, .67], [-.91, 3.90, .69]][F.n]), t: F.tSafe } : { label: 'shut_safe', at: V(-.13, 3.40, .95), t: F.tSafe };
        return { label: F.arr ? 'cream' : 'walk', at: V(0, 7.02, 1.02), t: F.tBowl };
    },
    update(a, r, dt, t) {
        room.dark(); N.safe_lamp.rotation.z = Math.sin(t * .8) * .014; N.safe_lamp.rotation.x = Math.sin(t * .63 + 1) * .010; r.lamp.value = 1 + Math.sin(t * 2.1) * .012;
        // 紳士が持っている物は、手についていく
        if (F.carry) for (const [o, b] of F.carry) app.gent.world(b, o.position);
        // 塗る音は、指の速さについてくる
        F.v = app.damp(F.v, 0, 8, dt); if (F.paint || F.v > .5) app.audio.set('cream', Math.min(.42, F.v * .0011), 320 + F.v * .9);
        // 鍵: 取るまでは、ときどき小さくゆれて光る。取ったら画面の左下に
        const k = N.safe_key; if (F.keyK !== undefined) { const h = Math.tan(app.camera.fov * Math.PI / 360) * .42, w = h * app.camera.aspect, q = F.keyK; k.position.lerpVectors(F.keyP, tmp.set(-w + .045, -h + (wide() ? .070 : .050), -.42), q); k.scale.setScalar((1 + (.34 - 1) * q) * (F.keyOut = app.damp(F.keyOut ?? 1, app.passing ? 0 : 1, 6, dt))); k.quaternion.slerpQuaternions(F.keyQ, HOLD, q).premultiply(sway.setFromAxisAngle(tmp.set(0, 0, 1), Math.sin(t * 1.7) * .07 * q)); }
        else if (F.shut) { const u = t % 3.2; k.rotation.z = F.kz + Math.sin(u * 16) * .16 * Math.exp(-u * 2.6); }
        // 自分で歩いて奥へ入ったときも、つぼの場面へ
        if (F.go && !F.arr && !app.busy && !app.me.tw && app.me.z < -5.35) goCream();
    }
};
const tmp = new THREE.Vector3(), sway = new THREE.Quaternion(), HOLD = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .75).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.3));

/* ---------- 金庫 ---------- */
/* 扉の裏の文字を見て、紳士がピンと財布を金庫へ */
async function demoSafe() {
    const g = app.gent, later = (s) => app.wait(s), loc = (x, h, f) => () => g.root.localToWorld(new THREE.Vector3(x, h, f)); F.demo = 1;
    g.look = V(-.1, 0, 1.6); g.emote({ joy: 1 }); g.putHand('L', loc(.34, 1.28, .46), { down: -1 }); app.audio.voice('C', 'おや'); await later(.35); app.follow = null; g.faceTo(0, 0);
    await go({ ...at(0, 1.62, 0, 0, 1.52), yaw: Math.PI }, 1.15); app.ui.read(plain('black_back')); await later(1.35); g.putHand('L', null); g.look = eye; g.emote({ smile: 1 }); g.faceTo(.22, -1.7); g.putHand('R', loc(-.02, 1.13, .30), { palm: .06 });
    go(W(), 1.15); await later(1.0); app.audio.cloth(.8); g.wear({ tie: false }); const pin = F.hisPin, wal = F.hisWallet; F.carry = [[pin, 'fingR']]; pin.visible = true;
    g.putHand('R', loc(-.24, 1.16, .42)); g.putHand('L', loc(.27, .86, .16)); app.audio.clink(1.3); g.emote({ joy: 1 }); g.say(.4); await later(.5);
    F.carry.push([wal, 'fingL']); wal.visible = true; app.audio.cloth(.7); g.putHand('L', loc(.22, 1.08, .42)); await later(.45); g.look = V(-.7, 3.7, .5); await Promise.race([g.faceTo(-.55, -3.9), later(.9)]);
    const lean = (x) => ({ at: V(x, 3.52, .72), down: -.6 }); g.extra = (add) => { add('hips', .16); add('chest', .22); add('thighL', -.16); add('thighR', -.16); }; g.ik.R = lean(-.78); await later(.25); F.carry.shift(); put(app, pin, { from: g.world('fingR'), sec: .5, arc: .05 }).then(() => app.audio.clink(1.2)); await later(.4); g.ik.L = lean(-.70); await later(.1); F.carry = null; await put(app, wal, { from: g.world('fingL'), sec: .5, arc: .05 }); app.audio.cloth(.8); app.audio.coin();
    g.ik.R = g.ik.L = null; g.extra = null; F.demo = 0; invite(app, -1.08, 3.12, { side: 1, faceTo: { x: .22, z: -1.7 }, at: V(-.78, 3.9, .85) });
}
/* 自分の物を1つずつ置く */
async function place() {
    if (F.placing || app.busy || F.n > 3) return; F.placing = F.moving = true; app.grab(); cancelInvite(app); app.follow = null; const s = S(), d = Math.hypot(s.x - app.me.x, s.z - app.me.z), turn = Math.abs(Math.sin((s.yaw - app.me.yaw) / 2)); if (d > .1 || turn > .06 || Math.abs(s.pitch - app.me.pitch) > .12) await go(s, Math.max(.45, Math.min(1.5, d / 1.7)));
    if (!F.near) { F.near = true; const g = app.gent; g.look = V(-.75, 3.9, .7); g.emote({ joy: 1 }); if (!wide()) g.walkTo(-1.24, 2.70).then(() => { if (!F.shutting) g.faceTo(-.75, -3.9); }); }
    const i = F.n, ks = THINGS[i][1], A = app.audio; if (i === 3) { app.anim(1.1, (k) => { app.post.u.uBlur.value = Math.max(app.post.u.uBlur.value, .25 * k); }); A.cloth(.4); }
    await Promise.all(ks.map(async (n, j) => { await app.wait(j * .16); await put(app, N[n], { from: 'hand', hand: i === 3 ? [0, -.07, -.32] : [.12 + j * .05, -.27, -.5], sec: .62, arc: .10 }); if (i === 2) { A.cloth(1); A.coin(); } else A.clink([1.15, 1.3 + j * .12, 0, .85][i]); }));
    praise(app); navigator.vibrate && navigator.vibrate(12); F.n++; F.placing = F.moving = false; app.free(); if (F.n === 4) glad(app);
}
/* 扉がしまり、鍵がひとりでに回る */
async function shutSafe() {
    if (F.shutting || app.busy) return; F.shutting = F.moving = true; app.grab(); cancelInvite(app); const g = app.gent, d = N.safe_door; app.follow = null; app.audio.safeShut(); go(W(), 1.25);
    await new Promise((r) => app.anim(.85, (k, t) => { d.rotation.y = OPEN + (SHUT - OPEN) * t * t; }, r)); app.shake = .5; g.jump(.03); if (!wide()) g.walkTo(-1.08, 3.12, 0); g.look = V(-.7, 3.6, .8); g.emote({ smile: .6, shock: .35 }); await app.wait(.5);
    const k = N.safe_key; app.audio.lockUp(); await new Promise((r) => app.anim(.34, (q) => { k.rotation.z = Math.PI * .5 * q; }, r)); F.kz = k.rotation.z; app.shake = .2; F.shut = true; F.moving = false; app.free(); F.tKey.near = k.getWorldPosition(new THREE.Vector3());
    app.anim(5, (q) => { app.post.u.uBlur.value = .25 - .19 * q; });    // 目がなれてくる
    F.walking = true; g.look = eye; Promise.race([g.faceTo(app.me.x, app.me.z), app.wait(.8)]); app.ui.line('safe.locked'); g.say(1.7); await app.wait(2.3); g.emote({ joy: 1 }); app.ui.line('safe.locked2');
    // 奥の部屋のつぼに気づいて、先に行く
    F.gin = lead(); await app.wait(.9); F.go = true;
}
async function lead() {
    const g = app.gent; g.look = V(0, 7.1, 1.1); g.speed = 1.75; app.follow = him(app, 1.15); await g.walkTo(-.12, 3.20); await g.walkTo(.40, 4.9); app.follow = null; await g.walkTo(.56, 6.7); await g.walkTo(.42, 7.42); await g.walkTo(0, 7.60); g.speed = .95; F.walking = false; g.look = V(.75, 8.2, 1.54); g.faceTo(.62, -8.3); g.emote({ smile: 1 });
}
/* 金庫の鍵。さわった人だけが取れる */
async function takeKey() {
    if (app.flags.key || app.busy || !F.shut) return; app.grab(); const k = N.safe_key, p = k.getWorldPosition(new THREE.Vector3()), far = Math.hypot(p.x - app.me.x, p.z - app.me.z) > 1.3; if (far) await go(at(.04, 2.05, p.x + .08, -p.z, .80), .8);
    app.audio.clink(.8); app.audio.metal(.25); app.flags.key = true; F.tKey.nodes = []; app.camera.updateMatrixWorld(true); app.camera.attach(k); k.renderOrder = 30; F.keyP = k.position.clone(); F.keyQ = k.quaternion.clone(); k.traverse((o) => { o.raycast = () => { }; }); F.keyK = 0; app.free(); app.anim(.7, (q) => { F.keyK = q; }, () => app.audio.clink(1.1));
}

/* ---------- クリーム ---------- */
/* つぼの前まで歩く。紳士が貼り紙を読み、つぼに手を入れて顔に塗る */
async function goCream() {
    if (F.arr || app.busy || !F.go) return; F.arr = true; F.demo = 2; app.grab(); const g = app.gent, later = (s) => app.wait(s), b = B(), far = app.me.z > -4.7; app.follow = null;
    const pts = [...(far ? [[.12, -4.75]] : []), [b.x, b.z]], sec = Math.max(1.1, Math.min(2.5, Math.hypot(app.me.x - b.x, app.me.z - b.z) / 1.65)), ride = app.me.ride(pts, b, sec); app.me.tw.pace = () => app.ff || 1; ride.then(() => app.free()); await Promise.race([F.gin, later(4)]);
    app.ui.line('safe.cream_read'); g.say(1.5); g.set({ armR: [-.5, 0, -.1], foreR: [-1.3, -.5, 0] }); await later(1.0); g.look = eye; Promise.race([g.faceTo(b.x, b.z), later(1)]); await ride; await later(.75); g.set({}); app.ui.line('safe.cream_read2'); await later(1.35); g.emote({ joy: 1 });
    // 両手をつぼに入れて、顔に
    const dip = (s) => ({ at: () => V(s * .10, 7.20, 1.09), down: -.4 }); g.look = V(0, 7.1, 1.0); g.ik.R = dip(-1); g.ik.L = dip(1); g.extra = (add) => { add('chest', .20); add('head', .10); }; await later(.55); app.audio.squish(1); await later(.2); g.extra = null; g.look = eye; g.ik.L = g.ik.R = null;
    g.cream(1, 2.1); g.wipe(2.2, { hand: 'LR', rate: 8 }); for (let i = 0; i < 4; i++) { await later(.5); app.audio.squish(.6); }
    // こっそり一口なめる
    await later(.2); g.emote({ smile: 1, talk: .5 }); g.ik.R = { at: () => g.bone.head.localToWorld(new THREE.Vector3(-.03, .045, .17)), palm: .09, down: -.8 }; await later(.5); app.audio.lick(); g.emote({ joy: 1 }); await later(.25); F.ready = true; F.demo = 0; dozo();
}
/* つぼのうしろから「どうぞ」 */
async function dozo() { const g = app.gent, on = () => F.ready && !F.paint && !F.done; await app.wait(.25); if (!on()) return; g.ik.R = { at: () => g.root.localToWorld(new THREE.Vector3(-.40, 1.16, .34)), down: -1 }; app.audio.voice('C', 'ささ'); g.say(.5); await app.wait(2.2); if (!on()) return; g.ik.R = null; g.emote({ smile: 1 }); }
/* 画面いっぱいに塗る。画面 = 自分の顔 */
function paint() {
    if (F.paint || F.done || !F.ready || app.handle || app.busy) return; F.paint = true; const g = app.gent, lens = app.lens, rad = () => wide() ? .098 : .082; g.ik.R = g.ik.L = null; g.look = eye; app.follow = null; go(P(), .9); app.audio.squish(1.1);
    let run = 0, stage = Math.floor(lens.cover / FULL * 6), fresh = 0, start = 0, side = 1, busy = 0;
    const seen = () => { const c = lens.cover, s = Math.min(6, Math.floor(c / FULL * 6)); if (s > stage) { stage = s; praise(app); navigator.vibrate && navigator.vibrate(12); if (s === 2 || s === 4) { glad(app); app.wait(.05).then(() => { if (!F.done) g.wipe(1.3, { hand: s === 2 ? 'L' : 'R' }); }); } if (s === 3) go(Q(), 2.2); } if (c >= FULL && !F.done) finish(); };
    /* ひとはけ: (fx,fy) を通って、横いっぱいにのびる */
    const smear = (fx, fy, sec = .42) => {
        if (F.done && sec > .2 || busy > 2) return; if (fx === undefined) { const q = lens.gap(); if (!q) return; fx = q[0]; fy = q[1]; } busy++; side = -side; const s = side, a = Math.max(0, Math.min(.42, fx - .42)), e = Math.min(1, a + .88), slope = (Math.random() - .5) * .05; let px, py; app.audio.squish(.9);
        app.anim(sec, (k) => { const u = s > 0 ? a + (e - a) * k : e - (e - a) * k, x = u * app.w, y = (fy + Math.sin(k * Math.PI) * .022 * s + (u - .5) * slope) * app.h; if (px !== undefined) lens.stroke(px, py, x, y, 'cream', { rad: wide() ? .155 : .125 }); px = x; py = y; F.v = 300; }, () => { busy--; if (F.paint) seen(); });
    }; F.smear = smear;
    app.hold({
        down(x, y) { const c = lens.cover; lens.stroke(x, y, x + .5, y, 'cream', { rad: rad() }); fresh = lens.cover - c; start = c; run = 0; app.audio.squish(.6); seen(); },
        move(dx, dy, x, y) { if (F.done) return; const d = Math.hypot(dx, dy); lens.stroke(x - dx, y - dy, x, y, 'cream', { rad: rad() }); F.v = Math.min(420, d * 24 + F.v * .5); run += d; if (run > 170) { run = 0; app.audio.squish(.5); } seen(); },
        // つつくだけでも大きくのびる。同じ所ばかりなら、まだの所へのびる
        up(tap, x, y) { if (F.done) return; if (tap && fresh > .03) smear(x / app.w, y / app.h); else if (tap || lens.cover - start < .03) smear(); }, stroke: () => smear(),
        exit() { F.paint = false; if (!F.done) go(B(), .8); }
    });
    // はじめのひとはけは、ひとりでに
    if (lens.cover < .02) app.wait(.45).then(() => { if (F.paint && lens.cover < .10) smear(.5, .36, .6); });
}
/* 見ていないあいだに、椅子を背中向きで1列にならべておく */
function chairsBack() { for (const { o, x, y, yaw } of F.chairs) { const b = app.me.boxes.find((q) => Math.hypot(q[0] - o.position.x, q[1] - o.position.z) < .08); if (b) { b[0] = x; b[1] = -y; } o.position.copy(V(x, y, 0)); o.rotation.y = yaw + Math.PI; o.updateMatrixWorld(true); } }
/* ぎい、ぎい、ぎい。右から順にひとりでに向きなおり、3つそろって、がたっと寄ってくる */
async function chairsTurn() {
    await Promise.all([2, 1, 0].map(async (i, n) => { const { o, yaw } = F.chairs[i]; await app.wait(n * .34); app.audio.creak(.5); await new Promise((r) => app.anim(.55, (k, t) => { o.rotation.y = yaw + Math.PI * (1 - k); o.rotation.z = Math.sin(t * Math.PI * 3) * .05 * (1 - t); }, r)); app.audio.wood(1); app.shake = .10; }));
    await app.wait(.35); app.audio.wood(1.6); app.audio.wood(1.2); app.shake = .4; const from = F.chairs.map(({ o }) => o.position.clone());
    await new Promise((r) => app.anim(.16, (k) => F.chairs.forEach(({ o, yaw }, i) => { o.position.set(from[i].x - Math.sin(yaw) * .26 * k, Math.sin(k * Math.PI) * .03, from[i].z - Math.cos(yaw) * .26 * k); }), r));
}
/* 塗り終わり: すっかり白くなり、真ん中がうすれて、にこにこの紳士が見える */
async function finish() {
    F.done = true; app.grab(); const g = app.gent, lens = app.lens, next = app.reveal(); calm(); chairsBack(); go(Q(), 1.2); g.look = eye; g.extra = null; for (let i = 0; i < 8 && lens.gap(); i++) { const n = lens.gap(); F.smear(n[0], n[1], .18); await app.wait(.11); }
    if (app.handle) app.release(); F.paint = false; g.emote({ joy: 1 }); g.faceTo(app.me.x, app.me.z); g.ik.R = { at: () => g.root.localToWorld(new THREE.Vector3(-.26, 1.18, .36)) }; g.ik.L = { at: () => g.root.localToWorld(new THREE.Vector3(.26, 1.18, .36)) }; await Promise.all([next, app.wait(.45)]);
    lens.thin = 1.9; glad(app, 1.7); app.wait(3).then(() => { lens.thin = 0; }); app.audio.musicVol(.30, 1); await app.wait(1.4);
    // うしろで音。ふりかえると、背を向けた椅子が3つ、1つずつこちらを向く
    calm(); g.extra = null; g.ik.L = g.ik.R = null; app.audio.wood(.7); g.look = V(1.0, 3.2, 1.0); g.emote({ smile: .7, shock: .3 }); await app.wait(.35); app.audio.musicVol(.06, .4); await go(L(), 1.1); await app.wait(.2); await chairsTurn(); app.purr = Math.min(.6, (app.purr || 0) + .12); await app.wait(.7);
    // 紳士は気にしていない。扉がかちゃりと開く
    app.audio.latch(); app.audio.creak(.5); swing(app, N.door_next, .16, .5); g.look = eye; g.emote({ joy: 1 }); g.faceTo(X().x, X().z); g.ik.L = { at: () => g.root.localToWorld(new THREE.Vector3(.54, 1.12, .22)), down: -1 }; app.audio.musicVol(.36, 1.2); await go(X(), 1.1); g.say(.5); app.audio.voice('C', 'ささ'); F.open = true; app.free();
    await app.wait(2.4); if (app.passing) return; g.ik.L = null; g.emote({ smile: 1 });
}

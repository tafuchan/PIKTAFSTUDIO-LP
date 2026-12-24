/* 結末の野原: 店が消えたあと。紙くずの顔 / 引けばよかった / 山猫軒、閉店。どれも紳士の芝居で終わり、結果の紙が上がってくる */
import * as THREE from 'three';
import { V, blob, smoke, swing } from './stage.js';
import { wind } from './materials.js';
let F = {}, N, T, app, room;
const SHOP = /^field_(house|porch|door_|text_|lantern_|globe|sign|winlight|shrubs)/, HIS = ['end_coat', 'end_hat', 'end_shoe_L', 'end_shoe_R', 'end_wallet'];
/* 何で終わるか。じかに開いたとき（前の部屋が無いとき）は、紙くず */
const how = () => (app && ['hikeba', 'heiten'].includes(app.flags.how) ? app.flags.how : 'kamikuzu'), wide = () => app.w / app.h > 1.1;
const KEY = { x: 0, y: 11, h: 2.7, c: '#ffd2b0', i: 2.4 };

export default {
    dir: 'field', next: null, floor: 'soil', key: KEY, probes: [[.4, 11.2], [.5, 13], [.2, 2], [-.3, 4.2]],
    /* 出てくる所は終わり方で変わる。引けば = 扉を出て少し走った先 */
    get entry() { return how() === 'hikeba' ? { pos: [-.40, 3.35], yaw: 0, pitch: 1 } : { pos: [.25, 11.1], yaw: 4, pitch: -2 }; }, get mark() { return how() === 'hikeba' ? { x: -.32, y: 5.6, yaw: 180 } : { x: .70, y: 12.95, yaw: 200 }; },
    async setup(a, r) {
        app = a; room = r; N = room.node; F = {}; for (const [k, o] of Object.entries(N)) if (SHOP.test(k)) o.visible = false; (room.grassEnd || []).forEach((o) => { o.visible = true; }); room.lamp.value = 0; F.coat = N.end_coat.rotation.clone();
        // 草の上の物の、足もとの影
        F.sh = [[.02, 14.15, .42, .36], [1.42, 14.42, .20, .34], [1.02, 14.05, .20, .34], [.52, 13.82, .20, .16]].map(([x, y, w, d]) => blob(room, x, y, .012, w, d, { a: .5 })); dress();
        // 手のマークの指す所。扉は前の部屋の物なので、見えない玉をさわる所にする
        const m = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8), new THREE.MeshBasicMaterial()), cast = m.raycast; m.visible = false; m.raycast = function (...q) { if (F.ask) cast.apply(this, q); }; room.root.add(m); T = { ball: m, nodes: [m], off: () => !F.ask, use: () => F.ask && F.ask.go() }; room.targets.push(T);
    },
    peek(a) {
        dress(); // 扉だけが残るときは、けむりが見えるように少し下がる
        if (a && how() === 'heiten' && app.room && app.room !== room) { const s = { x: .30, z: -2.2, eye: 1.52 }; app.me.glide({ ...s, ...app.me.lookAt.call(s, V(-.08, 5.2, 1.2)) }, 2.6); }
        if (!F.pr) { F.pr = true; for (const p of room.pr) p.sh.forEach((v) => v.multiplyScalar(1 / .55)); } },        // ランプ 0 のぶん、紳士にあたる光をもどす
    enter() {
        this.peek(); const g = app.gent, u = app.post.u, s = u.uSour.value, b = u.uBlur.value, li = u.uLift.value, sa = u.uSat.value, ro = app.me.roll, le = app.me.lean; F.in = true; F.how = app.prev && app.prev.node[{ hikeba: 'door_prev', heiten: 'salt_door' }[how()]] ? how() : 'kamikuzu'; app.flags.how = F.how; dress(); F.cr = g.ex.crumple || 0; app.purr = 0; app.follow = null; app.shake = 0;
        app.anim(1.8, (k) => { u.uSour.value = s * (1 - k); u.uBlur.value = b * (1 - k); u.uLift.value = li + (1 - li) * k; u.uSat.value = sa + (1.04 - sa) * k; app.me.roll = ro * (1 - k); app.me.lean = le * (1 - k); });
        if (F.how === 'heiten') { const S = app.prev, n = S.node, a0 = S.lamp.value; for (const [k, o] of Object.entries(n)) if (/^salt_(eye|lid)/.test(k)) o.visible = false; n.salt_door.visible = true; app.anim(1.5, (k) => { S.lamp.value = a0 + (1 - a0) * k; }); blob(room, .35, 14.12, .01, 2.0, .8, { a: .6 }); }
        clear(); g.set({}); g.look = g.extra = g.grip = g.after = null; g.ik.L = g.ik.R = null; g.speed = .95; g.salt(0, 1.5); g.wet(.35, 3); g.cream(F.how === 'kamikuzu' ? .45 : .6, 3);
        if (F.how === 'kamikuzu') { g.emote({ crumple: 1, fear: .4, tear: .6 }); g.tremble(1); } else if (F.how === 'heiten') { g.emote({ shock: 1, crumple: F.cr }); g.tremble(.7); } else { g.emote({ fear: 1 }); g.shiver = 0; }
    },
    /* 引けば: 出てきた扉をいつまでも残す（片づけない） */
    shut: () => F.how === 'hikeba' ? new Promise(() => { }) : null,
    start() { if (F.on || !F.in) return; F.on = true; F.t = 0; ({ kamikuzu, hikeba, heiten })[F.how](); },
    demo: () => !!F.on && !F.end && !F.ask, canTurn: () => false, goal: () => F.ask ? { label: F.ask.label, at: spot(), t: T } : null, greet() { F.ask && F.ask.him && F.ask.go(); },
    update(a, r, dt, t) {
        const g = app.gent, c = N.end_coat, w = wind.gust.value; if (F.on) stay(); if (F.ask) T.ball.position.copy(spot()); KEY.x = g.x - 1.0; KEY.y = -g.z - 1.5; if (g.key !== KEY) g.key = KEY;
        c.rotation.set(F.coat.x + Math.sin(t * 1.3) * .03 + w * .35 + w * .12 * Math.sin(t * 9), F.coat.y + Math.sin(t * .7) * .05, F.coat.z + Math.sin(t * 1.0) * .02 + w * .2);
        if (app.passing && F.how === 'hikeba' && g.path) { g.running = true; g.runV = 2.1; }        // 外へ走って出る
        // 店の跡から、細いけむりが立ちつづける
        if (F.in && F.how !== 'hikeba') { F.sm = (F.sm || 0) - dt; if (F.sm < 0) { F.sm = 1.5; const p = [[-.6, 19], [2.4, 18.9], [4.2, 19.9]][F.si = ((F.si || 0) + 1) % 3]; smoke(app, room, V(p[0], p[1], .3), { n: 4, r: .14, up: 2.0, size: .5, sec: 6, a: .26 }); } }
    },
    leave() { if (!F.in) return; const g = app.gent; F = {}; g.act = null; g.sit = g.bk = 0; g.set({}); g.look = g.extra = g.grip = null; g.ik.L = g.ik.R = null; g.path = null; g.speed = .95; g.tremble(0); g.emote({ smile: 1 }); wind.gust.value = 0; }
};
/* 手のマークを1つ出して、さわるまで待つ（さわらなくても、しばらくすれば進む） */
const spot = () => typeof F.ask.at === 'function' ? F.ask.at() : F.ask.at;
const ask = (label, at, { him = false, sec = 12 } = {}) => new Promise((r) => { const q = { label, at, him, go: () => { if (F.ask !== q) return; F.ask = null; r(); } }; F.ask = q; wait(sec).then(q.go); });
/* ここでは見回せるが、歩かない。よそを向いたり離れたりしたら、しばらくして元の見どころへもどる */
function stay() {
    const m = app.me, s = F.shot; m.path = []; m.hold = 0; if (!s || m.tw || app.idle < .9) return; const q = s.to();
    if (Math.hypot(q.x - m.x, q.z - m.z) > .08 || Math.cos(q.yaw - m.yaw) < .3) m.glide(q, .9);
}
/* 終わり方に合わせて、置いておく物を決める */
function dress() { const k = how() === 'kamikuzu'; N.end_tree.visible = k; N.end_ruins.visible = true; HIS.forEach((n) => { N[n].visible = k; }); F.sh.forEach((o) => { o.visible = k; }); }
/* 画面の涙とクリームが、ぬぐったようにうすれて消える */
function clear() { const L = app.lens; if (!L.on) return; L.rise = 0; L.thin = 0; app.anim(1.9, (k, t) => { if (!L.on) return; L.stroke(app.w * .5, app.h * .4, app.w * .5, app.h * .6, 'wipe', { rad: 4, amt: .02 + .10 * t }); }, () => L.off()); }

/* ---------- カメラ: 相手 T を画面の (nx, ny)（-1..1、右・上が +）に置く ---------- */
const turnTo = (s, T, nx, ny) => { const h = Math.tan(app.camera.fov * Math.PI / 360), q = app.me.lookAt.call(s, T); return { yaw: q.yaw + Math.atan(nx * h * app.w / app.h), pitch: q.pitch - Math.atan(ny * h) }; };
function shot(x, y, T, nx, ny, sec, eye = 1.52) {
    const s = { x, z: -y, eye }, f = typeof T === 'function' ? T : () => T; F.shot = { to: () => ({ ...s, ...turnTo(s, f(), nx, ny) }) }; app.me.glide(F.shot.to(), sec);
    app.follow = () => { const m = app.me, q = turnTo(m, f(), nx, ny); return new THREE.Vector3(m.x - Math.sin(q.yaw) * 4, m.eye + Math.tan(q.pitch) * 4, m.z - Math.cos(q.yaw) * 4); };
}
/* 結果の紙は下のまん中から出る。縦は上のほう、横は紙のわきに紳士を置く。side: 1 = 右 */
const besideX = (side) => wide() ? side * (1 + 430 / app.w) / 2 : 0;
/* 顔の高さ: 紙の上に残る所のまん中。小さい画面では紙が高くなるので、少し下がって見る */
const small = () => !wide() && app.h < 700, upY = (w) => wide() ? w : Math.min(.70, 1 - 1.04 * Math.max(120, app.h - (small() ? 386 : 360)) / app.h);
const him = (h) => () => new THREE.Vector3(app.gent.x, h, app.gent.z), eye = () => app.camera.position, wait = (s) => app.wait(s), face = (x, z, s = 1.3) => Promise.race([app.gent.faceTo(x, z), wait(s)]), go = (x, y, s = 4) => Promise.race([app.gent.walkTo(x, y), wait(s)]), local = (x, y, z) => () => app.gent.root.localToWorld(new THREE.Vector3(x, y, z));
const gust = (k, sec) => { app.audio.gust(); app.anim(sec, (_, t) => { wind.gust.value = (t < .2 ? t / .2 : ((1 - t) / .8) ** 1.3) * k; }, () => { wind.gust.value = 0; }); };
/* おなかが、ぐうと鳴る */
const tummy = () => { [0, .22, .5].forEach((w, i) => app.audio.hit([[92 - i * 9, 1, .30], [141 - i * 12, .5, .22]], { vol: .34, when: w, bend: 1.5 - i * .3, click: .25, cf: 260, wet: .1 })); };
/* 遠くで呼ぶ声（ことばは字幕） */
const call = () => { [[0, 294, .22], [.24, 330, .2], [.46, 392, .7], [1.3, 294, .22], [1.54, 330, .2], [1.76, 370, .8]].forEach(([w, f, s]) => app.audio.hit([[f, .7, s], [f * 2, .4, s * .8], [f * 3, .16, s * .5]], { vol: .07, when: w, pan: -.5, click: 0, wet: 1.5, bend: .94 })); };
/* 両手をおなかに / 頭をかく / 肩を抱く */
const belly = () => { const g = app.gent; g.ik.L = { at: local(.07, 1.02, .30), palm: .07 }; g.ik.R = { at: local(-.07, .97, .31), palm: .07 }; };
const scratch = () => { const g = app.gent; g.ik.L = { at: () => g.bone.head.localToWorld(new THREE.Vector3(.155, .15 + Math.sin(app.t * 15) * .014, -.03 + Math.cos(app.t * 15) * .02)), out: 1, down: -.25, back: -.1 }; };
const hug = () => { const g = app.gent; g.ik.L = { at: local(-.17, 1.24, .19), palm: .07, out: .9 }; g.ik.R = { at: local(.17, 1.17, .22), palm: .07, out: .9 }; }, drop = () => { app.gent.ik.L = app.gent.ik.R = null; };
function done(box) { F.end = true; app.audio.waltz(box); app.finish(F.how); }

/* ---------- 紙くずの顔 ---------- */
async function kamikuzu() {
    const g = app.gent; shot(.20, 10.95, V(.18, 14.2, 1.15), 0, .12, 1.9); g.look = V(-.5, 14.5, 1.7); go(.78, 12.95).then(() => hug()); await wait(.4); await ask('see', V(-.50, 14.5, 1.62)); gust(.45, 2.4); await wait(.8); await face(-.3, -14.6, .6); g.look = V(.3, 14.1, 0); await wait(.6);
    // 遠くから呼ぶ声
    call(); app.ui.line('end.hunter'); await wait(.35); g.jump(.05); g.look = V(-1.0, 6, 1.5); drop(); g.emote({ crumple: 1, shock: .8 }); shot(.10, 11.05, him(1.05), wide() ? .30 : .06, .10, 1.3); await face(-.7, -8, 1.1); await wait(.5);
    // ほっとして、腰をぬかす
    g.tremble(.25, 2); g.emote({ crumple: 1, cry: .6 }); await g.fall(3.0);
    // 顔をのばしてみるが、もどらない
    shot(wide() ? .30 : .52, wide() ? 11.62 : small() ? 11.45 : 11.98, him(1.47), besideX(1), upY(.18), 1.6, 1.46); g.look = eye; g.emote({ crumple: 1, tear: .5 }); await face(app.me.x, app.me.z, .7); await ask('wipe', () => g.world('head').add(new THREE.Vector3(0, .06, .1)), { him: true }); app.audio.squish(.4); app.ui.line('end.kamikuzu'); await smooth(); await wait(1.3); done({ vol: .16, detune: -30, stems: ['box'] }); await wait(3.5);
    for (; ;) { g.look = eye; await smooth(); await wait(1.5); g.look = V(-1.5, 6, 1.6); await wait(3); }
}
async function smooth() { const g = app.gent; g.wipe(2.3, { hand: 'LR', rate: 6 }); await wait(.5); app.audio.paper(); g.emote({ crumple: .78, tear: .4 }); await wait(1.2); app.audio.paper(); g.emote({ crumple: 1, tear: .5 }); await wait(.7); }

/* ---------- 引けばよかった ---------- */
/* プレイヤーが前を見ているうちに、うしろの部屋を消して、扉と枠だけを野原に立てる。文字と「引」の札のある面を、こちらへ向ける */
const DZ = .20;
function alone(S) {
    const n = S.node; S.portalOn.value = 0; if (S.flipped) { S.root.rotation.y -= Math.PI; S.flipped = false; for (const m of Object.values(S.mats)) if (m.envMapRotation) m.envMapRotation.y -= Math.PI; } S.root.position.set(0, 0, DZ); S.root.updateMatrixWorld(true);
    for (const o of Object.values(n)) if (/^(backdrop|salt_curtain|salt_eye|salt_lid|salt_door)/.test(o.name)) o.visible = false; n.salt_static && n.salt_static.traverse((o) => { if (o.isMesh && /^(floor|pic_5|brass|wall)$/.test(o.material.name)) o.visible = false; });
    S.meltKeep.value.set(-.70, .70, DZ - 1.05, DZ + .14); S.meltBox.value.set(-9, 9, -9, 9); S.melt.value.set(1, -20); n.door_prev.visible = true; S.sun.value = S.lamp.value = 1; blob(room, 0, -.14, .01, 1.7, .7, { a: .6 });
}
async function hikeba() {
    const g = app.gent, d = app.prev.node.door_prev, dv = V(0, -.2, 1.15); g.look = V(0, -.1, 1.3); alone(app.prev); if (d.userData.y0 === undefined) d.userData.y0 = 0; d.rotation.y = d.userData.y0 + 1.45;
    await wait(.4); await ask('see', V(0, -.1, 1.15)); shot(-.62, 4.5, V(.14, -.2, 1.2), 0, .06, 1.5); g.running = false; g.speed = 1.2; g.look = dv; Promise.race([g.runTo(.62, 4.2, null, 2.4).then(() => g.runTo(.42, 2.05, null, 2.4)), wait(2.6)]).then(() => g.faceTo(0, .2)); await wait(1.85);
    // ひとりでに、ばたん
    app.audio.creak(.5); await swing(app, d, 0, .42); app.audio.shut(1.4); app.shake = .5; smoke(app, room, V(0, .1, .12), { n: 12, r: .5, up: .3, size: .35, sec: 1.8 }); g.emote({ shock: 1 }); g.jump(.07); await wait(.35); g.speed = .95; const f = g.fall(3.1); await wait(1.0);
    // 「引」と書いてある。引けば、よかった
    const tag = new THREE.Vector3(.3, 1.2, .1); d.traverse((o) => { if (o.isMesh && o.material.name === 'plate_pull') new THREE.Box3().setFromObject(o).getCenter(tag); }); await f; await ask('see', tag); shot(tag.x + .12, .62, tag, 0, .06, 1.1, 1.36); await wait(1.45); g.emote({ worry: 1 }); g.look = tag; shot(-.62, 4.35, V(.14, -.2, 1.2), 0, .06, 1.2); await wait(.5); const k = { v: 0 }; g.ik.R = { at: () => g.root.localToWorld(new THREE.Vector3(-.16, 1.26, .56 - .34 * k.v)), out: 1 }; g.ik.L = null; await wait(.45); for (let i = 0; i < 2; i++) { app.anim(.34, (q) => { k.v = q; }); app.audio.cloth(.7); await wait(.42); if (!i) { app.anim(.22, (q) => { k.v = 1 - q; }); await wait(.26); } } g.ik.R = null;
    shot(...(wide() ? [-.35, 3.9] : small() ? [-.18, 3.95] : [-.12, 3.55]), him(small() ? 1.45 : 1.36), besideX(-1), upY(.22), 1.5, 1.48); g.look = eye; await face(app.me.x, app.me.z, .8); await g.wipe(.8); await shy();
}
/* ほっと笑って、おなかが鳴って、照れる → 結果 */
async function shy() {
    const g = app.gent; g.look = eye; g.emote({ joy: 1 }); g.say(.6); app.audio.voice('C', 'ささ'); await wait(.7); tummy(); g.emote({ shock: .7 }); belly(); g.look = local(0, .9, .5); await wait(.9); g.look = eye; g.emote({ smile: 1, worry: .25 }); scratch(); await wait(.75); done({ vol: .24, stems: ['box'] }); await wait(1.6); drop(); g.emote({ smile: 1 });
    for (; ;) { g.look = V(g.x + 2, -g.z - 3, 1.9); await wait(3.2); g.look = eye; await wait(2.4); tummy(); g.emote({ smile: 1, worry: .25 }); belly(); await wait(2.2); drop(); g.emote({ smile: 1 }); }
}

/* ---------- 山猫軒、閉店 ---------- */
const shake = (d, k, sec = .7) => { app.audio.rattle(); app.shake = .3 * k; return new Promise((r) => app.anim(sec, (_, t) => { d.rotation.y = d.userData.y0 + Math.sin(t * 52) * .016 * k * (1 - t); }, () => { d.rotation.y = d.userData.y0; r(); })); };
async function heiten() {
    const g = app.gent, d = app.prev.node.salt_door, dv = V(.35, 14.2, 1.2); if (d.userData.y0 === undefined) d.userData.y0 = 0;
    shot(.62, 9.75, V(.42, 14.2, 1.2), 0, .06, 2.0); g.look = dv; Promise.race([g.runTo(1.12, 12.0, null, 1.9), wait(2)]).then(() => g.faceTo(.35, -14.2)); shake(d, .5); await wait(.6); const seen = ask('see', V(.05, 14.1, 1.15)); (async () => { while (F.ask) { await wait(1.5); if (F.ask) shake(d, .5); } })(); await seen;
    // 扉だけが、がたがた。だんだん静かになる
    g.emote({ shock: 1, crumple: F.cr * .6 }); shake(d, 1.3); g.jump(.07); await wait(.25); g.tremble(0); const f = g.fall(3.0); await wait(.75); shake(d, .9); app.audio.yowl(.12); await wait(1.0); shake(d, .45, .5); await f; g.emote({ worry: 1, crumple: F.cr * .25 }); shake(d, .15, .4); await ask('see', V(.10, 14.15, 1.2));
    // そっと近づいて、うらをのぞく。なんにも無い
    g.speed = 1.15; await go(1.36, 13.75, 2.4); g.look = V(.4, 15.6, 1.0); g.set({ chest: [.14, .1, -.30], spine: [.08, 0, -.16] }); await face(.55, -15.4, .7); await wait(.6); g.set({}); g.look = eye; g.emote({ joy: 1, crumple: 0 }); await face(app.me.x, app.me.z, .7);
    const to = go(1.05, 12.3, 1.6); shot(...(wide() ? [.72, 10.72] : small() ? [.80, 10.35] : [.86, 10.75]), him(small() ? 1.45 : 1.36), besideX(1), upY(.22), 1.7, 1.48); await to; g.speed = .95; await face(app.me.x, app.me.z, .7); await shy();
}

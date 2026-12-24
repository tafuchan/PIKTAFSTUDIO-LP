/* 銃の部屋: 銃と弾を台に置く・帽子と外套と靴をとる。紳士はここでシャツ姿のはだしになる */
import * as THREE from 'three';
import { V, doors, stand, rest, put, blob, swing, glad, praise, invite, cancelInvite, him, strokes } from './stage.js';
let F, N, S, app, room, brim;
const EYE = 1.57, need = 6, tall = () => app.w / app.h < .8, eye = () => app.camera.position, w = (s) => app.wait(s), on = () => app.room === room && !app.passing;
const at = (x, y, h) => () => V(x, y, h), body = (x, y, z) => () => app.gent.root.localToWorld(new THREE.Vector3(x, y, z)), head = (x, y, z) => () => app.gent.bone.head.localToWorld(new THREE.Vector3(x, y, z));
const R = (a, b, sec, fn) => new Promise((r) => app.anim(sec, (k) => fn(a + (b - a) * k), r));
/* 立つ所（縦画面は横がせまいので、少し下がる） */
const eh = () => EYE - (F.boots ? .03 : 0), cam = (x, y, tx, ty, th) => stand(x, y, V(tx, ty, th), eh());
const VIEW = {
    text: () => cam(0, 2.25, 0, 0, 1.45), demo: () => tall() ? cam(-.62, 2.0, .42, 3.95, 1.02) : cam(-.55, 2.35, .45, 3.95, 1.0),
    gun: () => tall() ? cam(-.66, 2.72, .84, 4.16, .92) : cam(-.30, 3.75, .9, 4.12, .92), rounds: () => cam(.05, 4.72, .86, 4.97, .70),
    note: () => tall() ? cam(.05, 2.75, -.60, 5.4, 1.22) : cam(.05, 2.9, -.45, 5.4, 1.25), hooks: () => tall() ? cam(-.75, 3.55, .80, 4.95, 1.22) : cam(-.55, 3.45, .75, 4.95, 1.25),
    whole: () => tall() ? cam(-.62, .95, .40, 3.0, .86) : cam(-.62, 1.15, .45, 2.95, .92), wear: () => tall() ? cam(-.62, 3.15, 1.2, 3.62, 1.42) : cam(-.74, 3.0, 1.2, 3.76, 1.36),
    boots: () => cam(-.12, 2.45, .86, 2.86, .12), out: () => tall() ? cam(-.25, 2.0, -.05, 5.2, 1.12) : cam(-.15, 2.4, -.05, 5.2, 1.15)
};
const go = (k, sec) => app.me.glide(VIEW[k](), sec);

/* 帽子のつばには、となりの外套の影が焼きついている。帽子だけの間も黒くならないよう、影の所は、すぐ外の明るさを使う（s: 外套のある向き） */
function mend(o, s, y0, y1) {
    o.traverse((m) => {
        if (!m.isMesh || !/felt/.test(m.material.name) || !m.geometry.attributes.uv1) return; if (m.geometry.index) { const g = m.geometry; m.geometry = g.toNonIndexed(); g.dispose(); } const { position: P, normal: M, uv1: U } = m.geometry.attributes, good = [], bad = [];
        for (let i = 0; i < P.count; i += 3) { let hit = 0, front = 0, r = 9; for (let j = i; j < i + 3; j++) { const y = P.getY(j), z = P.getZ(j) * s; if (z > .08 && y > y0 && y < y1) hit++; front += M.getX(j); r = Math.min(r, Math.hypot(y + .13, z)); } if (r < .15 || front > 0) continue; if (hit) bad.push(i); else if (front < -1) good.push(i, i + 1, i + 2); }
        const near = (i) => { let b = 0, d = 9; for (const k of good) { const q = (P.getY(i) - P.getY(k)) ** 2 + (P.getZ(i) - P.getZ(k)) ** 2; if (q < d) { d = q; b = k; } } return [U.getX(b), U.getY(b)]; };
        for (const i of good.length ? bad : []) { const q = [near(i), near(i + 1), near(i + 2)], far = q.some((e) => Math.hypot(e[0] - q[0][0], e[1] - q[0][1]) > .012); q.forEach((e, j) => U.setXY(i + j, ...(far ? q[0] : e))); }
    });
}

export default {
    exitX: -.4, next: 'safe', floor: 'tile', mark: { x: .24, y: 3.85, yaw: 180 },
    /* 入りながら窓のほうを回ってふり返り、うしろの扉の文字を見る。読んだあとは、ふつうの向き */
    get entry() { return F && F.phase ? { pos: [0, 1.25], yaw: 0, pitch: -3 } : { pos: [0, 1.95], yaw: -178, pitch: -3 }; },
    probes: [[0, 1.4], [.2, 3], [.2, 4.6], [-.8, 4.6], [-.6, 2.6]], key: { x: -1.5, y: 3.4, h: 2.0, c: '#fff0dc', i: 2.4 },
    async setup(a, r) {
        app = a; room = r; N = r.node; F = { phase: 0, gun: 0, n: 0, hat: 0, coat: 0, boots: 0, demo: 0, open: false, jig: 0 }; r.windX.value = -1;
        for (let i = 1; i <= need; i++) { N.gun_belt.attach(N['gun_belt_round_' + i]); rest(N['gun_round_' + i]); }
        for (const n of ['gun_yours', 'gun_his', 'gun_belt', 'gun_hat_yours', 'gun_hat_his', 'gun_coat_yours', 'gun_coat_his', 'gun_shoe_L', 'gun_shoe_R', 'gun_shoe_his_L', 'gun_shoe_his_R']) rest(N[n]);
        mend(N.gun_hat_yours, -1, -.30, -.04); mend(N.gun_hat_his, 1, -.36, .01);
        // 置いた物の丸い影
        const wall = { normal: 'x-', a: .5 }, X = 1.283; S = {
            gun_yours: blob(r, .80, 4.1, .782, .20, 1.2, { a: .5 }), gun_his: blob(r, 1.0, 4.1, .782, .20, 1.2, { a: .5 }), gun_belt: blob(r, .875, 3.395, .782, .38, .40, { a: .6 }),
            gun_hat_yours: blob(r, X, 3.43, 1.73, .52, .52, wall), gun_hat_his: blob(r, X, 5.15, 1.73, .52, .52, wall), gun_coat_yours: blob(r, X, 3.77, 1.25, .72, 1.35, wall), gun_coat_his: blob(r, X, 4.81, 1.25, .72, 1.35, wall),
            gun_shoe_R: blob(r, .80, 2.86, 0, .46, .42, { a: .7 }), gun_shoe_his_R: blob(r, 1.13, 2.83, 0, .46, .46, { a: .7 })
        }; for (const m of Object.values(S)) { m.userData.a = m.material.opacity; m.visible = false; }
        const T = doors(app, room, { front: [{ n: 'door_next' }], back: [{ n: 'door_prev' }], note: 'gun_note', backtext: 'gun_backtext', isOpen: () => F.open });
        const A = r.targets, add = (view, nodes, near, r, off, use) => { const stop = () => VIEW[view](); A.push({ nodes: nodes.map((n) => N[n]), near, r, off, stop, use, get face() { const s = stop(), m = app.me; return Math.abs(Math.sin((s.yaw - m.yaw) / 2)) > .04 || Math.abs(s.pitch - m.pitch) > .08; } }); };
        add('gun', ['gun_yours', 'gun_his'], V(.91, 4.13, .85), .62, () => F.phase !== 1 || F.gun, putGun);
        add('rounds', ['gun_belt'], V(.86, 5, .82), .34, () => F.phase !== 1 || F.n >= need, takeBelt);
        add('wear', ['gun_hat_yours'], V(1.172, 3.40, 1.80), .24, () => F.phase !== 2 || F.hat, hangHat);
        add('wear', ['gun_coat_yours'], V(1.212, 3.85, 1.45), .42, () => F.phase !== 2 || F.coat, hangCoat);
        add('boots', ['gun_shoe_L', 'gun_shoe_R'], V(.86, 2.86, .05), .36, () => F.phase !== 2 || F.boots, offBoots);
        { const near = T.front.stop; T.front.stop = () => app.me.z > -3.4 ? cam(-.30, 3.4, -.15, 5.6, 1.35) : near(); } // 扉に近づきすぎず、紳士が先に入るのを見る
        A.push(T.front, T.back);
        // 自分の帽子のつば: 画面の上のふちが、うっすら暗い
        const g = new THREE.PlaneGeometry(1, 1); brim = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }', fragmentShader: 'varying vec2 v; uniform float k; void main(){ float e = v.y + .10 * pow(abs(v.x - .5) * 2., 2.); gl_FragColor = vec4(.055, .025, .045, smoothstep(.80, 1.08, e) * .80 * k); }' }));
        brim.frustumCulled = false; brim.renderOrder = 60; brim.raycast = () => { }; brim.userData.pass = true;
    },
    enter() { room.arrive(); app.camera.add(brim); R(0, 1, 1.6, (k) => { if (!F.hat) brim.material.uniforms.k.value = k; }); app.gent.emote({ smile: 1 }); app.gent.look = eye; if (app.prev) app.wait(.9).then(read); }, shut: () => room.shut(),
    start() { if (!app.prev) N.door_prev.rotation.y = N.door_prev.userData.y0; demoGun(); },
    leave() { brim.removeFromParent(); brim.geometry.dispose(); brim.material.dispose(); },
    demo: () => !!F.demo, canTurn: () => F.open, greet() { if (F.demo || !F.phase) return; const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.6); app.audio.voice('C', 'ささ'); glad(app); },
    /* 銃 → 弾 → 帽子 → 外套 → 靴 → 扉。順番はちがってもよい */
    goal() {
        const A = room.targets; if (F.held) return { label: 'do_rounds', m: 'side', n: F.n, of: need }; if (F.moving) return null;
        if (F.phase === 1) return !F.gun ? { label: 'put_gun', at: V(.80, 4.10, .90), t: A[0] } : F.n < need ? { label: 'put_rounds', at: V(.86, 5, .83), t: A[1] } : null;
        if (F.phase === 2) return !F.hat ? { label: 'hang_hat', at: V(1.172, 3.46, 1.80), t: A[2] } : !F.coat ? { label: 'hang_coat', at: V(1.212, 3.805, 1.72), t: A[3] } : !F.boots ? { label: 'off_boots', at: V(.80, 2.86, .06), t: A[4] } : null;
        return F.open ? { label: 'door', at: V(-.06, 5.55, 1.02), t: A[5] } : null;
    },
    update(a, r, dt, t) {
        room.dark(); const L = N.gun_lamp; L.rotation.z = Math.sin(t * .9) * .014; L.rotation.x = Math.sin(t * .7 + 1) * .011; r.lamp.value = 1 + Math.sin(t * 2.1) * .012;
        // 連打で歩いてしまい、次の物がうしろにある時は、見える所へ連れもどす
        const q = a.goal, m = a.me; if (q && q.t && F.phase < 3 && a.idle > 1.3 && !a.busy && !a.handle && !m.tw && (a.side === 'l' || a.side === 'r') && Math.cos(m.lookAt(q.at).yaw - m.yaw) < .4) go(['gun', 'rounds', 'wear', 'wear', 'boots'][r.targets.indexOf(q.t)], 1.1);
        if (F.held && !F.moving) { F.jig = app.damp(F.jig, 0, 7, dt); N.gun_belt.rotation.z = F.tilt + Math.sin(t * 26) * .05 * F.jig; }
    }
};
/* 置いた物の影を、そっと出す */
const shade = (n) => { const m = S[n]; if (!m || m.visible) return; m.visible = true; app.anim(.25, (k) => { m.material.opacity = m.userData.a * k; }); };
const lay = (n, o, snd) => put(app, N[n], o).then(() => { shade(n); snd && snd(); });
const done = () => { praise(app); glad(app); navigator.vibrate && navigator.vibrate(12); };

/* ---------- 自分の番 ---------- */
/* 手を出したら、紳士の「どうぞ」はそこまで。カメラもそちらへは流さない */
const mine = () => { cancelInvite(app); app.follow = null; const g = app.gent, p = g.path, turn = () => { on() && !F.demo && g.faceTo(app.me.x, app.me.z); }; g.look = eye; g.emote({ smile: 1 }); if (p) { const r = p.r; p.r = () => { r(); turn(); }; } else turn(); };
/* 貼り紙の前をあけて、窓のそばへよける */
const aside = () => { const g = app.gent; g.speed = 1.1; g.walkTo(-.92, 4.92).then(() => { if (on() && !F.demo) { g.speed = .95; g.faceTo(app.me.x, app.me.z); } }); };
async function putGun() {
    if (F.gun || F.phase !== 1) return; F.gun = 1; mine(); aside(); app.grab(); app.audio.cloth(.7); await lay('gun_yours', { sec: .9, arc: .10, turn: [.55, -.5, .25], hand: tall() ? [.12, -.42, -.60] : [.34, -.36, -.60] }, () => app.audio.rifle()); app.shake = .12; done(); await w(.35); F.n < need && await go('rounds', .8); app.free(); check1();
}
/* 弾のベルトを手にとって、台の穴へ1つずつ立てる */
function takeBelt() {
    if (F.held || F.moving || F.n >= need || F.phase !== 1) return; const b = N.gun_belt, Q = b.userData.rest; F.held = F.moving = true; mine(); aside(); app.audio.cloth(.8); S.gun_belt.visible = false; app.camera.updateMatrixWorld(); const p0 = b.position.clone(), p1 = app.camera.localToWorld(new THREE.Vector3(0, tall() ? -.215 : -.165, -.60)), y1 = app.me.yaw + Math.PI / 2; F.tilt = -.25; b.rotation.order = 'YXZ';
    app.anim(.5, (k) => { b.position.lerpVectors(p0, p1, k); b.position.y += Math.sin(k * Math.PI) * .12; b.rotation.set(0, y1 * k, F.tilt * k); }, () => { F.moving = false; });
    strokes(app, {
        need, from: F.n, dist: 105, after: .5, onMove: () => { F.jig = 1; },
        onStep(n) { const o = N['gun_round_' + n], q = N['gun_belt_round_' + (need + 1 - n)]; F.n = n; F.jig = 1.4; const p = q.getWorldPosition(new THREE.Vector3()); q.visible = false; app.audio.bit(); put(app, o, { from: p, sec: .42, arc: .16, turn: [.4, 0, 1.1] }).then(() => app.audio.round()); if (n % 3 === 0) glad(app); },
        exit() { F.held = false; F.moving = true; app.grab(); const a = b.position.clone(), ry = b.rotation.y; app.anim(.55, (k) => { b.position.lerpVectors(a, Q.p, k); b.position.y += Math.sin(k * Math.PI) * .14; b.rotation.set(0, ry * (1 - k), F.tilt * (1 - k)); }, () => { b.quaternion.copy(Q.q); F.moving = false; shade('gun_belt'); app.audio.cloth(.5); (F.gun ? Promise.resolve() : go('gun', .8)).then(() => { app.free(); check1(); }); }); }, done: check1
    });
}
function check1() { if (F.phase === 1 && F.gun && F.n >= need && !F.held) { F.phase = 1.5; demoCoat(); } }
/* つぎの物のほうへ、先に向きなおる（手のマークが画面の端に張りつかないように） */
const turnNext = async () => { const k = !F.hat || !F.coat ? 'wear' : !F.boots ? 'boots' : null, m = app.me; if (!k) return; const s = VIEW[k](); if (Math.hypot(s.x - m.x, s.z - m.z) > .12 || Math.abs(Math.sin((s.yaw - m.yaw) / 2)) > .04) await go(k, .8); };
async function hangHat() {
    if (F.hat || F.phase !== 2) return; F.hat = 1; mine(); app.grab(); app.audio.cloth(.6); R(1, 0, .7, (k) => { brim.material.uniforms.k.value = k; }); app.anim(.6, (k) => { app.me.lean = Math.sin(k * Math.PI) * .035; });
    await lay('gun_hat_yours', { sec: .7, arc: .06, turn: [1.0, .2, 0], hand: [.05, .78, -1.15] }, () => { app.audio.wood(.5); hang('gun_hat_yours', .10); }); done(); await turnNext(); app.free(); check2();
}
async function hangCoat() {
    if (F.coat || F.phase !== 2) return; F.coat = 1; mine(); app.grab(); app.audio.cloth(1.2); app.anim(.7, (k) => { app.me.roll = Math.sin(k * Math.PI * 2) * .022; }, () => { app.me.roll = 0; });
    await lay('gun_coat_yours', { sec: .8, arc: .10, turn: [.12, .5, .1], hand: [.10, -.10, -.75] }, () => { app.audio.cloth(.8); hang('gun_coat_yours', .06); }); done(); await turnNext(); app.free(); check2();
}
/* かけた物が、少しゆれて止まる */
function hang(n, a) { const o = N[n], q = o.quaternion.clone(), e = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0); app.anim(1.3, (k, t) => { o.quaternion.copy(q).premultiply(e.setFromAxisAngle(X, Math.sin(t * 15) * a * (1 - t) ** 2)); }, () => o.quaternion.copy(q)); }
async function offBoots() {
    if (F.boots || F.phase !== 2) return; F.boots = 1; mine(); app.grab(); const e0 = app.me.eye;
    app.anim(1.0, (k) => { app.me.eye = e0 - .03 * k; }); for (const [n, s] of [['gun_shoe_L', -1], ['gun_shoe_R', 1]]) { app.audio.cloth(.5); app.anim(.45, (k) => { app.me.roll = s * .022 * Math.sin(k * Math.PI); }); await lay(n, { sec: .45, arc: .10, turn: [.3, s * .5, -.2], hand: [s * .08, -.52, -.62] }, () => app.audio.boot()); }
    app.me.roll = 0; app.flags.bare = true; app.audio.step('bare', .9); done(); await w(.3); await turnNext(); app.free(); check2();
}
function check2() { if (F.phase === 2 && F.hat && F.coat && F.boots) { F.phase = 3; last(); } }

/* ---------- 紳士の芝居（先にやって見せる） ---------- */
/* 扉の裏を読む → 銃とベルトを台へ */
function read() { if (F.read) return; F.read = true; app.gent.say(2); app.ui.line('gun.back_read'); }
async function demoGun() {
    const g = app.gent, first = !F.read; F.demo = 1; app.follow = null; g.look = at(0, 0, 1.6); g.emote({ joy: 1 }); g.putHand('R', body(-.26, 1.22, .56), { down: -1 }); read(); go('text', .8); await w(first ? 1.7 : .7); g.putHand('R', null); g.emote({ smile: 1 }); g.look = null; g.speed = 1.2; const there = g.walkTo(.20, 4.0, Math.PI / 2); await w(.2); go('demo', 1.0); app.follow = him(app, 1.05, .2); await there;
    // 背中の銃をおろす
    g.look = at(.95, 4.1, .9); g.putHand('R', body(-.20, 1.34, .02), { down: .2, out: 1.2 }); g.putHand('L', body(.12, 1.20, .30)); app.audio.cloth(.8); await w(.36); const G = N.gun_his; g.set({ spine: [.10, 0, 0], chest: [.12, 0, 0] }); const down = lay('gun_his', { from: body(-.10, 1.12, -.10)(), sec: .72, arc: .30, turn: [1.3, 0, .3] }, () => app.audio.rifle()); g.wear({ gun: false });
    g.putHand('R', () => G.localToWorld(new THREE.Vector3(-.02, .02, .30)), { down: -.6 }); g.putHand('L', () => G.localToWorld(new THREE.Vector3(-.02, .02, -.22)), { down: -.6 }); await down; await w(.05);
    // 弾のベルト
    g.set({}); g.putHand('L', body(.13, .98, .30)); g.putHand('R', body(-.13, .98, .30)); await w(.30); g.wear({ belt: false }); app.audio.cloth(1); g.look = at(.875, 3.4, .85); const B = lay('gun_belt', { from: body(0, .98, .34)(), sec: .6, arc: .18, turn: [.2, .5, 0] }, () => { app.audio.clink(.7); app.audio.cloth(.6); }); g.putHand('L', null); g.putHand('R', () => N.gun_belt.position.clone().add(new THREE.Vector3(-.12, .04, 0)), { down: -.6 }); g.set({ chest: [.16, -.2, 0] }); await B;
    g.set({}); g.putHand('R', null); g.speed = 1.1; F.phase = 1; w(.30).then(() => { F.demo = 0; }); glad(app); const see = V(.07, 4.0, 1.0), p = invite(app, -.38, 4.85, { side: 1, at: see }); app.follow = () => see; await p; g.speed = .95;
}
/* 黒い扉の貼り紙 → 帽子・外套・靴。はだしのシャツ姿は、ここではじめて全身が見える */
async function demoCoat() {
    const g = app.gent; F.demo = 2; cancelInvite(app); app.follow = him(app, 1.25); go('note', 1.0); g.look = at(-.4, 5.6, 1.5); g.faceTo(-.1, -5.6); g.putHand('L', at(-.62, 5.45, 1.42), { down: -1 }); g.emote({ smile: 1 }); await w(.4); g.say(.9); app.ui.line('gun.front_read'); await w(.45); g.look = eye; await w(.6); g.putHand('L', null); g.look = null; g.speed = 1.35;
    const there = g.walkTo(.30, 4.98, Math.PI / 2); w(.45).then(() => app.ui.line('gun.front_read2')); await w(.3); go('hooks', 1.0); await there;
    g.look = at(1.17, 5.1, 1.7); g.putHand('R', head(-.20, .24, .06)); await w(.30); g.hatOff = 'handR'; app.audio.cloth(.5); g.putHand('R', body(-.10, 1.52, .52)); await w(.22); g.hatOff = null; g.wear({ hat: false }); await lay('gun_hat_his', { from: g.world('handR'), sec: .40, arc: .06, turn: [.8, .3, 0] }, () => { app.audio.wood(.5); hang('gun_hat_his', .10); });
    g.putHand('R', body(-.10, 1.18, .24)); g.putHand('L', body(.10, 1.18, .24)); app.audio.cloth(1.2); await w(.32); g.wear({ coat: false }); g.putHand('R', body(-.08, 1.45, .50)); g.putHand('L', body(.10, 1.45, .50)); await lay('gun_coat_his', { from: body(0, 1.42, .34)(), sec: .55, arc: .10, turn: [0, .5, 0] }, () => { app.audio.cloth(.8); hang('gun_coat_his', .06); });
    // シャツ姿で、こちらへ歩いてくる
    g.putHand('L', null); g.putHand('R', null); g.look = eye; g.emote({ joy: 1 }); go('whole', 1.5); app.follow = him(app, .85); g.speed = 1.8; await g.walkTo(.27, 3.02, -.40); g.speed = .95;
    for (const e of ['L', 'R']) { const s = e === 'L' ? 1 : -1; g.look = () => g.world('foot' + e); g.set({ ['thigh' + e]: [-.95, 0, 0], ['shin' + e]: [1.15, 0, 0], spine: [.22, 0, 0], ['arm' + (e === 'L' ? 'R' : 'L')]: [0, 0, -s * -.5] }); app.audio.cloth(.5); await w(.30); if (e === 'R') g.wear({ boots: false, socks: false }); lay('gun_shoe_his_' + e, { from: g.world('foot' + e), sec: .42, arc: .16, turn: [.4, .8, .3] }, () => app.audio.boot()); await w(.16); g.set({}); app.audio.step('bare', .6); await w(.10); }
    g.look = eye; g.emote({ joy: 1 }); g.extra = (add, t) => { add('toeL', -.35 * Math.max(0, Math.sin(t * 11))); add('toeR', -.35 * Math.max(0, -Math.sin(t * 11))); add('head', 0, 0, Math.sin(t * 5.5) * .05); add('hips', 0, 0, Math.sin(t * 5.5) * .03); }; g.jump(.03); F.phase = 2; w(.75).then(() => { F.demo = 0; }); await w(.7); g.extra = null; g.speed = 1.6;
    if (F.hat || F.coat || F.boots) { g.look = eye; g.emote({ smile: 1 }); await g.walkTo(-.42, 4.9); g.faceTo(app.me.x, app.me.z); } else { const see = V(.30, 3.4, 1.2), p = invite(app, -.42, 4.9, { side: 1, at: see }); app.follow = () => see; await p; } g.speed = .95;
}
/* 台の下の古い靴に気づく。そのあいだに、黒い扉がひとりでに少し開く */
async function last() {
    const g = app.gent; cancelInvite(app); app.follow = him(app, .9, -.25); go('out', 1.0); g.emote({ smile: 1 }); g.look = at(.80, 4.35, .1); g.speed = 1.6; w(.15).then(() => g.walkTo(.40, 4.84)).then(() => { if (!on() || F.open) return; g.faceTo(.9, -4.3); g.putHand('R', at(.62, 4.45, .55), { down: -.6 }); g.set({ spine: [.22, 0, 0], chest: [.16, 0, 0] }); }); w(.8).then(() => { if (on()) { g.say(1.6); app.ui.line('gun.shoes_seen'); } });
    await Promise.all([app.reveal(), w(2.3)]); if (!on()) return; app.audio.latch(); swing(app, N.door_next, .10, .6); F.open = true; g.speed = .95; g.set({}); g.putHand('R', null); g.look = null; await w(.5); if (!on()) return; g.emote({ joy: 1 }); app.follow = null;
    await invite(app, .42, 4.85, { h: 1.1, side: 1, at: V(-.2, 5.5, 1.1) });
}

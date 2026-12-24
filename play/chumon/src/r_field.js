/* 野原 → 玄関: 曲がった道を紳士のあとについて歩く。近づくと、家の灯が1つずつともる */
import * as THREE from 'three';
import { wind } from './materials.js';
import { V, doors, him, calm } from './stage.js';
let F, N, app, room, mats;
/* 止まる所。0 道のとちゅう → 1 かんばんの前 → 2 げんかん。me = 自分 / g = 紳士（奥行き, 道のまん中からのずれ） */
const STOP = [
    { me: [6.2, -.10], g: [9.5, .05], look: [.45, 14, 2.35], label: 'walk', at: () => V(px(4.4) + .15, 4.4, .03) },
    { me: [9.6, -.40], g: [12.7, .42], look: [.42, 14, 2.45], label: 'to_sign', at: () => V(0, 13.9, 3.02) },
    { me: [12.7, -.10], g: [15.25, .78], look: [.36, 16, 1.42], label: 'to_porch', at: () => V(.05, 15.9, 1.75) }];
const px = (y) => { const P = room.info.spots.path; let i = 1; while (i < P.length - 1 && P[i][1] < y) i++; const [a, b] = [P[i - 1], P[i]], k = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); return a[0] + (b[0] - a[0]) * k; };
const shape = () => !app ? 'tall' : app.w > app.h ? (app.h < 520 ? 'low' : 'wide') : app.h < 700 ? 'small' : 'tall';
const eye = () => app.camera.position, deep = () => -app.me.z;

export default {
    exitX: 0, next: 'hall', floor: 'soil',
    /* 題名の文字に、紳士と家が隠れない構図。横長の画面では文字の左どなり、背の低い横長では家ごと左へよせる */
    get mark() { const s = shape(); return s === 'wide' ? { x: -1.30, y: 4.2, yaw: -8 } : s === 'low' ? { x: -.45, y: 5.0, yaw: 0 } : { x: -.50, y: 6.9, yaw: -28 }; },
    get entry() { return { pos: [0, 1.25], ...{ wide: { yaw: 1, pitch: 1 }, low: { yaw: 33, pitch: 1 }, small: { yaw: 1, pitch: -6 }, tall: { yaw: 1, pitch: 0 } }[shape()] }; },
    probes: [[0, 2], [-.4, 5.5], [.5, 9.5], [.2, 13], [0, 15.2]], key: { x: -16, y: 2, h: 12, c: '#ffd0a8', i: 90 },
    async setup(a, r) {
        app = a; room = r; N = r.node; F = { at: 0, tok: 0, go: false, demo: 0, sway: 0, push: 0 }; r.info.door = { x: 0, y: 16, w: 1.80, h: 2.5 };
        for (const [k, o] of Object.entries(N)) if (/^end_/.test(k)) o.visible = false; (r.grassEnd || []).forEach((o) => { o.visible = false; });
        // 灯は1つずつともすので、左右のランプの質感を分けておく
        mats = { L: [], R: [], house: [], win: [], bay: [] }; const own = (o, k) => o.traverse((m) => { if (!m.isMesh || !m.material.userData.glow) return; const n = m.material.name + k; if (!r.mats[n]) { const s = m.material, c = s.clone(); c.onBeforeCompile = s.onBeforeCompile; c.customProgramCacheKey = s.customProgramCacheKey; r.mats[n] = c; mats[k].push(c); } m.material = r.mats[n]; }); own(N.field_lantern_L, 'L'); own(N.field_lantern_R, 'R');
        for (const n of ['bulbflame', 'lampglass', 'globeglass', 'shadeglow']) r.mats[n] && mats.house.push(r.mats[n]); mats.win.push(r.mats.winglow); mats.bay.push(r.mats.bayglow);
        const T = doors(app, room, { front: [{ n: 'field_door_L' }, { n: 'field_door_R', dir: -1 }], note: ['field_text_L', 'field_text_R'], isOpen: () => true, openSec: 1.6, wide: 1.55 }), D = T.front.nodes;
        // 道の先・家・かんばん、どこをさわっても、次の所まで歩く
        r.targets.push({ nodes: [N.field_house, N.field_porch, N.field_sign, N.field_globe, N.field_lantern_L, N.field_lantern_R, N.field_winlight, ...D], off: () => F.at > 2, use: () => walk() }, { nodes: [], get near() { return F.at > 2 ? null : STOP[F.at].at(); }, r: 1.1, off: () => F.at > 2, use: () => walk() }, { nodes: [...D, N.field_porch], off: () => F.at < 3, swipe: T.front.swipe, use: () => room.push() });
    },
    enter() {
        const g = app.gent; app.audio.space(.12, .04); g.emote({ worry: .5 }); g.look = V(.2, 15, 2.6); rub(true); lights(); wind.gust.value = 0;
    },
    start() { opening(); },
    leave() { wind.gust.value = 0; app.speed = 0; },
    demo: () => !!F.demo, canTurn: () => false,
    greet() { if (F.demo || app.busy) return; const g = app.gent; if (g.path) return; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.5); app.audio.voice('C', 'ささ'); },
    goal() {
        if (!F.go) return null; const s = STOP[F.at]; if (s) return { label: s.label, at: s.at(), t: room.targets[F.at ? 0 : 1] };
        return { label: 'door', at: V(.10, 15.95, 1.35), t: room.targets[2] };
    },
    update(a, r, dt, t) {
        room.dark(); const g = app.gent, w = wind.gust.value; F.push *= Math.exp(-.7 * dt);
        // 看板とランプのゆれ
        const s = N.field_sign; s.rotation.x = Math.sin(t * 1.1) * .018 + (w * .22 + F.push * .20) * Math.sin(t * 3.0); s.rotation.z = Math.sin(t * .8 + 1) * .010 + w * .05 * Math.sin(t * 2.4);
        [['field_lantern_L', 0], ['field_lantern_R', 1.7]].forEach(([n, p]) => { N[n].rotation.z = Math.sin(t * 1.3 + p) * .022 + w * .22 * Math.sin(t * 4.3 + p); N[n].rotation.x = Math.sin(t * 1.0 + p) * .016 + w * .12 * Math.sin(t * 3.7 + p); }); N.field_globe.rotation.z = Math.sin(t * .9) * .014 + w * .10 * Math.sin(t * 3.1);
        glow(t);
        // 紳士は、道のまん中の少し右を、曲がりに沿って歩く
        if (F.gp && g.path === F.gp) { const y = -g.z, q = F.gp.to, ah = y + .75; if (ah < q[0] - .3) { const off = q[1] * Math.max(0, Math.min(1, 1 - (q[0] - ah) / 2.2)) + .18; F.gp.x = px(ah) + off; F.gp.z = -ah; } else { F.gp.x = q[2]; F.gp.z = -q[0]; } }
        free(dt);
        // 自分の足で歩いてきたときも、話が進む
        if (F.go && !app.busy && F.at < 3 && deep() > STOP[F.at].me[0] - .35) arrive();
    }
};

/* 手のマークを使わず自由に歩くとき。曲がり道や紳士に引っかからず、顔や戸に近づきすぎないように、足もとだけ少し助ける */
function free(dt) {
    const me = app.me, g = app.gent; app.speed = 0; if (app.busy || me.tw) return; if (me.z < -14.4) me.z = -14.4;
    const dx = g.x - me.x, ahead = me.z - g.z, close = ahead > 0 && ahead < 2.2; if (close && Math.abs(dx) < .62) { app.speed = .9; const z = g.z + Math.sqrt(1.7 - dx * dx); if (me.z < z && me.ok(me.x, z)) me.z = z; }
    if (me.sp < .3) return; let to = px(deep()); if (close) to = [g.x - .72, g.x + .72].find((x) => me.ok(x, me.z)) ?? to;      // 紳士のわきを、空いているほうへよけて通る
    const x = me.x + (to - me.x) * Math.min(1, dt * (close ? 2.4 : 1.1)); if (me.ok(x, me.z)) me.x = x;
}

/* ---------- 灯 ---------- */
const lit = { bay: 0, win: 0, L: 0, R: 0, house: 0, hall: 0 };
const lights = () => { for (const k in lit) lit[k] = 0; };
const lamp = (k, sec = .9) => { if (lit[k] > 0) return; lit[k] = .001; app.anim(sec, (q, t) => { lit[k] = Math.max(.001, t < .25 ? t * 2.4 : t < .38 ? .35 : q); }); };
function glow(t) {
    for (const k in mats) { const v = lit[k]; for (const m of mats[k]) { if (m.userData.glow) { m.emissiveIntensity = m.userData.glow * v * (1 + Math.sin(t * 7 + k.length) * .02); } else m.color.setRGB(.30 + .70 * v, .25 + .75 * v, .33 + .67 * v); } }
    room.lamp.value = .10 + .15 * lit.bay + .15 * lit.win + .15 * lit.L + .15 * lit.R + .30 * lit.house;
    const n = app.next; if (n && n.id === 'hall' && app.room === room) n.sun.value = n.lamp.value = .12 + .88 * lit.hall;
}
/* ---------- 歩く ---------- */
/* 紳士が先に立って、i 番目の所まで歩く */
function lead(i, speed = 1.5) {
    const g = app.gent, s = STOP[i], my = ++F.tok; rub(false); g.ik.L = g.ik.R = null; g.extra = null; g.look = null; g.speed = speed; const p = g.walkTo(px(s.g[0]) + s.g[1], s.g[0]); F.gp = g.path; F.gp.to = [s.g[0], s.g[1], px(s.g[0]) + s.g[1]];
    return p.then(() => { g.speed = .95; return my === F.tok && !app.passing; });
}
/* 手のマークの所まで、道に沿って止まらずに歩く */
async function walk() {
    if (app.busy || app.passing || F.at > 2 || !F.go) return; const i = F.at, s = STOP[i], from = deep(), g = app.gent; if (from > s.me[0] - .35) return arrive();
    app.grab(); F.gone !== i && setOff(i); const x = px(s.me[0]) + s.me[1], x0 = app.me.x, mid = (y) => x0 + (x - x0) * (y - from) / (s.me[0] - from); const pts = room.info.spots.path.filter(([, y]) => y > from + .7 && y < s.me[0] - .6).map(([q, y]) => [mid(y) * .65 + q * .35, -y]); pts.push([x, -s.me[0]]);   // 曲がりは少しだけなぞる（向きがふれて、家や紳士が画面から外れないように）
    const L = pts.reduce((q, p) => { const d = Math.hypot(p[0] - q[1][0], p[1] - q[1][1]); return [q[0] + d, p]; }, [0, [app.me.x, app.me.z]])[0], to = app.me.lookAt.call({ x, z: -s.me[0], eye: 1.57 }, V(...s.look));
    const p = app.me.ride(pts, { ...to, eye: 1.57 }, Math.max(1.4, L / 1.25)); app.me.tw.pace = () => { const q = Math.hypot(g.x - app.me.x, g.z - app.me.z), front = app.me.z - g.z; return front > .2 ? Math.max(.08, Math.min(1, (q - 2.1) / .9)) : 1; }; await p; app.free(); if (F.at === i) arrive();
}
function setOff(i) { F.gone = i; lead(i).then((ok) => { if (ok && F.shown === i) show(i); }); if (i === 0) app.ui.line('field.leads', { wait: 500 }); }
function arrive() { const i = F.at; if (F.shown === i || i > 2) return; F.shown = i; F.go = false; F.at++; if (F.gone !== i) setOff(i); if (!app.gent.path) show(i); act(i); }

/* ---------- 紳士の芝居 ---------- */
/* 腹をさする */
function rub(on) { const g = app.gent; if (!on) { g.extra = null; g.ik.L = g.ik.R = null; return; } const p = new THREE.Vector3(); g.ik.R = { at: () => g.root.localToWorld(p.set(-.05 + Math.cos(g.t * 2.6) * .055, .98 + Math.sin(g.t * 2.6) * .045, .215)), out: 1.1, down: -.35, back: -.1 }; g.ik.L = { at: () => g.root.localToWorld(new THREE.Vector3(.20, .92, .10)), out: 1.2, down: -.2, back: -.5 }; g.extra = (add) => { add('spine', .05); add('head', .06, 0, Math.sin(g.t * 1.3) * .05); }; }
async function opening() {
    const g = app.gent, my = ++F.tok; F.demo = 1; app.follow = him(app, 1.25); if (shape() === 'low') app.me.glide(app.me.lookAt(him(app, 1.25)()), 1.3); await app.wait(.2); g.look = eye; await Promise.race([g.faceTo(app.me.x, app.me.z), app.wait(1.1)]); app.ui.line('field.start'); g.say(1.0); g.emote({ worry: .8 }); await app.wait(1.5); if (my !== F.tok) return;
    // 家の灯がひとつともる → 気づいて、歩きだす
    lamp('bay'); app.audio.bit(); g.look = V(0, 16, 2.4); await app.wait(.3); g.emote({ joy: 1 }); rub(false); app.follow = null; app.ui.hush(); F.go = true; F.demo = 0; app.reveal(); await app.wait(.5); if (my === F.tok && F.gone === undefined) { F.tok++; walkOn(); }
}
/* 「すすむ」を待たずに、少し先まで歩いてふり返る */
async function walkOn() { const g = app.gent, my = F.tok; await g.walkTo(px(8.0) + .22, 8.0); if (my !== F.tok) return; g.look = eye; await Promise.race([g.faceTo(app.me.x, app.me.z), app.wait(1.4)]); if (my !== F.tok) return; g.emote({ smile: 1 }); beckon(); }
function beckon() { const g = app.gent, my = F.tok, p = new THREE.Vector3(); g.ik.R = { at: () => g.root.localToWorld(p.set(-.42, 1.32 + Math.sin(g.t * 6) * .07, .30)), down: -.8 }; app.audio.voice('C', 'ささ'); g.say(.4); app.wait(1.8).then(() => { if (my === F.tok) g.ik.R = null; }); }
/* せりふ。小さい画面では字幕と手のマークが重なるので、読み終わるまで次の手を出さない */
const tell = (id) => { const p = Promise.race([app.ui.line(id), app.wait(3.4)]); return shape() === 'small' ? p : null; };
/* 着いた瞬間の、家のほうの出来事 */
async function act(i) {
    if (i === 0) { gust(); await app.wait(.5); lamp('win'); app.audio.bit(); await app.wait(.7); F.go = true; }
    if (i === 1) { F.push = 1; app.audio.creak(.7); const said = tell('field.sign'); app.gent.say(1.4); lamp('L'); app.audio.bit(); await app.wait(.8); lamp('R'); app.audio.bit(); await app.wait(.9); await said; F.go = true; }
    if (i === 2) { lamp('house'); app.audio.bit(); await app.wait(.5); lamp('hall', 1.4); app.ui.read('どなたもどうかお入りください。決してご遠慮はありません'); await app.wait(.9); if (app.passing) return; const said = tell('field.porch'); app.gent.say(2.2); await app.wait(.9); await said; F.go = true; }
}
/* 紳士が着いたら、家のほうを指さしてよろこぶ */
async function show(i) {
    const g = app.gent, my = ++F.tok, ok = () => my === F.tok && !app.passing, p = new THREE.Vector3(); const at = i === 2 ? V(.45, 16, 1.5) : i === 1 ? V(0, 13.95, 3.02) : V(-.3, 16, 2.6); calm(); g.emote({ joy: 1 });
    await Promise.race([g.faceTo(app.me.x + (i === 2 ? -.6 : -.3), app.me.z + (i === 2 ? .2 : 0)), app.wait(1.2)]); if (!ok()) return; g.look = eye;
    const e = 'R', sd = -1; g.ik[e] = { at: () => g.world('arm' + e).lerp(at, .5 / g.world('arm' + e, p).distanceTo(at)), down: -1 }; g.extra = (add, t) => add('head', Math.sin(t * 9) * .04, 0, sd * .05); await app.wait(1.6); if (!ok()) return; g.extra = null; g.emote({ smile: 1 }); if (i < 2) { await app.wait(1.2); if (!ok()) return; g.ik[e] = null; }
}
/* 風がどうと吹いて、すすきがざわざわ */
function gust() { app.audio.gust(); app.anim(2.8, (k, t) => { wind.gust.value = (t < .2 ? t / .2 : Math.pow(1 - (t - .2) / .8, 1.4)) * .55; }, () => { wind.gust.value = 0; }); }

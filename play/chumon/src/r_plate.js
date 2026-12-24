/* 皿の間: 皿の上に乗ると、銀のふたが下りてくる（結末 kekko） */
import * as THREE from 'three';
import { V, stand, him, invite, cancelInvite } from './stage.js';
let F, N, T, app, room, back;
const eye = () => app.camera.position, tween = (sec, fn) => new Promise((r) => app.anim(sec, fn, r)), DY = 3.2, DOWN = .774;
export default {
    exitX: 0, next: null, floor: 'tile', entry: { pos: [.34, .72], yaw: -14, pitch: -9 }, mark: { x: -.32, y: 2.18, yaw: 20 }, shutAfter: .8,
    probes: [[0, 1.2], [-.6, 1.9], [.6, 1.9], [0, 2.2]], key: { x: 0, y: 3.2, h: 2.1, c: '#ffe2b8', i: 6 },
    async setup(a, r) {
        app = a; room = r; N = r.node; F = { lamp: 1, glint: 1 }; N.plate_cloche.visible = false; F.lampY = N.plate_lamp.position.y;
        // 入ってきた戸口は、扉がしまると闇になる
        back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.7), new THREE.MeshBasicMaterial({ color: '#030104', side: THREE.DoubleSide })); back.position.set(0, 1.3, .02); back.visible = false; back.raycast = () => { }; r.root.add(back);
        T = { nodes: ['plate_dish', 'plate_fork', 'plate_knife', 'plate_napkin', 'plate_cloth', 'plate_table'].map((n) => N[n]), near: V(0, DY, .8), r: .7, off: () => F.on, use: () => climb() }; r.targets.push(T);
    },
    enter() { const u = app.post.u.uLift, f = u.value; app.anim(.8, (k) => { u.value = f + (.15 - f) * k; }); app.purr = 0; app.gent.emote({ smile: 1 }); app.gent.salt(1); app.audio.set('wind', 0); app.audio.waltz({ vol: .20, detune: -60, stems: [] }); if (!app.prev) back.visible = true; },
    shut() { back.visible = true; app.audio.shut(1.6); },
    start() { show(); },
    demo: () => !!F.demo, canTurn: () => false,
    greet() { if (F.on || F.demo) return; const g = app.gent; g.look = eye; g.emote({ joy: 1 }); g.say(.6); app.audio.voice('C', 'ささ'); },
    goal: () => F.ready && !F.on ? { label: 'see', at: V(0, 2.86, .80), t: T } : null,
    update(a, r, dt, t) {
        const sw = Math.sin(t * .8) * .022, q = Math.sin(t * .57 + 1) * .014; for (const o of [N.plate_lamp, N.plate_cone]) o.rotation.set(q, 0, sw);
        r.lamp.value = F.lamp * (1 + Math.sin(t * 2.1) * .012); r.sun.value = Math.max(.05, F.lamp); const m = r.mats; if (m.light_cone) m.light_cone.emissiveIntensity = .55 * F.glint; if (m.glint) m.glint.emissiveIntensity = 1.6 * F.glint;
        [N.plate_glint_1, N.plate_glint_2].forEach((o, i) => { o.scale.setScalar(Math.max(.01, (.55 + .5 * Math.sin(t * 2.2 + i * 2.1)) * F.glint)); o.rotation.z = Math.sin(t * .7 + i) * .3; });
    }
};
/* 紳士がにこにこして「どうぞ」 */
async function show() {
    const g = app.gent; F.demo = 1; g.emote({ smile: 1 }); app.wait(1.7).then(() => { F.demo = 0; F.ready = true; }); g.look = V(0, DY, .9); await app.wait(.5); if (F.on) return; app.audio.clink(1); app.follow = null; g.look = eye; g.emote({ joy: 1 }); await Promise.race([g.faceTo(app.me.x, app.me.z), app.wait(1)]); if (F.on) return; g.putHand('L', () => g.root.localToWorld(new THREE.Vector3(.50, 1.08, .22)), { down: -1 }); app.audio.voice('C', 'ささ'); g.say(.6); await app.wait(2.4); if (!F.on) g.putHand('L', null);
}
/* 皿の上へ。見あげると、ふたが下りてくる */
async function climb() {
    if (F.on) return; F.on = true; F.demo = 0; app.grab(); app.follow = null; const g = app.gent, c = N.plate_cloche, me = app.me, y0 = F.lampY; g.putHand('L', null); g.look = eye; g.emote({ smile: 1 });
    // ランプは先に、上の闇へ引きあげられる
    app.audio.creak(1.2); app.anim(2.0, (k) => { for (const o of [N.plate_lamp, N.plate_cone]) o.position.y = y0 + 3.4 * k; F.glint = Math.max(0, 1 - k * 1.6); F.lamp = 1 - .30 * k; });
    me.glide({ x: 0, z: -1.9, yaw: 0, pitch: -.52, eye: 1.60 }, 1.0); await app.wait(.95); me.glide({ x: 0, z: -DY, yaw: 0, pitch: -.62, eye: 1.42 }, 1.35); await app.wait(1.2); app.audio.clink(.7); app.audio.step('bare'); await app.wait(.25);
    // 見あげると、銀のふた
    c.position.y = 4.4; c.visible = true; me.glide({ yaw: 0, pitch: 1.36, eye: 1.10 }, .9); app.audio.creak(2.4); await app.wait(.35); await tween(1.75, (k, t) => { c.position.y = 4.4 - 2.15 * t; F.lamp = .70 - .15 * t; });
    // ふちのむこうで、紳士が手をふっている
    g.emote({ joy: 1 }); g.putHand('R', () => g.root.localToWorld(new THREE.Vector3(-.36 + Math.sin(app.t * 9) * .07, 1.52, .20)), { out: 1, down: -.6 }); me.glide({ ...me.lookAt.call({ x: 0, z: -DY, eye: 1.08 }, new THREE.Vector3(g.x, 1.34, g.z)), eye: 1.08 }, .75); await tween(.9, (k, t) => { c.position.y = 2.25 - .22 * t; });
    await tween(1.45, (k, t) => { c.position.y = 2.03 + (DOWN - 2.03) * (.35 * t + .65 * t * t); F.lamp = .55 - .42 * t; });
    app.audio.metal(1); app.shake = .5; app.audio.musicVol(0, .1); app.fade(1, .2, '#030104'); await app.wait(1.0); app.audio.bell(); await app.wait(.7); app.finish('kekko');
}

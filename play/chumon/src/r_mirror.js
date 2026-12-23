/* 鏡の部屋: 髪をとかす・泥を落とす・ブラシが消えて風が吹く */
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { tex, wind } from './materials.js';
let F, N, mir, bits, prints, printMat, hand, app, room;

const REFL = {
    name: 'M', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uFoot: { value: new THREE.Vector2() }, uT: { value: 0 }, uFog: { value: 1 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vU; varying vec2 vP; void main(){ vU = textureMatrix * vec4(position,1.); vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uFoot; uniform float uT, uFog; varying vec4 vU; varying vec2 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2)))*43758.5); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fb(vec2 p){ return .55*n(p)+.3*n(p*2.1+3.)+.15*n(p*4.3+7.); }
      void main(){ vec2 e = vP / vec2(.335,.505); float r = length(e); vec2 w = vec2(fb(vP*7.)-.5, fb(vP*7.+9.)-.5) * .010 + e * smoothstep(.75,1.,r) * -.018;
        vec3 c = texture2D(tDiffuse, vU.xy / vU.w + w).rgb; c = c * vec3(.90,.96,.93) + vec3(.006,.012,.010);
        vec2 q = (vP - uFoot) / vec2(.150,.205); float d = length(q) + (fb(vP*9. + vec2(0., uT*.12)) - .5) * .75; float br = .82 + .18*sin(uT*1.5);
        float f = (1.-smoothstep(.35, 1.35, d)) * uFog * br; c = mix(c, vec3(.80,.86,.84) * (.75 + .35*fb(vP*22.)), f * .86);
        c *= mix(1., .55, smoothstep(.90, 1., r)); c += vec3(.10,.09,.06) * (1.-smoothstep(.0,.02, abs(e.x*.55 + e.y*.8 - .25) - .10)) * .35; gl_FragColor = vec4(c, 1.); }`
};
const V = (x, y, z) => new THREE.Vector3(x, z, -y);           // Blender の座標で書く

export default {
    probes: [[0, 1.4], [0, 3], [.6, 4.5], [-.35, 3.9], [1.0, 3.2]], key: { x: 1.5, y: 2.65, h: 1.9, c: '#ffe6c4', i: 2.6 },
    async setup(a, r) {
        app = a; room = r; N = room.node; F = { hair: 0, mud: 0, need: 6, held: false, done: false, back: false, gone: false, open: false }; app.floor = 'tile';
        const A = app.targets;
        // 鏡
        const g0 = N.mirror_frame_glass; const c = new THREE.Box3().setFromObject(g0).getCenter(new THREE.Vector3()); g0.visible = false;
        const s = new THREE.Shape(); s.absellipse(0, 0, .338, .508, 0, Math.PI * 2); const geo = new THREE.ShapeGeometry(s, 48);
        mir = new Reflector(geo, { textureWidth: 384, textureHeight: 512, shader: REFL, clipBias: .002 }); mir.position.copy(c); mir.rotation.y = Math.PI / 4; mir.position.addScaledVector(new THREE.Vector3(.7071, 0, .7071), .003); mir.getRenderTarget().samples = 0; room.root.add(mir);
        const orig = mir.onBeforeRender; let k = 0; mir.onBeforeRender = (rn, sc, cam) => { if (cam !== app.camera || k++ % 2) return; const d = N.door_prev, y = d.rotation.y; const h = hand && hand.visible; bits.forEach((b) => { b.visible = false; }); if (hand) hand.visible = false; if (F.gone) d.rotation.y = y - 1.9; orig.call(mir, rn, sc, cam); d.rotation.y = y; bits.forEach((b) => { b.visible = !b.userData.off; }); if (hand) hand.visible = h; };
        // 頭についてきた草や葉
        bits = []; const at = [['bit_leaf', -.40, .955, .22, .4], ['bit_burr', .13, .985, .10, 0], ['bit_plume', .50, .975, .28, -.5], ['bit_burr', .03, .995, .11, 2]];
        for (const [n, x, y, sz, rot] of at) tex(n + '.webp', { repeat: false, flip: true }).then((t) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, color: '#c9b7ae' })); m.renderOrder = 50; m.userData = { x, y, sz, rot, pass: true }; m.frustumCulled = false; app.camera.add(m); bits.push(m); });
        // 泥の足あと
        prints = []; tex('mudprint.webp', { repeat: false, flip: true }).then((t) => { printMat = t; });
        // 持ったブラシ
        const b = N.mirror_brush; F.home = { p: b.position.clone(), q: b.quaternion.clone() }; F.s0 = b.scale.x;
        N.door_prev.userData.y0 = N.door_prev.rotation.y; N.door_next.userData.y0 = N.door_next.rotation.y;
        N.door_next.attach(N.mirror_note); if (N.mirror_backtext) N.door_prev.attach(N.mirror_backtext);
        // 景色の絵は、手前側にも裏返してつなぐ（ななめから見ても切れないように）
        const bg2 = N.backdrop.clone(); bg2.material = N.backdrop.material.clone(); bg2.material.side = THREE.DoubleSide; bg2.scale.z = -1; bg2.position.z = -.2; bg2.raycast = () => { }; room.root.add(bg2);
        // 扉のむこう
const dark = new THREE.Mesh(new THREE.PlaneGeometry(5.2 * 1.019253, 5.2), new THREE.MeshBasicMaterial({ color: '#ffffff' })); dark.position.copy(V(.62, 7.2, .95)); tex('next_gun.webp', { repeat: false, flip: true }).then((t) => { dark.material.map = t; dark.material.needsUpdate = true; }); room.root.add(dark); F.beyond = dark;
        const g = app.gent; g.place(.30, 3.75, 6); g.emote({ smile: 1 }); g.hatOff = null; g.onStep = () => { const d = Math.hypot(g.x - app.me.x, g.z - app.me.z); app.audio.step('tile', .55 / (1 + d * .5)); };
        const mirrorStop = () => ({ ...me(c, .98, -.10), eye: 1.60 });
        A.push({ nodes: [N.mirror_brush], near: V(-.82, 4.42, 1.04), r: .30, off: () => F.held || F.gone || F.hair >= 4, stop: mirrorStop, use: () => take() });
        A.push({ nodes: [mir, N.mirror_frame_glass], near: c, r: .62, off: () => F.held || F.gone || F.hair >= 4, stop: mirrorStop, face: true, use: () => take() });
        A.push({ nodes: [N.mirror_mat], near: V(.6, 4.56, .02), r: .5, off: () => F.mud >= F.need, stop: () => ({ x: .5, z: -3.95, yaw: -.05, pitch: -1.02, eye: 1.52 }), face: true, use: () => scrub() });
        A.push({ nodes: [N.mirror_note], stop: () => ({ x: .6, z: -4.42, yaw: 0, pitch: -.02, eye: 1.55 }), face: true, off: () => F.open, use: () => { app.ui.read('お客さまがた、ここで髪をきちんとして、それからはきものの泥を落してください。'); if (!F.read) { F.read = true; app.ui.line('mirror.front_read', { wait: 900 }); } } });
        A.push({ nodes: [N.door_next], swipe: (dx, dy) => dy < -40 && near(N.door_next, 2.3) && (push(), true), stop: () => near(N.door_next, 1.5) ? { x: app.me.x, z: app.me.z } : { x: .6, z: -4.1, yaw: 0, pitch: -.03 }, use: () => push() });
        A.push({ nodes: [N.door_prev], swipe: (dx, dy) => near(N.door_prev, 2.4) && Math.abs(dy) > 40 && (behind(dy > 0), true), stop: () => ({ x: 0, z: -1.35, yaw: Math.PI, pitch: .02 }), use: () => behind(false) });
    },
    start(a) { app.audio.space(.35, .22); app.audio.waltz({ vol: .42 }); app.audio.set('purr', .0); app.audio.set('wind', .02, 240); F.read = true; demoHair(); },
    /* 手のマークが指す所。順番は自由だが、指すのは1つだけ */
    demo: () => !!F.demo, canTurn: () => F.called, greet() { if (F.demo || F.gone && !F.open) return; const g = app.gent; g.look = eye; g.faceTo(app.me.x, app.me.z); g.say(.6); app.audio.voice('C', 'ささ'); glad(); },
    goal() {
        const A = app.targets;
        if (F.held) return { label: 'do_hair', m: 'down', n: F.hair, of: 4 }; if (F.scrub) return { label: 'do_mud', m: 'side', n: F.mud, of: F.need };
        if (F.moving) return null; if (F.called) return { label: 'door', at: V(.72, 5.15, 1.02), t: A[4] }; if (F.gone) return null;
        if (F.hair < 4) return { label: 'hair', at: V(-.80, 4.45, 1.12), t: A[0] }; if (F.mud < F.need) return { label: 'mud', at: V(.6, 4.56, .03), t: A[2] }; return null;
    },
    step(a) {
        if (F.mud >= F.need || !printMat || app.handle) return; const s = F.foot = -(F.foot || 1); const m = prints.length > 13 ? prints.shift() : new THREE.Mesh(new THREE.PlaneGeometry(.15, .30), new THREE.MeshBasicMaterial({ map: printMat, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        const y = app.me.yaw; m.rotation.set(-Math.PI / 2, 0, y + s * .12, 'YXZ'); m.rotation.set(-Math.PI / 2, 0, 0); m.rotation.z = y + s * .10; m.position.set(app.me.x + Math.cos(y) * s * .10, .004 + prints.length * .0002, app.me.z - Math.sin(y) * s * .10); m.scale.x = s; m.material.side = THREE.DoubleSide; m.material.opacity = .82; m.userData.pass = true; m.raycast = () => { }; m.renderOrder = 1; room.root.add(m); prints.push(m);
    },
    update(a, r, dt, t) {
        const L = N.mirror_lamp, g = wind.gust.value; L.rotation.z = Math.sin(t * .9) * .018 + g * .55 * Math.sin(t * 5.2); L.rotation.x = Math.sin(t * .7 + 1) * .014 + g * .3 * Math.sin(t * 4.1);
        r.lamp.value = 1 + Math.sin(t * 2.1) * .012 + (g > .05 ? (Math.random() - .5) * .35 * g : 0) + (F.warm || 0);
        if (!app.titled && app.gent) app.gent.look = null;
        // 鏡のくもりは、立っている所についてくる
        const p = mir.worldToLocal(app.camera.position.clone()); const u = mir.material.uniforms; u.uFoot.value.set(app.damp(u.uFoot.value.x, THREE.MathUtils.clamp(p.x, -.22, .22), 5, dt), app.damp(u.uFoot.value.y, THREE.MathUtils.clamp(p.y + .02, -.3, .25), 5, dt)); u.uT.value = t;
        // 目の端の葉っぱ
        const h = Math.tan(app.camera.fov * Math.PI / 360) * .3, w = h * app.camera.aspect;
        for (const b of bits) { const d = b.userData; if (d.off) { b.visible = false; continue; } const sw = Math.sin(t * 1.3 + d.x * 9) * .05 + app.me.vyaw * .02 + g; if (d.fall !== undefined) { d.v = (d.v || 0) + dt * 1.7; d.fall += d.v * dt; if (d.fall > 2.4) { d.off = true; } }
            const f = d.fall || 0; b.position.set((d.x + Math.sin(f * 5 + d.x) * .10 * Math.min(1, f * 2)) * w, (d.y - f + (d.tug || 0) * -.06) * h, -.3); b.rotation.z = d.rot + sw + f * 3 * (d.x < 0 ? 1 : -1); b.scale.setScalar(d.sz * Math.min(w * 1.5, h * .8)); }
        if (F.held && hand) { const q = F.stroke; hand.position.x = app.damp(hand.position.x, q.x, 14, dt); hand.position.y = app.damp(hand.position.y, q.y, 14, dt); hand.rotation.z = app.damp(hand.rotation.z, q.r, 10, dt); }
        F.bv = app.damp(F.bv || 0, 0, 9, dt); app.audio.set && app.audio.set('brush', Math.min(.35, F.bv * .0011), 2600 + F.bv * 1.6); F.sv = app.damp(F.sv || 0, 0, 9, dt); app.audio.set('scrub', Math.min(.5, F.sv * .0012), 600 + F.sv * .5);
        F.pl = app.damp(F.pl || 0, F.purr || 0, .8, dt); if (Math.abs(F.pl - (F.pp || 0)) > .003) { app.audio.set('purr', F.pp = F.pl); }
        // 舞う葉
        if (F.leaves) for (const m of F.leaves) { const d = m.userData; d.t += dt; m.position.set(d.c.x + Math.cos(d.a + d.t * d.w) * d.r, d.c.y + d.t * d.up - .55 * d.t * d.t, d.c.z + Math.sin(d.a + d.t * d.w) * d.r); if (m.position.y < .012) { m.position.y = .012; m.rotation.x = -Math.PI / 2; } else m.rotation.set(d.t * d.w, d.t * 3 + d.a, d.t * 2); }
        if (N.mirror_note && g > .01) N.mirror_note.rotation.x = -Math.abs(Math.sin(t * 16)) * .35 * g; else if (N.mirror_note) N.mirror_note.rotation.x *= .8;
    }
};
const me = (c, d, dp) => { const n = new THREE.Vector3(.7071, 0, .7071); const x = c.x + n.x * d, z = c.z + n.z * d; return { x, z, yaw: Math.PI / 4, pitch: dp }; };
const near = (o, d) => { const b = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); return Math.hypot(b.x - app.me.x, b.z - app.me.z) < d; };
const praise = () => { F.purr = Math.min(.5, (F.purr || 0) + .05); };

/* ブラシ */
function take() {
    if (F.held || F.gone) return; F.held = true; F.stroke = { x: .055, y: -.055, r: .35 }; const b = N.mirror_brush; hand = b; app.audio.wood(.6);
    const w = b.getWorldPosition(new THREE.Vector3()); app.camera.updateMatrixWorld(); app.camera.attach(b); b.renderOrder = 40; F.scale = b.scale.x; const from = { p: b.position.clone(), q: b.quaternion.clone() }; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.15, .15, -.35, 'YXZ'));
    F.moving = true; app.anim(.5, (k) => { b.position.lerpVectors(from.p, new THREE.Vector3(.055, -.075, -.34), k); b.scale.setScalar(F.scale * (1 - .45 * k)); b.quaternion.slerpQuaternions(from.q, q, k); }, () => { b.rotation.reorder('YXZ'); F.moving = false; });
    let run = 0; const pass = () => {
        if (F.hair >= 4) return; run = 0; const b = bits.find((q) => !q.userData.off && q.userData.fall === undefined); F.hair++; praise(); glad(); if (b) { b.userData.fall = 0; app.audio.bit(); navigator.vibrate && navigator.vibrate(12); }
        if (F.hair === 4) { app.grab(); app.wait(.8).then(() => { app.free(); ready(); put(); }); }
    };
    // どちら向きになでてもよい。画面をつつくだけでも、1回なでたことになる
    const tapStroke = () => { if (F.hair >= 4 || F.tapping) return; F.tapping = true; const h = Math.tan(app.camera.fov * Math.PI / 360) * .34; app.anim(.4, (k) => { if (!F.stroke) return; F.stroke.x = .02; F.stroke.y = h * (.55 - .9 * k); F.bv = 260; }, () => { F.tapping = false; if (F.held) pass(); }); };
    app.hold({
        move(dx, dy, x, y) {
            const h = Math.tan(app.camera.fov * Math.PI / 360) * .34, w = h * app.camera.aspect; if (!F.stroke) return; F.stroke.x = (x / app.w * 2 - 1) * w * .95 + .012; F.stroke.y = (1 - y / app.h * 2) * h * .95 - .035; F.stroke.r = THREE.MathUtils.clamp(-dx * .02, -.4, .4) + .2; F.bv = Math.min(400, Math.hypot(dx, dy) * 26 + (F.bv || 0) * .5);
            run += Math.hypot(dx, dy); for (const b of bits) if (!b.userData.off && b.userData.fall === undefined) b.userData.tug = Math.min(1, run / 130);
            if (run >= 150) pass();
        },
        up(tap) { for (const b of bits) b.userData.tug = 0; if (tap) tapStroke(); }, stroke: tapStroke,
        exit() { back(); }
    });
}
const put = () => { if (F.held && app.handle) app.release(); };
function back() {
    const b = N.mirror_brush; F.moving = true; app.grab(); room.root.attach(b); const f = { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.x }; F.held = false; hand = null; F.stroke = null; app.audio.wood(1);
    app.anim(.55, (k) => { b.position.lerpVectors(f.p, F.home.p, k); b.position.y += Math.sin(k * Math.PI) * .05; b.scale.setScalar(f.s + (F.s0 - f.s) * k); b.quaternion.slerpQuaternions(f.q, F.home.q, k); }, () => { F.moving = false; b.renderOrder = 0; F.back = true; app.free(); check(); });
}
/* 泥 */
function scrub() {
    if (F.scrub || F.mud >= F.need) return; F.scrub = true; F.inv = (F.inv || 0) + 1; app.gent.ik.R = null; app.gent.extra = null; app.follow = null; let run = 0; const pass = () => { if (F.mud >= F.need) return; run = 0; F.mud++; praise(); if (F.mud % 3 === 0) glad(); app.audio.clod(); clods(); navigator.vibrate && navigator.vibrate(12); if (F.mud === F.need) app.grab(); if (F.mud === F.need) app.wait(.45).then(() => { app.free(); if (F.scrub) app.release(); ready(); check(); }); };
    const tapStroke = () => { F.sv = 380; const s = F.mud % 2 ? 1 : -1; app.anim(.25, (k) => { app.me.roll = s * .025 * Math.sin(k * Math.PI); }); pass(); };
    app.hold({
        move(dx, dy) { const d = Math.hypot(dx, dy); F.sv = Math.min(420, d * 26 + (F.sv || 0) * .5); app.me.roll = app.damp(app.me.roll, THREE.MathUtils.clamp(-dx * .0016, -.03, .03), 12, .016); run += d; if (run > 95) pass(); },
        up(tap) { if (tap) tapStroke(); }, stroke: tapStroke,
        exit() { F.scrub = false; app.anim(.25, (k) => { app.me.roll *= 1 - k; }); app.me.glide({ x: .35, z: -3.7, yaw: .25, pitch: -.1, eye: 1.57 }, .7); }
    });
}
function clods() { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.008 + Math.random() * .012, 1), new THREE.MeshBasicMaterial({ color: '#6b4636' })); const x = .6 + (Math.random() - .5) * .4, z = -4.5 + (Math.random() - .5) * .3; const vx = (Math.random() - .5) * .8, vz = (Math.random() - .5) * .5; m.raycast = () => { }; room.root.add(m); app.anim(.5, (k, t) => { m.position.set(x + vx * t * .4, .03 + Math.sin(t * Math.PI) * .10, z + vz * t * .4); m.rotation.x = t * 6; m.scale.setScalar(1 - .3 * t); }); } }
const ready = () => { app.anim(1.2, (k) => { F.warm = .10 * Math.sin(k * Math.PI); }); };
function check() { if (F.hair >= 4 && F.mud >= F.need && F.back && !F.gone) vanish(); else if (F.hair >= 4 && F.mud < F.need && !F.shown && !F.scrub) demoMat(); }

/* ブラシがぼうっとかすんで無くなって、風がどうっと入ってくる */
async function vanish() {
    F.gone = true; app.grab(); const b = N.mirror_brush; app.gent.look = () => p; app.gent.walkTo(.86, 2.86, null).then(() => app.gent.faceTo(-.8, -4.4)); const p = new THREE.Box3().setFromObject(b).getCenter(new THREE.Vector3());
    await app.wait(.35); await app.me.glide({ ...me(p, .92, 0), ...app.me.lookAt.call({ x: p.x + .65, z: p.z + .65, eye: 1.5 }, p), eye: 1.5 }, .9); await app.wait(.3); app.audio.musicVol(0, .15); F.purr = 0; app.audio.vanish();
    const mats = new Set(); b.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.onBeforeCompile = room.mats[o.material.name] ? room.mats[o.material.name].onBeforeCompile : o.material.onBeforeCompile; o.material.transparent = true; mats.add(o.material); } });
    const smoke = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0, color: '#efe6da' })); s.position.copy(p).add(new THREE.Vector3((Math.random() - .5) * .22, .01, (Math.random() - .5) * .22)); s.userData = { d: Math.random() * .4, s: .06 + Math.random() * .09, x: (Math.random() - .5) * .08 }; s.raycast = () => { }; room.root.add(s); smoke.push(s); }
    await new Promise((r) => app.anim(1.5, (k, t) => { mats.forEach((m) => { m.opacity = 1 - THREE.MathUtils.smoothstep(t, .15, .8); }); smoke.forEach((s) => { const q = THREE.MathUtils.clamp((t - s.userData.d) / .6, 0, 1); s.material.opacity = Math.sin(q * Math.PI) * .34; s.position.y = p.y + .02 + q * .16; s.position.x += s.userData.x * .01; s.scale.setScalar(s.userData.s * (1 + q * 1.6)); }); }, r));
    b.visible = false; smoke.forEach((s) => room.root.remove(s)); await app.wait(.8);
    // どう
    app.audio.gust(); app.shake = 1.1; leaves(); startled(); const w = app.me.lookAt(V(app.gent.x + .02, -app.gent.z, 1.38)); app.me.glide({ ...w, eye: 1.57 }, .70);
    app.anim(2.3, (k, t) => { wind.gust.value = (t < .12 ? t / .12 : Math.pow(1 - (t - .12) / .88, 1.3)) * .75; }, () => { wind.gust.value = 0; });
    app.anim(1.6, (k, t) => { room.sun.value = 1 - .35 * Math.sin(t * Math.PI) + .1 * Math.sin(t * 40) * (1 - t); }, () => { room.sun.value = 1; });
    await app.wait(1.35); app.audio.latch(); swing(N.door_next, 1.0, .42); app.audio.shut(1.1); app.shake = .6; app.gent.jump(.06); await app.wait(.35); await app.me.glide({ x: .22, z: -2.75, ...app.me.lookAt.call({ x: .22, z: -2.75, eye: 1.57 }, V(.55, 5.2, 1.30)) }, 1.0); app.free(); F.open = true; app.audio.musicVol(.30, 1.5); recover();
}
let puffT; function puffTex() { if (puffT) return puffT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.5, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return puffT = new THREE.CanvasTexture(c); }
async function leaves() { const t = await tex('bit_leaf.webp', { repeat: false, flip: true }); F.leaves = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.075, .075), new THREE.MeshBasicMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, color: '#d8b9a0' })); m.raycast = () => { }; m.userData = { c: V(.2 + Math.random() * .4, 2.6 + Math.random() * 1.4, .9 + Math.random() * .5), a: Math.random() * 6, w: 2.4 + Math.random() * 2, r: .25 + Math.random() * .5, up: .8 + Math.random() * .7, t: 0 }; room.root.add(m); F.leaves.push(m); } }
function swing(d, to, sec) { const y0 = d.userData.y0, f = d.rotation.y - y0; return new Promise((r) => app.anim(sec, (k) => { d.rotation.y = y0 + f + (to - f) * k; }, r)); }

/* 前の扉 */
async function push() {
    if (app.busy) return; app.grab();
    if (!F.open) { app.audio.knob(); await app.wait(.16); app.audio.rattle(); app.shake = .25; const d = N.door_next, y0 = d.userData.y0; await new Promise((r) => app.anim(.42, (k, t) => { d.rotation.y = y0 + Math.sin(t * 38) * .010 * (1 - t); }, r)); d.rotation.y = y0; app.free(); F.tries = (F.tries || 0) + 1; if (F.tries === 1 && !F.read) { F.read = true; app.ui.line('mirror.front_read'); } return; }
    app.audio.creak(1.5); swing(N.door_next, 1.62, 1.7); await app.me.glide({ x: .6, z: -4.35, yaw: 0, pitch: -.02 }, .9); await app.me.glide({ x: .6, z: -5.3 }, 1.2); app.audio.waltzStop(); await app.fade(1, .8, '#1b0f18'); document.body.classList.add('fin'); app.ui.show('#fin'); app.free();
}
/* うしろの扉: 押してもガタつくだけ、引くと少し開く */
async function behind(pull) {
    if (app.busy) return; app.grab(); const d = N.door_prev, y0 = d.userData.y0;
    if (!pull) { app.audio.knob(); app.audio.rattle(); app.shake = .25; await new Promise((r) => app.anim(.45, (k, t) => { d.rotation.y = y0 + Math.sin(t * 38) * .010 * (1 - t); }, r)); d.rotation.y = y0; }
    else { F.purr = 0; app.audio.latch(); app.audio.creak(1.1); app.audio.musicVol(.06, .2); await swing(d, -.22, 1.0); await app.wait(.9); await swing(d, 0, .5); app.audio.shut(1); app.audio.musicVol(.42, 1); }
    app.free();
}

/* ---------- 紳士の芝居（先にやって見せる） ---------- */
const eye = () => app.camera.position, later = (s) => app.wait(s);
let gladT = 0; function glad() { const g = app.gent, my = ++gladT; g.emote({ joy: 1 }); g.extra = (add, t) => add('head', Math.sin(t * 9) * .05); setTimeout(() => { if (my === gladT) { g.emote({ smile: 1 }); g.extra = null; } }, 900); }
async function demoHair() {
    const g = app.gent, V = (x, y, z) => new THREE.Vector3(x, z, -y); F.demo = 1; F.moving = false; const him = (h = 1.30, side = 0) => () => new THREE.Vector3(g.x + side, h, g.z); app.follow = him(1.25, -.12);
    // 貼り紙を読んで、ふり返って感心する
    g.look = V(.6, 5.2, 1.54); await later(.7); await Promise.race([g.faceTo(app.me.x, app.me.z), later(1.2)]); g.look = eye; g.emote({ joy: 1 }); g.set({ armL: [-.5, 0, .1], foreL: [-1.3, .5, 0] }); g.say(1.7); app.ui.line('mirror.front_read'); await later(1.5); g.set({}); g.emote({ smile: 1 }); g.look = null;
    // 鏡の前で髪をとかす
    const c = mir.position, n = new THREE.Vector3(.7071, 0, .7071), sx = c.x + n.x * .74, sz = c.z + n.z * .74; app.follow = him(1.45, -.10); await g.walkTo(sx, -sz, Math.atan2(-n.x, -n.z)); g.look = () => c; await later(.35);
    const hat = () => g.world('hat').add(new THREE.Vector3(0, .06, 0)); g.ik.L = { at: () => g.bone.head.localToWorld(new THREE.Vector3(.20, .24, .06)) }; await later(.55); g.hatOff = 'handL'; g.grip = { L: .8 }; app.audio.puff(900, .8, .16, .05); await later(.25); g.ik.L = { at: () => g.root.localToWorld(new THREE.Vector3(.27, 1.02, .34)), out: 1 }; await later(.5);
    // ブラシが動き、手はその柄についていく
    const b = N.mirror_brush, hd = new THREE.Vector3(-.079, .03, .011), grip = new THREE.Vector3(.150, .012, -.022), rest = { p: b.position.clone(), q: b.quaternion.clone() }; const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
    const onHair = (q) => { const th = -.25 + 1.75 * q, ph = .55 - 1.05 * q; const nrm = new THREE.Vector3(-Math.sin(th) * Math.cos(ph * .6), Math.cos(th), Math.sin(ph) * .8).normalize(); const p = new THREE.Vector3(0, .165, -.018).addScaledVector(nrm, .150 + .036); const hq = g.bone.head.getWorldQuaternion(new THREE.Quaternion()); g.bone.head.localToWorld(p); nrm.applyQuaternion(hq); Y.copy(nrm).negate(); X.set(-.75, -.35, -.55).applyQuaternion(hq); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); const Q = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z)); return { p: p.sub(hd.clone().applyQuaternion(Q)), q: Q }; };
    let q = 0, w = 0; const drive = () => { const o = onHair(q); b.position.lerpVectors(rest.p, o.p, w); b.position.y += Math.sin(w * Math.PI) * .06; b.quaternion.slerpQuaternions(rest.q, o.q, w); b.updateMatrixWorld(); }; g.after = drive;
    g.ik.R = { at: () => b.localToWorld(grip.clone()), out: 1, down: -.5, back: -.2, palm: .085 }; await later(.55); g.grip = { R: 1, L: .8 }; await later(.2); app.audio.wood(.5); await new Promise((r) => app.anim(.7, (k) => { w = k; }, r)); g.emote({ joy: .7, smile: .3 });
    for (let i = 0; i < 2; i++) { g.extra = (add) => add('head', .04, 0, -.10 * Math.sin(q * Math.PI)); app.audio.puff(3000, .7, .42, .07, { when: .1, att: .1, pan: -.2 }); await new Promise((r) => app.anim(.62, (k) => { q = k; }, r)); await new Promise((r) => app.anim(.34, (k) => { q = 1 - k; }, r)); }
    g.extra = null; await new Promise((r) => app.anim(.75, (k) => { w = 1 - k; }, r)); g.after = null; b.position.copy(F.home.p); b.quaternion.copy(F.home.q); app.audio.wood(.8); g.grip = null; g.ik.R = null;
    g.ik.L = { at: () => g.bone.head.localToWorld(new THREE.Vector3(.17, .27, .05)) }; await later(.35); g.hatOff = null; await later(.45); g.ik.L = null; g.emote({ joy: 1 }); await later(.3); app.wait(.7).then(() => { F.demo = 0; }); await invite();
}
async function demoMat() {
    const g = app.gent; F.demo = 2; F.shown = true; F.inv = (F.inv || 0) + 1; const him = (h = 1.30) => () => new THREE.Vector3(g.x, h, g.z); g.ik.R = null; g.extra = null; const wide = app.w > app.h, spot = { x: -.15, z: wide ? -2.45 : -2.95, eye: 1.57 }; app.me.glide({ ...spot, ...app.me.lookAt.call(spot, V(.6, 4.5, wide ? .35 : .60)) }, .9);
    // マットで靴の泥を落とす
    g.emote({ smile: 1 }); g.look = null; app.follow = him(.80); await g.walkTo(.6, 4.42, Math.PI); const t0 = app.t; let st = 0; g.extra = (add, t) => { const u = t * 7.5, L = Math.sin((app.t - t0) * 1.9) > 0; add(L ? 'thighL' : 'thighR', -.16 + Math.sin(u) * .20); add(L ? 'shinL' : 'shinR', .26 - Math.sin(u) * .12); add('hips', 0, 0, L ? .05 : -.05); if (Math.sin(u) > .9 && !st) { st = 1; app.audio.puff(850, .8, .16, .10); } else if (Math.sin(u) < 0) st = 0; }; g.look = () => V(.6, 4.7, 0); await later(2.2); g.extra = null; app.wait(1.0).then(() => { F.demo = 0; }); await invite();
}
// わきへよけて「どうぞ」
async function invite() {
    const g = app.gent, him = (h) => () => new THREE.Vector3(g.x, h, g.z), my = F.inv = (F.inv || 0) + 1, on = () => my === F.inv && !F.gone;
    app.follow = him(F.hair < 4 ? 1.35 : .70); await g.walkTo(.98, 3.50, null); if (!on()) return; g.look = eye; await Promise.race([g.faceTo(app.me.x - .3, app.me.z), later(1.5)]); if (!on()) return; g.emote({ joy: 1 }); g.ik.R = { at: () => g.root.localToWorld(new THREE.Vector3(-.52, 1.08, .34)), down: -1 }; g.extra = (add) => add('chest', .10); app.audio.voice('C', 'ささ'); g.say(.5); await later(1.2); if (!on()) return; app.follow = () => F.hair < 4 ? mir.position : V(.6, 4.56, .35); app.wait(3.2).then(() => { if (on()) app.follow = null; }); await later(.9); if (!on()) return; g.ik.R = null; g.extra = null; g.emote({ smile: 1 }); if (F.hair < 4 && !F.held) { N.mirror_brush && ready(); }
}
function startled() {
    const g = app.gent; gladT++; g.extra = null; g.path = null; g.emote({ shock: 1 }); g.shiver = 1; g.jump(.08); g.faceTo(app.me.x, app.me.z); g.look = () => new THREE.Vector3(1.4, 1.6, -3.0); g.grip = { L: .5 };
    g.ik.L = { at: () => g.bone.head.localToWorld(new THREE.Vector3(.17, .27, .05)) }; g.ik.R = { at: () => g.root.localToWorld(new THREE.Vector3(-.20, 1.18, .36)), out: 1 };
}
/* こわがって寄ってきて、すぐ機嫌を直し、扉の横で「どうぞ」 */
async function recover() {
    const g = app.gent, him = (h, s = 0) => () => new THREE.Vector3(g.x + s, h, g.z); g.shiver = .5; g.emote({ worry: 1 }); g.speed = 1.35; app.follow = him(1.42); g.ik.R = null; await g.walkTo(app.me.x + .30, -app.me.z + 1.08, null); g.look = eye; await Promise.race([g.faceTo(app.me.x, app.me.z), later(1.0)]); await later(.9);
    g.shiver = 0; g.speed = .95; g.ik.L = null; g.grip = null; g.emote({ smile: 1 }); await later(.4); g.look = null; app.wait(.6).then(() => { F.called = true; }); app.follow = () => new THREE.Vector3(g.x * .58 + .25, 1.2, -4.6); await g.walkTo(-.10, 4.30, null); g.look = eye; await Promise.race([g.faceTo(app.me.x + .2, app.me.z), later(1)]); g.emote({ joy: 1 }); g.ik.L = { at: () => g.root.localToWorld(new THREE.Vector3(.54, 1.10, .20)), down: -1 }; await later(2.2); g.ik.L = null; g.emote({ smile: 1 }); app.follow = null;
}

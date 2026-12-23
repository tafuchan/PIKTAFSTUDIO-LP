/* もうひとりの紳士。骨は全部「世界と同じ向き」で作ってあるので、回転はそのまま前後左右になる
   +X = 彼の左、+Y = 上、+Z = 彼の正面 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { LightProbeGenerator } from 'three/examples/jsm/lights/LightProbeGenerator.js';
import { tex } from './materials.js';
const V3 = THREE.Vector3, Qn = THREE.Quaternion, C01 = (x) => Math.max(0, Math.min(1, x)), SS = (a, b, x) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), wrap = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const light = { uSH: { value: Array.from({ length: 9 }, () => new V3()) }, uKeyD: { value: new V3(0, 1, 0) }, uKeyC: { value: new THREE.Color(0, 0, 0) } };

async function material(name, d) {
    const m = new THREE.MeshStandardMaterial({ name, color: d.color || '#ffffff', roughness: d.rough, metalness: 0, vertexColors: true, envMapIntensity: 1 }); const map = d.tex ? await tex(d.tex) : null;
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, light, { tM: { value: map }, uMS: { value: 1 / (d.size || 1) } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRN = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP, vRN; uniform vec3 uSH[9]; uniform vec3 uKeyD, uKeyC; uniform sampler2D tM; uniform float uMS;')
            .replace('#include <map_fragment>', map ? `vec3 tw = pow(abs(normalize(vRN)), vec3(5.)); tw /= tw.x+tw.y+tw.z; vec3 rp = vRP*uMS;
              diffuseColor.rgb *= texture2D(tM, rp.zy).rgb*tw.x + texture2D(tM, rp.xz).rgb*tw.y + texture2D(tM, rp.xy).rgb*tw.z;` : '')
            .replace('#include <lights_fragment_maps>', `
              vec3 wN = transformDirectionByInverseViewMatrix(geometryNormal, viewMatrix); vec3 sh = max(shGetIrradianceAt(wN, uSH), vec3(0.)); float kd = dot(wN, uKeyD);
              irradiance += sh * 1.45 + uKeyC * (max(kd, 0.) * .75 + ${/skin/.test(name) ? '.35 * pow(max(kd*.5+.5, 0.), 2.)' : '0.'});
              ${/skin/.test(name) ? 'irradiance += vec3(.16,.05,.03) * dot(sh, vec3(.33)) * (1. - abs(dot(geometryNormal, geometryViewDir)));' : ''}
              #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
                radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * vColor.r;
              #endif`);
    };
    m.customProgramCacheKey = () => 'gent' + (map ? 't' : '') + (/skin/.test(name) ? 's' : ''); return m;
}

const REST = {};
export class Gent {
    static async load() {
        const g = new Gent(); const [f, info] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('a/gent/room.glb'), fetch('a/gent/room.json').then((r) => r.json())]);
        g.root = new THREE.Group(); g.body = f.scene; g.root.add(g.body); g.bone = {}; g.part = {}; g.faces = []; const mats = {};
        f.scene.traverse((o) => { if (o.isBone) g.bone[o.name.replace(/\./g, '')] = o; if (o.isMesh && !mats[o.material.name]) mats[o.material.name] = null; });
        await Promise.all(Object.keys(mats).map(async (n) => { mats[n] = await material(n, info.mats[n]); }));
        f.scene.traverse((o) => { if (!o.isMesh) return; o.material = mats[o.material.name]; o.frustumCulled = false; o.userData.pass = true; o.raycast = () => { }; const k = (o.name + ' ' + (o.parent.name || '')).match(/gent_(\w+?)(?:_\d+)?\b/); (g.part[k ? k[1].replace(/_\d+$/, '') : 'x'] ||= []).push(o); if (o.morphTargetInfluences) g.faces.push(o); });
        for (const [k, b] of Object.entries(g.bone)) { REST[k] = b.position.clone(); g.rot[k] = new THREE.Euler(); }
        // 足もとの影
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(52,22,44,.62)'); q.addColorStop(.45, 'rgba(52,22,44,.30)'); q.addColorStop(1, 'rgba(52,22,44,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
        const t = new THREE.CanvasTexture(c); const sm = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.x = -Math.PI / 2; m.raycast = () => { }; m.renderOrder = 1; return m; };
        g.shadow = sm(); g.shadow.scale.set(1.05, .95, 1); g.shadow.position.y = .006; g.root.add(g.shadow); g.fs = [sm(), sm()]; g.fs.forEach((m) => { m.scale.set(.24, .36, 1); g.root.add(m); });
        return g;
    }
    constructor() { this.rot = {}; this.x = 0; this.z = 0; this.yaw = 0; this.wantYaw = null; this.path = null; this.sp = 0; this.ph = 0; this.t = Math.random() * 9; this.pose = {}; this.cur = {}; this.expr = { smile: 1 }; this.ex = {}; this.look = null; this.lk = [0, 0]; this.ik = { L: null, R: null }; this.ikw = { L: 0, R: 0 }; this.ikp = { L: new V3(), R: new V3() }; this.hold = null; this.blink = 2; this.speed = .95; this.shiver = 0; this.talk = 0; this.hop = 0; this.onStep = null; }
    place(x, y, yawDeg) { this.x = x; this.z = -y; this.yaw = Math.PI - yawDeg * Math.PI / 180; this.wantYaw = null; this.path = null; }
    /* 部屋の座標 (x, 奥行き y) へ歩く */
    walkTo(x, y, face = null) { return new Promise((r) => { this.path = { x, z: -y, r, face }; }); }
    faceTo(x, z, wait = true) { this.wantYaw = Math.atan2(x - this.x, z - this.z); return new Promise((r) => { this.turnDone = r; }); }
    /* 光: 部屋の数か所で明るさを測っておき、立っている所の値を使う */
    async probes(renderer, scene, pts, key) {
        this.pr = []; const rt = new THREE.WebGLCubeRenderTarget(24, { type: THREE.HalfFloatType }); const c = new THREE.CubeCamera(.05, 40, rt); scene.add(c); const vis = this.root.visible; this.root.visible = false;
        for (const [x, y] of pts) { c.position.set(x, 1.15, -y); c.update(renderer, scene); const p = await LightProbeGenerator.fromCubeRenderTarget(renderer, rt); this.pr.push({ x, z: -y, sh: p.sh.coefficients.map((v) => v.clone()) }); }
        scene.remove(c); rt.dispose(); this.root.visible = vis; this.key = key;
    }
    lit(sun, lamp) {
        if (!this.pr) return; let W = 0; const o = light.uSH.value; o.forEach((v) => v.set(0, 0, 0)); for (const p of this.pr) { const w = 1 / (.12 + (p.x - this.x) ** 2 + (p.z - this.z) ** 2) ** 2; W += w; p.sh.forEach((v, i) => o[i].addScaledVector(v, w)); } o.forEach((v) => v.multiplyScalar((.55 * sun + .45 * lamp) / W));
        const k = this.key; const d = light.uKeyD.value.set(k.x - this.x, k.h - 1.1, -k.y - this.z); const L = d.length(); d.divideScalar(L); light.uKeyC.value.set(k.c).multiplyScalar(k.i * sun / (1 + (L / 1.8) ** 2));
    }
    set(pose) { this.pose = pose; }                    // {骨: [x,y,z]} 目標。書かない骨は 0 に戻る
    emote(e) { this.expr = e; }
    world(b, out = new V3()) { return this.bone[b].getWorldPosition(out); }
    update(dt, cam) {
        this.t += dt; if (this.jv) { this.jt += dt / .32; this.hop = this.jt >= 1 ? 0 : Math.sin(this.jt * Math.PI) * this.jv; if (this.jt >= 1) this.jv = 0; } const t = this.t, R = this.rot, S = Math.sin; const T = {}; for (const k in R) { const p = this.pose[k]; T[k] = p ? [...p] : [0, 0, 0]; }
        // 歩く
        let want = 0; if (this.path) { const dx = this.path.x - this.x, dz = this.path.z - this.z, d = Math.hypot(dx, dz); if (d < .05) { const p = this.path; this.path = null; if (p.face !== null) this.wantYaw = p.face; p.r(); } else { const y = Math.atan2(dx, dz), da = wrap(y - this.yaw); this.wantYaw = y; want = this.speed * C01(1.25 - Math.abs(da) * 1.1) * Math.min(1, d / .30 + .25); const m = Math.min(d, this.sp * dt); this.x += dx / d * m; this.z += dz / d * m; } }
        this.sp = damp(this.sp, want, 6, dt); let turn = 0; if (this.wantYaw !== null) { const da = wrap(this.wantYaw - this.yaw); turn = Math.sign(da) * Math.min(Math.abs(da) * 4.2, 3.0); this.yaw += turn * dt; if (Math.abs(da) < .03 && !this.path) { this.wantYaw = null; const r = this.turnDone; this.turnDone = null; r && r(); } }
        const step = Math.max(this.sp, Math.min(.5, Math.abs(turn) * .22)), g = C01(step / .5), old = Math.floor(this.ph / Math.PI); this.ph += step * dt * 6.6; if (Math.floor(this.ph / Math.PI) !== old && g > .3 && this.onStep) this.onStep();
        const s = S(this.ph), c = Math.cos(this.ph), a = this.sp / .95; const add = (b, x, y = 0, z = 0) => { T[b][0] += x; T[b][1] += y; T[b][2] += z; };
        add('thighL', -s * .42 * a, .06, 0); add('thighR', s * .42 * a, -.06, 0); add('shinL', Math.max(0, c) * .78 * g + .03, 0, 0); add('shinR', Math.max(0, -c) * .78 * g + .03, 0, 0); add('footL', s * .16 * a - Math.max(0, c) * .20 * g, 0, 0); add('footR', -s * .16 * a - Math.max(0, -c) * .20 * g, 0, 0); add('toeL', Math.max(0, S(this.ph + 2.6)) * -.35 * a); add('toeR', Math.max(0, S(this.ph + 2.6 + Math.PI)) * -.35 * a);
        add('hips', .02 * a, s * .07 * a, -c * .050 * g); add('spine', -.03 - .02 * a, -s * .06 * a, c * .045 * g); add('chest', S(t * 1.55) * .012, -s * .08 * a, c * .02 * g); add('armL', s * .34 * a, 0, -.47 + S(t * 1.55) * .012); add('armR', -s * .34 * a, 0, .47 - S(t * 1.55) * .012); add('foreL', 0, 0, -.16); add('foreR', 0, 0, .16); add('foreL', -.16 - .14 * a - Math.max(0, -s) * .18 * a); add('foreR', -.16 - .14 * a - Math.max(0, s) * .18 * a); this.gr ||= { L: 0, R: 0 }; for (const [e, sg] of [['L', -1], ['R', 1]]) { const k = this.gr[e] = damp(this.gr[e], (this.grip && this.grip[e]) || 0, 9, dt); add('fing' + e, 0, 0, sg * (.25 + 1.25 * k)); add('thumb' + e, 0, sg * -.5 * k, sg * .25 * k); }
        add('head', S(t * .83) * .014, S(t * .47) * .03, S(t * .61) * .014 - c * .02 * g);
        if (this.shiver > .01) { const q = this.shiver; for (const b of ['head', 'chest', 'armL', 'armR', 'thighL', 'thighR']) add(b, S(t * 61 + b.length) * .022 * q, S(t * 53) * .016 * q, S(t * 67 + b.length) * .022 * q); }
        if (this.extra) this.extra(add, t);
        // 見る
        let ly = 0, lx = 0; if (this.look) { const p = typeof this.look === 'function' ? this.look() : this.look; const h = this.world('head'); ly = wrap(Math.atan2(p.x - h.x, p.z - h.z) - this.yaw); lx = -Math.atan2(p.y - h.y - .12, Math.hypot(p.x - h.x, p.z - h.z)); if (Math.abs(ly) > 2.1) ly = lx = 0; ly = THREE.MathUtils.clamp(ly, -1.25, 1.25); lx = THREE.MathUtils.clamp(lx, -.5, .5); }
        this.lk[0] = damp(this.lk[0], lx, 5, dt); this.lk[1] = damp(this.lk[1], ly, 5, dt); add('head', this.lk[0] * .7, this.lk[1] * .62); add('neck', this.lk[0] * .3, this.lk[1] * .22); add('chest', 0, this.lk[1] * .16);
        // 骨へ
        for (const k in R) { const q = R[k], w = T[k], sp = this.pose.fast || 9; const u = (this.cur[k] ||= [0, 0, 0]); for (let i = 0; i < 3; i++) u[i] = damp(u[i], w[i], sp, dt); q.set(u[0], u[1], u[2], 'YXZ'); this.bone[k].quaternion.setFromEuler(q); }
        const br = 1 + S(t * 1.55) * .010, jig = S(this.ph * 2 + .8) * .012 * g; this.bone.spine.scale.set(br, 1, br + jig);
        this.root.position.set(this.x, this.hop, this.z); this.root.rotation.y = this.yaw; this.body.position.y = 0; this.root.updateMatrixWorld(true);
        const fy = Math.min(this.world('footL').y, this.world('footR').y) - this.hop; this.body.position.y = REST.footL ? .095 - fy : 0; this.root.updateMatrixWorld(true);
        if (this.after) this.after();
        for (const e of ['L', 'R']) this.reach(e, dt);
        // 帽子: 頭の上か、手の中か
        this.hatK = damp(this.hatK || 0, this.hatOff ? 1 : 0, 7, dt); if (this.hatK > .004) { const h = this.bone.hat, hand = this.bone[this.hatOff || this.hatWas]; if (this.hatOff) this.hatWas = this.hatOff; const k = this.hatK, hm = this.bone.head.matrixWorld.clone().invert().multiply(hand.matrixWorld); const p = new V3(.10, -.09, .02).applyMatrix4(hm), q = new Qn().setFromRotationMatrix(hm.extractRotation(hm)).multiply(new Qn().setFromEuler(new THREE.Euler(.15, 0, 1.35))); h.position.lerpVectors(REST.hat, p, k); h.position.y += Math.sin(k * Math.PI) * .10; h.quaternion.slerp(q, k); h.updateMatrixWorld(true); }
        this.fs.forEach((m, i) => { const p = this.root.worldToLocal(this.world(i ? 'footR' : 'footL')); m.position.set(p.x, .007, p.z + .04); m.material.opacity = C01(1.15 - (p.y - .09) * 7); });
        // 表情
        this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.2; const E = { ...this.expr }; if (this.blink < 0 && !(E.joy > .4)) E.blink = Math.max(E.blink || 0, 1 - Math.abs(this.blink + .07) / .07); if (this.talk > 0) { this.talk -= dt; const v = .5 + .5 * S(t * 17) * S(t * 7.3 + 1); E.talk = Math.max(E.talk || 0, v); if (E.joy) E.joy *= .55 + .45 * v; }
        if (this.look && !(E.joy > .5)) { const o = this.lk[1] * .2; if (o > .02) E.left = C01(o * 3); if (o < -.02) E.right = C01(-o * 3); }
        for (const f of this.faces) for (const [n, i] of Object.entries(f.morphTargetDictionary)) { const v = E[n] || 0; f.morphTargetInfluences[i] = damp(f.morphTargetInfluences[i], v, n === 'blink' ? 60 : n === 'talk' ? 30 : 11, dt); }
    }
    /* 手を世界の点へ伸ばす（ひじの曲がりを計算） */
    reach(e, dt) {
        const goal = this.ik[e]; this.ikw[e] = damp(this.ikw[e], goal ? 1 : 0, goal ? 6 : 5, dt); if (goal) { const p = typeof goal.at === 'function' ? goal.at() : goal.at; if (this.ikw[e] < .08) this.ikp[e].copy(p); this.ikp[e].lerp(p, 1 - Math.exp(-14 * dt)); this.ikl ||= {}; this.ikl[e] = goal; } const w = this.ikw[e], G = goal || (this.ikl && this.ikl[e]); if (w < .01 || !G) return;
        const A = this.bone['arm' + e], F = this.bone['fore' + e], H = this.bone['hand' + e], pa = this.world('arm' + e), l1 = F.position.length(), l2 = H.position.length(); const d = this.ikp[e].clone().sub(pa); if (G.palm) { const hd = this.world('fing' + e).sub(this.world('hand' + e)).normalize(); d.addScaledVector(hd, -G.palm); } const L = Math.min(l1 + l2 - .004, Math.max(.12, d.length())); d.normalize(); const q0 = A.getWorldQuaternion(new Qn());
        const sgn = e === 'L' ? 1 : -1, pole = new V3(sgn * (G.out ?? .8), G.down ?? -.7, G.back ?? -.35).applyQuaternion(this.root.quaternion); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); const elbow = d.clone().multiplyScalar(ca * l1).addScaledVector(pole, sa * l1), hand = d.clone().multiplyScalar(L).sub(elbow).normalize(); elbow.normalize();
        const pq = A.parent.getWorldQuaternion(new Qn()), toW = (rest, dir) => { const r = rest.clone().normalize().applyQuaternion(pq); return new Qn().setFromUnitVectors(r, dir).multiply(pq); };
        const wa = toW(F.position, elbow), la = pq.clone().invert().multiply(wa); A.quaternion.slerp(la, w); A.updateMatrixWorld(true); const pf = A.getWorldQuaternion(new Qn()); const r2 = H.position.clone().normalize().applyQuaternion(pf), wf = new Qn().setFromUnitVectors(r2, hand).multiply(pf); F.quaternion.slerp(pf.clone().invert().multiply(wf), w); if (G.twist) H.quaternion.slerp(new Qn().setFromEuler(new THREE.Euler(...G.twist)), w); A.updateMatrixWorld(true);
    }
    jump(h) { this.jv = h; this.jt = 0; }
    say(sec) { this.talk = sec; }
    /* 物を手（骨）に持たせる／もどす */
    grab(o, bone, pos, rot) { this.root.updateMatrixWorld(true); const b = this.bone[bone]; b.attach(o); const p0 = o.position.clone(), q0 = o.quaternion.clone(), q1 = new Qn().setFromEuler(new THREE.Euler(...rot)), p1 = new V3(...pos); return (k) => { o.position.lerpVectors(p0, p1, k); o.quaternion.slerpQuaternions(q0, q1, k); }; }
}

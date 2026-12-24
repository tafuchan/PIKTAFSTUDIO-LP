/* 部屋の読み込みと、部屋ごとの部品の名簿 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { LightProbeGenerator } from 'three/examples/jsm/lights/LightProbeGenerator.js';
import { makeMaterial, lightTexture, freeTex, retry, roomTextures, meltU } from './materials.js';
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function loadRoom(from, renderer, id = from) {
    const dir = `a/${from}/`;
    const [g, info, A, B] = await Promise.all([retry(() => gltf.loadAsync(dir + 'room.glb')), retry(() => fetch(dir + 'room.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })), lightTexture(dir + 'lmA.webp'), lightTexture(dir + 'lmB.webp')]);
    const room = { id, dir: from, info, A, B, rangeA: info.rangeA, rangeB: info.rangeB, sun: { value: 1 }, lamp: { value: 1 }, node: {}, mats: {}, root: g.scene, targets: [], portal: { value: new THREE.Vector4() }, portalOn: { value: 0 }, ...meltU() };
    const names = new Set();
    g.scene.traverse((o) => { if (o.isMesh) names.add(o.material.name); if (o.name) room.node[o.name] = o; });
    await Promise.all([...names].map(async (n) => { const d = info.mats[n]; if (!d) throw new Error('質感がない: ' + n); room.mats[n] = await makeMaterial(n, d, room); }));
    g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const d = info.mats[o.material.name];
        o.material = room.mats[o.material.name];
        if (d.cloth) { hang(o); o.renderOrder = 3; o.frustumCulled = false; } else if (d.alpha) o.renderOrder = 1;
        if (d.unlit) o.renderOrder = d.order ?? (d.cut ? 0 : -1); else if (d.order !== undefined) o.renderOrder = d.order;
    });
    // 草: 形は3つだけ、置き場所は room.json から
    if (info.grass) for (const [key, list] of [['grass', info.grass], ['grassEnd', info.grassEnd || []]]) for (let k = 1; k <= 3; k++) {
        const o = room.node['field_grass_' + k], L = list.filter((q) => q[4] === k); if (!o || !L.length) continue; o.visible = false; const im = new THREE.InstancedMesh(o.geometry, o.material, L.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0);
        L.forEach(([x, y, s, r], i) => im.setMatrixAt(i, M.compose(new THREE.Vector3(x, info.grassZ ?? 0, -y), Q.setFromAxisAngle(U, r), new THREE.Vector3(s, s, s)))); im.frustumCulled = false; im.raycast = () => { }; im.userData.pass = true; g.scene.add(im); (room[key] ||= []).push(im);
    }
    g.scene.updateMatrixWorld(true);
    return room;
}
// 布: 上は止まり、下ほどよく動く
function hang(o) {
    const g = o.geometry; g.computeBoundingBox();
    const { min, max } = g.boundingBox, p = g.attributes.position, a = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) a[i] = (max.y - p.getY(i)) / (max.y - min.y);
    g.setAttribute('aHang', new THREE.BufferAttribute(a, 1));
}
/* 部屋の映りこみ（金具・床・ガラス用）と、紳士にあたる光を測る。ほかの部屋は隠して、少しずつ進める */
export async function measure(renderer, scene, room, at, pts, tick) {
    const only = (fn) => { const v = scene.children.map((c) => c.visible); scene.children.forEach((c) => { c.visible = c === room.root; }); const p = room.root.position.clone(), on = room.portalOn.value; room.root.position.set(0, 0, 0); room.portalOn.value = 0; room.root.updateMatrixWorld(true); try { fn(); } finally { scene.children.forEach((c, i) => { c.visible = v[i]; }); room.root.position.copy(p); room.portalOn.value = on; room.root.updateMatrixWorld(true); } };
    for (const t of await roomTextures(room)) { renderer.initTexture(t); await tick(); } for (const t of [room.A, room.B]) { renderer.initTexture(t); await tick(); }
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(.05, 60, rt); c.position.copy(at); c.updateMatrixWorld(true);
    only(() => c.update(renderer, scene)); await tick();
    const pm = new THREE.PMREMGenerator(renderer); room.envRT = pm.fromCubemap(rt.texture); room.env = room.envRT.texture; pm.dispose(); rt.dispose(); await tick();
    for (const m of Object.values(room.mats)) if (m.isMeshStandardMaterial) { m.envMap = room.env; m.needsUpdate = true; }
    const r2 = new THREE.WebGLCubeRenderTarget(24, { type: THREE.HalfFloatType }), c2 = new THREE.CubeCamera(.05, 60, r2); room.pr = [];
    for (const [x, y] of pts) { c2.position.set(x, 1.15, -y); c2.updateMatrixWorld(true); only(() => c2.update(renderer, scene)); const p = await LightProbeGenerator.fromCubeRenderTarget(renderer, r2); room.pr.push({ x, z: -y, sh: p.sh.coefficients.map((v) => v.clone()) }); await tick(); }
    r2.dispose();
}
export function dispose(room) {
    room.gone = true; room.root.removeFromParent(); room.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); Object.values(room.mats).forEach((m) => m.dispose()); room.A.dispose(); room.B.dispose(); room.envRT && room.envRT.dispose(); freeTex(room);
}

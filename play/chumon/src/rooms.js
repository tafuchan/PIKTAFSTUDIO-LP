/* 部屋の読み込みと、部屋ごとの部品の名簿 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeMaterial, lightTexture } from './materials.js';
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function loadRoom(id, renderer) {
    const dir = `a/${id}/`;
    const [g, info, A, B] = await Promise.all([gltf.loadAsync(dir + 'room.glb'), fetch(dir + 'room.json').then((r) => r.json()), lightTexture(dir + 'lmA.webp'), lightTexture(dir + 'lmB.webp')]);
    const room = { id, info, A, B, rangeA: info.rangeA, rangeB: info.rangeB, sun: { value: 1 }, lamp: { value: 1 }, node: {}, mats: {}, root: g.scene };
    const names = new Set();
    g.scene.traverse((o) => { if (o.isMesh) names.add(o.material.name); if (o.name) room.node[o.name] = o; });
    await Promise.all([...names].map(async (n) => { const d = info.mats[n]; if (!d) throw new Error('質感がない: ' + n); room.mats[n] = await makeMaterial(n, d, room); }));
    g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const d = info.mats[o.material.name];
        o.material = room.mats[o.material.name];
        if (d.cloth) { hang(o); o.renderOrder = 3; o.frustumCulled = false; } else if (d.alpha) o.renderOrder = 1;
        if (d.unlit) o.renderOrder = -1;
    });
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
export function reflections(renderer, scene, room, at) {
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const c = new THREE.CubeCamera(.05, 30, rt); c.position.copy(at); scene.add(c);
    const old = scene.environment; scene.environment = null; c.update(renderer, scene); scene.remove(c);
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(rt.texture).texture; pm.dispose(); rt.dispose();
    scene.environment = env; if (old) old.dispose();
}

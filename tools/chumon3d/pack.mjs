/* 焼き上がった部屋をブラウザ用に縮める: node tools/chumon3d/pack.mjs mirror hall ... / --tex で質感画像 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { weld, prune, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const H = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(H, '../../play/chumon/a');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const args = process.argv.slice(2), used = new Set();
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0) + 'KB';
for (const id of args.filter((a) => !a.startsWith('-'))) {
    const src = path.join(H, 'out', id), dst = path.join(OUT, id); fs.mkdirSync(dst, { recursive: true });
    const doc = await io.read(path.join(src, 'room.glb'));
    for (const m of doc.getRoot().listMaterials()) { m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null).setOcclusionTexture(null); m.setExtension('KHR_materials_emissive_strength', null); }
    for (const t of doc.getRoot().listTextures()) t.dispose();
    // 位置は量子化しない（扉などの回転の中心がずれるため）。残りは meshopt で圧縮
    await doc.transform(weld(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD_1|COLOR_0|WEIGHTS_0)$/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8, quantizeWeight: 8 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    await io.write(path.join(dst, 'room.glb'), doc);
    for (const l of ['lmA', 'lmB']) if (fs.existsSync(path.join(src, l + '.png'))) await sharp(path.join(src, l + '.png')).webp({ quality: 90, smartSubsample: true }).toFile(path.join(dst, l + '.webp'));
    const j = JSON.parse(fs.readFileSync(path.join(src, 'room.json'))); fs.writeFileSync(path.join(dst, 'room.json'), JSON.stringify(j));
    Object.values(j.mats).forEach((m) => m.tex && used.add(m.tex));
    console.log(id, 'glb', kb(path.join(dst, 'room.glb')), ...['lmA', 'lmB'].filter((l) => fs.existsSync(path.join(dst, l + '.webp'))).map((l) => l + ' ' + kb(path.join(dst, l + '.webp'))));
}
for (const id of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) { const p = path.join(OUT, id, 'room.json'); if (fs.existsSync(p)) Object.values(JSON.parse(fs.readFileSync(p)).mats).forEach((m) => m.tex && used.add(m.tex)); }
fs.mkdirSync(path.join(OUT, 'tex'), { recursive: true });
for (const t of [...used, ...args.filter((a) => a.startsWith('--t=')).map((a) => a.slice(4) + '.webp')]) {
    const b = path.join(H, 'tex', path.parse(t).name), s = [b + '.jpg', b + '.png'].find((f) => fs.existsSync(f));
    if (!s) { console.log('!! no texture', t); continue; }
    const o = path.join(OUT, 'tex', t); const big = /^(bg_|wall|d_|n_|sky)/.test(t) ? 1024 : 768;
    await sharp(s).resize({ width: big, height: big, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90 }).toFile(o);
}
console.log('tex', used.size);

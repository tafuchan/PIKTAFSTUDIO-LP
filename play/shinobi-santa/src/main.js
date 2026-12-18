/* しのび足サンタ - ゲーム本体（tools/build-shinobi.js で game.js に束ねる） */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LEVELS } from './levels.js';
import TYPESDATA from '../types.js';

const SLUG = 'shinobi-santa';
const BASE = 'https://piktaf-studio.com/play/' + SLUG + '/';
const HOUSE_W = 22, HOUSE_D = 14;
const WALL_H = 1.5;
const SPEED = 2.7;
const SANTA_R = 0.36;
const MAX_HP = 3;

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dbg = new URLSearchParams(location.search);

// ================= 描画の準備 =================
const canvas = $('stage');
const isTouch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !dbg.has('lowfx'); // lowfx は自動テスト用（影なし・低解像度）
if (dbg.has('lowfx')) renderer.setPixelRatio(0.5);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1B2457');
scene.fog = new THREE.Fog('#1B2457', 30, 60);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight('#E6ECFF', '#7A6070', 0.9));
// 部屋の明かり（影を落とす）
const sun = new THREE.DirectionalLight('#FFE9C8', 2.1);
sun.position.set(HOUSE_W / 2 - 6, 18, HOUSE_D / 2 + 7);
sun.target.position.set(HOUSE_W / 2, 0, HOUSE_D / 2);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 1, far: 50 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
// 窓から入る月明かり（青み）
const moon = new THREE.DirectionalLight('#9FB4FF', 0.6);
moon.position.set(HOUSE_W + 6, 10, -6);
scene.add(moon);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const MAT = {
    black: M('#2A2A35'), gold: M('#FFC82E', { roughness: 0.35, metalness: 0.3 }),
    creak: M('#8F6744', { roughness: 0.9 }), wall: M('#FFF4E0', { roughness: 0.9 }), wallTop: M('#B79D84'),
    base: M('#E3CDB0'), snow: M('#DDE6FF', { roughness: 1 })
};
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

// 木の床（絵を描いてテクスチャにする）
function woodTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const x = c.getContext('2d');
    const tones = ['#D9AE7E', '#CFA171', '#E0B888', '#C9996A', '#D5A877'];
    for (let r = 0; r < 8; r++) {
        let off = (r % 2) * 170;
        for (let k = -1; k < 3; k++) {
            x.fillStyle = tones[(r * 3 + k + 5) % tones.length];
            x.fillRect(off + k * 256, r * 64, 256, 64);
            x.fillStyle = 'rgba(80,50,20,0.25)'; x.fillRect(off + k * 256, r * 64, 2, 64);
        }
        x.fillStyle = 'rgba(80,50,20,0.3)'; x.fillRect(0, r * 64, 512, 2);
        for (let k = 0; k < 14; k++) { x.strokeStyle = 'rgba(120,80,40,0.09)'; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const y = r * 64 + 6 + Math.random() * 52; x.moveTo(0, y); x.bezierCurveTo(170, y + rand(-4, 4), 340, y + rand(-4, 4), 512, y + rand(-3, 3)); x.stroke(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(HOUSE_W / 4, HOUSE_D / 4); t.anisotropy = 4;
    return t;
}
const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55 });

// ================= Blender で作ったモデルを読み込む =================
const MODEL_NAMES = ['santa', 'papa', 'mama', 'dog', 'kidbed', 'mamabed', 'sofa', 'table', 'shelf', 'desk', 'tv', 'tree', 'present', 'fireplace', 'cookies', 'toys'];
const MODELS = {}, SIZE = {};
const loader = new GLTFLoader();
// 動かす部品（この名前のノードは独立したまま残す）
const KEEP = new Set(['arm_L', 'arm_R', 'leg_L', 'leg_R', 'head', 'body', 'kid_head', 'eyes_open', 'eyes_closed', 'blanket', 'mama_head', 'lump',
    'tail', 'eyes', 'leg_FL', 'leg_FR', 'leg_BL', 'leg_BR', 'flame0', 'flame1', 'flame2']);
// 細かい部品を材質ごとに1つのメッシュへまとめて、描画の回数を減らす
function mergeStatic(node) {
    node.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    const groups = new Map(), victims = [], keeps = [];
    (function walk(o) {
        for (const c of o.children) {
            if (KEEP.has(c.name)) { keeps.push(c); continue; }
            if (c.isMesh) {
                const g = c.geometry.clone();
                for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
                g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld));
                if (!groups.has(c.material)) groups.set(c.material, []);
                groups.get(c.material).push(g.index ? g.toNonIndexed() : g);
                victims.push(c);
            }
            walk(c);
        }
    })(node);
    if (victims.length > 1) {
        for (const v of victims) v.removeFromParent();
        // 中身が空になった入れ物（KEEP を含まないもの）も片付ける
        (function prune(o) { for (const c of [...o.children]) { if (KEEP.has(c.name)) continue; prune(c); if (!c.isMesh && !c.children.length) c.removeFromParent(); } })(node);
        for (const [mat, list] of groups) {
            const m = new THREE.Mesh(mergeGeometries(list), mat);
            m.name = 'merged_' + (mat.name || '');
            node.add(m);
        }
    }
    for (const k of keeps) mergeStatic(k);
}
const modelsReady = Promise.all(MODEL_NAMES.map((n) => loader.loadAsync('models/' + n + '.glb').then((gl) => {
    mergeStatic(gl.scene);
    gl.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    MODELS[n] = gl.scene;
    SIZE[n] = new THREE.Box3().setFromObject(gl.scene).getSize(new THREE.Vector3());
})));
function model(n) {
    const g = new THREE.Group();
    for (const c of MODELS[n].children) g.add(c.clone(true));
    return g;
}
const part = (g, name) => g.getObjectByName(name);

// ================= キャラクター =================
function makeSanta() {
    const g = model('santa');
    g.userData = { legs: [part(g, 'leg_L'), part(g, 'leg_R')], arms: [part(g, 'arm_L'), part(g, 'arm_R')], head: part(g, 'head') };
    return g;
}
function person(kind) {
    const g = model(kind);
    g.userData = { legs: [part(g, 'leg_L'), part(g, 'leg_R')], arms: [part(g, 'arm_L'), part(g, 'arm_R')], head: part(g, 'head') };
    return g;
}
function makeDog() {
    const g = model('dog');
    g.userData = { body: part(g, 'body'), head: part(g, 'head'), tail: part(g, 'tail'), eyes: part(g, 'eyes'), legs: ['leg_FL', 'leg_FR', 'leg_BL', 'leg_BR'].map((n) => part(g, n)) };
    return g;
}

// ================= 文字ラベル（3D位置に追従するHTML） =================
const labels = [];
function addLabel(cls) {
    const el = document.createElement('div');
    el.className = 'lbl ' + (cls || '');
    $('labels').appendChild(el);
    const L = { el, pos: new THREE.Vector3(), text: '', show: true, edge: false };
    labels.push(L);
    return L;
}
function setLabel(L, text, cls) {
    if (L.text !== text) { L.el.textContent = text; L.text = text; }
    if (cls !== undefined && L.cls !== cls) { L.el.className = 'lbl ' + cls; L.cls = cls; }
    L.show = !!text;
}
const tmpV = new THREE.Vector3();
function updateLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const L of labels) {
        if (!L.show) { L.el.style.display = 'none'; continue; }
        tmpV.copy(L.pos).project(camera);
        let x = ((tmpV.x + 1) / 2) * w, y = ((1 - tmpV.y) / 2) * h;
        const behind = tmpV.z > 1;
        const out = behind || x < 0 || x > w || y < 0 || y > h;
        // 画面の外にいる見張り役は、画面のふちに出して知らせる
        const urgent = L.edge === 'always' || (L.edge && /watch|stir|bang|q|awake/.test(L.el.className));
        if (out && !urgent) { L.el.style.display = 'none'; continue; }
        if (out) {
            if (behind) { x = w - x; y = h; }
            x = clamp(x, 50, w - 50); y = clamp(y, 150, h - 12);
        }
        L.el.classList.toggle('edge', out);
        L.el.style.display = '';
        L.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
}
function floatText(text, x, y, z, cls) {
    const L = addLabel('float ' + (cls || ''));
    setLabel(L, text);
    const born = performance.now();
    (function tick() {
        const t = (performance.now() - born) / 1000;
        L.pos.set(x, y + t * 1.2, z);
        L.el.style.opacity = String(1 - Math.max(0, t - 0.7) / 0.4);
        if (t < 1.1) requestAnimationFrame(tick);
        else { L.el.remove(); const i = labels.indexOf(L); if (i >= 0) labels.splice(i, 1); }
    })();
}

// ================= 状態 =================
const st = {
    mode: 'title', level: 0, hp: MAX_HP, stats: null,
    rects: [], sight: [], guards: [], toys: [], creaks: [], cookie: null,
    noise: 0, inv: 0, placing: 0, moving: false, holdDir: null, time: 0
};
window.__shinobi = st; // 動作確認用（中身を見るだけ）
st.info = () => renderer.info.render;
let world = null;
let santa = null;
let santaPose = 0;

// ================= 家を組み立てる =================
function wallRect(x1, z1, x2, z2) {
    const t = 0.3;
    if (x1 === x2) return [x1 - t / 2, Math.min(z1, z2), x1 + t / 2, Math.max(z1, z2)];
    return [Math.min(x1, x2), z1 - t / 2, Math.max(x1, x2), z1 + t / 2];
}
function addBlock(group, r, h, mat, opts = {}) {
    const [x1, z1, x2, z2] = r;
    const m = box(x2 - x1, h, z2 - z1, mat);
    m.position.set((x1 + x2) / 2, h / 2 + (opts.y || 0), (z1 + z2) / 2);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
}
// 長方形からいちばん近い壁までの距離（家具の背中を壁に向けるため）
function wallDist(x, z, walls) {
    let d = Math.min(x, z, HOUSE_W - x, HOUSE_D - z);
    for (const r of walls) d = Math.min(d, Math.hypot(x - clamp(x, r[0], r[2]), z - clamp(z, r[1], r[3])));
    return d;
}
// 家具モデルを長方形 r にぴったり置く（長い辺に横幅を合わせ、背中は近い壁側）
function placeFurniture(t, r, walls) {
    const [x1, z1, x2, z2] = r;
    const w = x2 - x1, d = z2 - z1, cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const alongX = w >= d;
    const long = alongX ? w : d, short = alongX ? d : w;
    let rot;
    if (alongX) rot = wallDist(cx, z1, walls) <= wallDist(cx, z2, walls) ? 0 : Math.PI;
    else rot = wallDist(x1, cz, walls) <= wallDist(x2, cz, walls) ? Math.PI / 2 : -Math.PI / 2;
    const S = SIZE[t];
    // 本棚は横に並べる（引き伸ばすと本が太るので）
    const n = t === 'shelf' ? Math.max(1, Math.round(long / S.x)) : 1;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz); g.rotation.y = rot;
    for (let k = 0; k < n; k++) {
        const m = model(t);
        const sx = long / n / S.x, sz = short / S.z;
        m.scale.set(sx, t === 'shelf' ? 1 : clamp((sx + sz) / 2, 0.85, 1.15), sz);
        m.position.x = -long / 2 + (k + 0.5) * long / n;
        g.add(m);
    }
    return g;
}
// カメラとサンタの間に来たら透けるようにする（材質を複製して半透明にできるように）
function fadeable(obj, r) {
    const mats = [];
    obj.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone(); o.material.transparent = true;
        mats.push(o.material);
    });
    st.walls.push({ r, mats, fade: 1 });
}
// ベッド・ツリーなど、決まった大きさに合わせる
function fitModel(t, w, d) {
    const m = model(t);
    const S = SIZE[t];
    m.scale.set(w / S.x, 1, d / S.z);
    return m;
}

function buildLevel(i) {
    if (world) scene.remove(world);
    for (const L of labels.splice(0)) L.el.remove();
    world = new THREE.Group();
    scene.add(world);
    const lv = LEVELS[i];
    st.rects = []; st.sight = []; st.guards = []; st.toys = []; st.creaks = []; st.cookie = null; st.noise = 0;
    st.walls = []; st.furn = []; st.flames = []; st.twinkle = [];

    // 床
    const floor = new THREE.Mesh(new THREE.BoxGeometry(HOUSE_W, 0.2, HOUSE_D), floorMat);
    floor.position.set(HOUSE_W / 2, -0.1, HOUSE_D / 2); floor.receiveShadow = true; world.add(floor);
    // 外は雪
    const out = box(HOUSE_W + 60, 0.1, HOUSE_D + 60, MAT.snow); out.position.set(HOUSE_W / 2, -0.3, HOUSE_D / 2); out.receiveShadow = true; world.add(out);

    // 壁（外壁＋間仕切り）。カメラとサンタの間に来た壁は透ける
    const inner = lv.wall.map((w) => wallRect(...w));
    const walls = [[0, 0, HOUSE_W, 0], [0, HOUSE_D, HOUSE_W, HOUSE_D], [0, 0, 0, HOUSE_D], [HOUSE_W, 0, HOUSE_W, HOUSE_D], ...lv.wall];
    for (const w of walls) {
        const r = wallRect(...w);
        const mat = MAT.wall.clone(); mat.transparent = true;
        const topMat = MAT.wallTop.clone(); topMat.transparent = true;
        const baseMat = MAT.base.clone(); baseMat.transparent = true;
        const body = addBlock(world, r, WALL_H, mat);
        const top = addBlock(world, r, 0.08, topMat, { y: WALL_H }); top.scale.set(1.04, 1, 1.04);
        const base = addBlock(world, [r[0] - 0.03, r[1] - 0.03, r[2] + 0.03, r[3] + 0.03], 0.16, baseMat);
        st.walls.push({ r, mats: [mat, topMat, baseMat], fade: 1, pad: 0.45 });
        st.rects.push(r); st.sight.push(r);
    }
    // 暖炉（スタート）
    const [sx, sz] = lv.start;
    const fp = model('fireplace');
    // 口（モデルの +z）を部屋の内側（+x）へ向ける
    fp.rotation.y = Math.PI / 2;
    const fpDepth = 0.8;
    fp.position.set(fpDepth / 2 + 0.15, 0, sz);
    world.add(fp);
    fadeable(fp, [0, sz - 1, fpDepth + 0.2, sz + 1]);
    for (let k = 0; k < 3; k++) { const f = part(fp, 'flame' + k); if (f) st.flames.push(f); }
    const fireLight = new THREE.PointLight('#FF8A3C', 6, 7, 1.6);
    fireLight.position.set(1.2, 0.8, sz);
    world.add(fireLight); st.fireLight = fireLight;

    // 家具
    for (const f of lv.furn) {
        const g = placeFurniture(f.t, f.r, inner);
        world.add(g);
        fadeable(g, f.r);
        st.rects.push(f.r);
        if (!f.see) st.sight.push(f.r);
    }

    // ツリー（ゴール）
    const tree = model('tree'); tree.position.set(lv.tree[0], 0, lv.tree[1]); world.add(tree);
    tree.traverse((o) => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex() && o.material.emissiveIntensity > 0) { o.material = o.material.clone(); st.twinkle.push(o); } });
    const treeLight = new THREE.PointLight('#FFD58A', 5, 6, 1.6); treeLight.position.set(lv.tree[0], 1.6, lv.tree[1]); world.add(treeLight);
    st.tree = { x: lv.tree[0], z: lv.tree[1], obj: tree };
    const goalRing = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.1, 48), new THREE.MeshBasicMaterial({ color: '#FFC82E', transparent: true, opacity: 0.8, depthWrite: false }));
    goalRing.rotation.x = -Math.PI / 2; goalRing.position.set(lv.tree[0], 0.03, lv.tree[1]); world.add(goalRing);
    st.tree.ring = goalRing;
    st.rects.push([lv.tree[0] - 0.7, lv.tree[1] - 0.7, lv.tree[0] + 0.7, lv.tree[1] + 0.7]);
    st.treeLabel = addLabel('goal');
    st.treeLabel.edge = 'always';
    setLabel(st.treeLabel, '🎄 ここに置く');
    st.treeLabel.pos.set(lv.tree[0], 3.4, lv.tree[1]);

    // きしむ床・おもちゃ・クッキー
    for (const [x, z] of lv.creak) {
        const t = box(1.1, 0.03, 1.1, MAT.creak); t.position.set(x, 0.015, z); t.receiveShadow = true; world.add(t);
        for (let k = 0; k < 2; k++) { const c = box(0.7, 0.04, 0.05, MAT.black); c.position.set(x + rand(-0.2, 0.2), 0.035, z - 0.2 + k * 0.4); c.rotation.y = rand(-0.5, 0.5); world.add(c); }
        st.creaks.push({ x, z, cool: 0 });
    }
    for (const [x, z] of lv.toys) {
        const g = model('toys'); g.position.set(x, 0, z); g.rotation.y = rand(0, Math.PI * 2);
        world.add(g);
        st.toys.push({ x, z, obj: g, hit: false });
    }
    if (lv.cookie) {
        const g = model('cookies'); g.position.set(lv.cookie[0], 0, lv.cookie[1]);
        world.add(g);
        st.cookie = { x: lv.cookie[0], z: lv.cookie[1], obj: g };
    }

    // 見張り役
    if (lv.kid) st.guards.push(makeKid(lv.kid));
    if (lv.dog) st.guards.push(makeDogGuard(lv.dog));
    if (lv.papa) st.guards.push(makePapa(lv.papa));
    if (lv.mama) st.guards.push(makeMama(lv.mama));
    $('hud-noise').hidden = !lv.mama;

    // サンタ
    santa = makeSanta();
    world.add(santa);
    santa.position.set(sx, 0, sz);
    santa.rotation.set(0, Math.PI / 2, 0);
    st.santaLabel = addLabel('santa');
    st.inv = 0; st.placing = 0;
    camYaw = Math.PI / 2;
    drawMapBase(lv);
}

// ---------- 子ども（だるまさんがころんだ） ----------
function makeKid({ bed }) {
    const [x, z] = bed;
    const g = fitModel('kidbed', 2.4, 3.6); g.position.set(x, 0, z);
    world.add(g);
    fadeable(g, [x - 1.2, z - 1.8, x + 1.2, z + 1.8]);
    const head = part(g, 'kid_head');
    st.rects.push([x - 1.2, z - 1.8, x + 1.2, z + 1.8]);
    const L = addLabel('kid'); L.pos.set(x, 2.4, z - 1); L.edge = true;
    return {
        kind: 'kid', name: '子ども', g, head, headY: head.position.y, blanket: part(g, 'blanket'),
        eyesOpen: part(g, 'eyes_open'), eyesClosed: part(g, 'eyes_closed'), label: L,
        eye: new THREE.Vector3(x, 1, z - 1.05), state: 'sleep', t: rand(2.5, 4), ko: false
    };
}
function kidTiming(g) {
    const L = st.level;
    if (g.state === 'sleep') {
        const sneaky = L >= 3 && Math.random() < 0.15;
        if (sneaky) { g.state = 'stir'; g.t = 0.45; g.fake = false; }
        else { g.state = 'stir'; g.t = Math.max(0.6, 1.1 - L * 0.08); g.fake = Math.random() < Math.min(0.35, 0.12 + L * 0.05); }
    } else if (g.state === 'stir') {
        if (g.fake) { g.state = 'sleep'; g.t = rand(1.2, 2.6); setLabel(g.label, 'むにゃ…', 'kid talk'); }
        else { g.state = 'watch'; g.t = rand(1.3, 2.2); g.grace = 0.15; sfx('alert'); }
    } else if (g.state === 'watch') {
        g.state = 'sleep'; g.t = rand(Math.max(1.8, 4 - L * 0.4), Math.max(3, 6.5 - L * 0.5));
    }
}
function updateKid(g, dt) {
    if (g.ko) return;
    g.t -= dt;
    if (g.t <= 0) kidTiming(g);
    const open = g.state === 'watch';
    g.eyesOpen.visible = open; g.eyesClosed.visible = !open;
    if (g.state === 'stir') { g.blanket.rotation.z = Math.sin(st.time * 30) * 0.05; g.head.rotation.z = Math.sin(st.time * 12) * 0.25; }
    else { g.blanket.rotation.z = 0; g.head.rotation.z = 0; }
    if (open) {
        // サンタの方を見る
        const dx = santa.position.x - g.g.position.x, dz = santa.position.z - g.g.position.z;
        g.head.rotation.y = clamp(Math.atan2(dx, dz), -1.1, 1.1);
        g.head.position.y = g.headY + 0.22;
        g.grace -= dt;
        setLabel(g.label, '！？', 'kid watch');
        if (g.grace <= 0 && st.moving && st.inv <= 0 && canSee(g.eye, santa.position, 16)) caught(g);
    } else {
        g.head.rotation.y = 0; g.head.position.y = g.headY;
        if (g.state === 'stir') setLabel(g.label, 'ん…？', 'kid stir');
        else if (g.label.text !== 'むにゃ…' || g.t < 0.8) setLabel(g.label, 'Zzz', 'kid sleep');
    }
}

// ---------- 犬 ----------
function makeDogGuard({ at }) {
    const g = makeDog(); g.position.set(at[0], 0, at[1]); g.rotation.y = rand(0, Math.PI * 2);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), M('#C94F4F', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(at[0], 0.012, at[1]); rug.receiveShadow = true; world.add(rug);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 1, 48), new THREE.MeshBasicMaterial({ color: '#FF3B5C', transparent: true, opacity: 0.22, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(at[0], 0.03, at[1]); world.add(ring);
    world.add(g);
    const L = addLabel('dog'); L.pos.set(at[0], 1.6, at[1]); L.edge = true;
    return { kind: 'dog', name: '犬', g, ring, label: L, state: 'sleep', t: rand(3, 5), ko: false };
}
function updateDog(g, dt) {
    if (g.ko) return;
    g.t -= dt;
    if (g.t <= 0) {
        if (g.state === 'sleep') { g.state = 'awake'; g.t = rand(2.4, 3.6); sfx('alert'); }
        else { g.state = 'sleep'; g.t = rand(Math.max(2.6, 5 - st.level * 0.3), Math.max(4, 7.5 - st.level * 0.4)); }
    }
    const awake = g.state === 'awake';
    const r = awake ? 3.2 : 1.3;
    g.ring.scale.setScalar(r);
    g.ring.material.opacity = awake ? 0.3 : 0.12;
    const u = g.g.userData;
    if (awake) {
        // 立ち上がって、しっぽを振りながらくんくん
        u.body.position.y += (0 - u.body.position.y) * Math.min(1, dt * 10);
        u.head.rotation.x = Math.sin(st.time * 7) * 0.15;
        u.tail.rotation.y = Math.sin(st.time * 16) * 0.6;
        g.g.rotation.y += dt * 0.8;
        u.eyes.scale.y = 1;
        setLabel(g.label, 'くんくん', 'dog awake');
    } else {
        // 伏せて寝る（脚は床の下に隠れる）
        u.body.position.y += (-0.3 - u.body.position.y) * Math.min(1, dt * 6);
        u.head.rotation.x = 0.35; u.tail.rotation.y = 0; u.eyes.scale.y = 0.15;
        setLabel(g.label, 'Zzz', 'dog sleep');
    }
    const d = Math.hypot(santa.position.x - g.g.position.x, santa.position.z - g.g.position.z);
    if (st.moving && st.inv <= 0 && d < r && canSee(new THREE.Vector3(g.g.position.x, 0.8, g.g.position.z), santa.position, r + 1)) caught(g);
}
function wakeDogs(x, z) {
    for (const g of st.guards) if (g.kind === 'dog' && !g.ko && g.state === 'sleep' && Math.hypot(x - g.g.position.x, z - g.g.position.z) < 7) { g.state = 'awake'; g.t = 3; floatText('ワン！', g.g.position.x, 1.6, g.g.position.z, 'bad'); }
}

// ---------- パパ（巡回・扇形の視界） ----------
const CONE_LEN = 6.2, CONE_ANG = THREE.MathUtils.degToRad(32);
function makePapa({ path }) {
    const g = person('papa');
    g.position.set(path[0][0], 0, path[0][1]);
    world.add(g);
    const cone = new THREE.Mesh(new THREE.CircleGeometry(CONE_LEN, 24, -CONE_ANG, CONE_ANG * 2), new THREE.MeshBasicMaterial({ color: '#FFE45C', transparent: true, opacity: 0.32, depthWrite: false }));
    cone.rotation.x = -Math.PI / 2; cone.position.y = 0.04;
    world.add(cone);
    const L = addLabel('papa'); L.edge = true;
    return { kind: 'papa', name: 'パパ', g, cone, label: L, path, idx: 1, wait: 0, dir: 0, look: 0, alert: 0, ko: false };
}
function updatePapa(g, dt) {
    const p = g.g.position;
    g.label.pos.set(p.x, 2.7, p.z);
    if (g.ko) { g.cone.visible = false; return; }
    const target = g.path[g.idx];
    const dx = target[0] - p.x, dz = target[1] - p.z, d = Math.hypot(dx, dz);
    const u = g.g.userData;
    if (g.alert > 0.25) {
        // 気になって立ち止まり、サンタの方を向く
        g.dir += angDiff(g.dir, Math.atan2(santa.position.z - p.z, santa.position.x - p.x)) * Math.min(1, dt * 4);
    } else if (g.wait > 0) {
        g.wait -= dt;
        g.look += dt;
        g.dir += Math.sin(g.look * 2.2) * dt * 1.4; // きょろきょろ
    } else if (d < 0.05) {
        g.idx = (g.idx + 1) % g.path.length; g.wait = 1.3; g.look = 0;
    } else {
        const sp = 1.6 + st.level * 0.08;
        const step = Math.min(d, sp * dt);
        p.x += (dx / d) * step; p.z += (dz / d) * step;
        g.dir += angDiff(g.dir, Math.atan2(dz, dx)) * Math.min(1, dt * 6);
        u.legs.forEach((l, i) => (l.rotation.x = Math.sin(st.time * 9 + i * Math.PI) * 0.5));
        u.arms.forEach((l, i) => (l.rotation.x = -Math.sin(st.time * 9 + i * Math.PI) * 0.4));
    }
    if (g.wait > 0 || g.alert > 0.25) { u.legs.forEach((l) => (l.rotation.x *= 0.8)); u.arms.forEach((l) => (l.rotation.x *= 0.8)); }
    g.g.rotation.y = -g.dir + Math.PI / 2;
    g.cone.position.x = p.x; g.cone.position.z = p.z;
    g.cone.rotation.z = -g.dir;
    // 視界判定
    const sx = santa.position.x - p.x, sz = santa.position.z - p.z, sd = Math.hypot(sx, sz);
    const inCone = sd < CONE_LEN && Math.abs(angDiff(g.dir, Math.atan2(sz, sx))) < CONE_ANG && canSee(new THREE.Vector3(p.x, 1.8, p.z), santa.position, CONE_LEN);
    if (inCone && st.inv <= 0) g.alert += dt * (st.moving ? 2.6 : 1.6) * (sd < 2.5 ? 2 : 1);
    else g.alert = Math.max(0, g.alert - dt * 0.8);
    g.cone.material.color.set(g.alert > 0.25 ? '#FF6B5C' : '#FFE45C');
    setLabel(g.label, g.alert > 0.6 ? '！' : g.alert > 0.15 ? '？' : '', g.alert > 0.6 ? 'papa bang' : 'papa q');
    if (g.alert >= 1) { g.alert = 0; caught(g); }
}
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------- ママ（物音ゲージ） ----------
function makeMama({ bed }) {
    const [x, z] = bed;
    const g = fitModel('mamabed', 3.2, 3.6); g.position.set(x, 0, z);
    world.add(g);
    fadeable(g, [x - 1.6, z - 1.8, x + 1.6, z + 1.8]);
    st.rects.push([x - 1.6, z - 1.8, x + 1.6, z + 1.8]);
    const L = addLabel('mama'); L.pos.set(x, 2.1, z - 1); L.edge = true;
    setLabel(L, 'Zzz', 'mama sleep');
    return { kind: 'mama', name: 'ママ', g, label: L, ko: false, head: part(g, 'mama_head'), lump: part(g, 'lump') };
}
function makeNoise(amount, x, z) {
    const mama = st.guards.find((g) => g.kind === 'mama' && !g.ko);
    wakeDogs(x, z);
    if (!mama) return;
    st.noise = Math.min(100, st.noise + amount);
    if (st.noise >= 100) { st.noise = 0; caught(mama); }
}

// ================= 視線・当たり判定 =================
function segHitsRect(ax, az, bx, bz, r) {
    // 線分 a→b が長方形 r と交わるか（スラブ法）
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    for (const [p, d, lo, hi] of [[ax, dx, r[0], r[2]], [az, dz, r[1], r[3]]]) {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; }
        let a = (lo - p) / d, b = (hi - p) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        if (t0 > t1) return false;
    }
    return true;
}
function canSee(from, to, maxDist) {
    if (Math.hypot(to.x - from.x, to.z - from.z) > maxDist) return false;
    for (const r of st.sight) {
        // サンタ自身が触れている家具は「隠れている」扱いにしない
        const pad = 0.05;
        if (segHitsRect(from.x, from.z, to.x, to.z, [r[0] + pad, r[1] + pad, r[2] - pad, r[3] - pad])) return false;
    }
    return true;
}
function collide(p) {
    for (let k = 0; k < 2; k++) for (const r of st.rects) {
        const cx = clamp(p.x, r[0], r[2]), cz = clamp(p.z, r[1], r[3]);
        const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d < SANTA_R) {
            if (d > 1e-6) { p.x = cx + (dx / d) * SANTA_R; p.z = cz + (dz / d) * SANTA_R; }
            else {
                const opts = [[r[0] - SANTA_R, p.z, p.x - r[0]], [r[2] + SANTA_R, p.z, r[2] - p.x], [p.x, r[1] - SANTA_R, p.z - r[1]], [p.x, r[3] + SANTA_R, r[3] - p.z]];
                opts.sort((a, b) => a[2] - b[2]); p.x = opts[0][0]; p.z = opts[0][1];
            }
        }
    }
    p.x = clamp(p.x, SANTA_R, HOUSE_W - SANTA_R); p.z = clamp(p.z, SANTA_R, HOUSE_D - SANTA_R);
}

// ================= 入力 =================
// 画面をドラッグするとその場にスティックが出る（スマホ・PC共通）。キーは WASD / 矢印
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const STICK_R = 56;
const keys = new Set();
const stickEl = $('stick'), knobEl = $('stick-knob');
canvas.addEventListener('pointerdown', (e) => {
    if (st.mode !== 'play' || stick.id !== null) return;
    const rect = canvas.getBoundingClientRect();
    Object.assign(stick, { id: e.pointerId, ox: e.clientX - rect.left, oy: e.clientY - rect.top, x: 0, y: 0 });
    canvas.setPointerCapture(e.pointerId);
    stickEl.style.transform = `translate(${stick.ox}px, ${stick.oy}px)`;
    knobEl.style.transform = 'translate(0px, 0px)';
    stickEl.hidden = false;
    e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    const rect = canvas.getBoundingClientRect();
    let dx = e.clientX - rect.left - stick.ox, dy = e.clientY - rect.top - stick.oy;
    const l = Math.hypot(dx, dy);
    if (l > STICK_R) { dx *= STICK_R / l; dy *= STICK_R / l; }
    stick.x = dx / STICK_R; stick.y = dy / STICK_R;
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
});
const up = (e) => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { keys.add(e.code); if (st.mode === 'play') e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'Enter') && st.mode === 'battle') { e.preventDefault(); battleHit(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; });

// 入力を「カメラから見た向き」で返す: { x: 世界の向きx, z: 世界の向きz, fwd: 前に倒している割合 }
function inputDir() {
    if (st.debugDir) { const [x, z] = st.debugDir; const l = Math.hypot(x, z); return l > 0 ? { x: x / l, z: z / l, fwd: 0 } : null; }
    let sx = 0, sy = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) sx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) sx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) sy += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) sy -= 1;
    if (!sx && !sy && stick.id !== null) { sx = stick.x; sy = -stick.y; }
    const l = Math.hypot(sx, sy);
    if (l < 0.2) return null;
    sx /= l; sy /= l;
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw); // カメラの前
    const rx = -fz, rz = fx;                            // カメラの右
    return { x: fx * sy + rx * sx, z: fz * sy + rz * sx, fwd: sy };
}

// ================= サンタの動き =================
// 止まったときの変なポーズ（腕・脚は [x回転, z回転]。z は外側に開くのがプラス）
const POSES = [
    { aL: [0, 2.7], aR: [0, 2.7], lL: [0, 0.12], lR: [0, 0.12], tilt: 0, name: 'ばんざい' },
    { aL: [0, 1.5], aR: [0, 1.5], lL: [0, 0], lR: [0, 0], tilt: -0.12, name: 'かかし' },
    { aL: [0, 1.1], aR: [0, 2.3], lL: [0, 0], lR: [-0.4, 0.9], tilt: -0.18, name: 'フラミンゴ' },
    { aL: [0, 0.3], aR: [0, 2.8], lL: [0, 0.35], lR: [0, 0.35], tilt: 0.15, name: '決めポーズ' },
    { aL: [-1.5, 0.1], aR: [-1.5, 0.1], lL: [-0.45, 0], lR: [0.25, 0], tilt: 0.12, name: 'ゾンビ' }
];
// 左（-x 側）は z 回転の向きが逆になる
const setLimb = (o, side, [x, z]) => o.rotation.set(x, 0, side < 0 ? -z : z);
function updateSanta(dt) {
    const u = santa.userData;
    const dir = st.mode === 'play' && st.placing <= 0 ? inputDir() : null;
    st.lastDir = dir;
    const before = santa.position.clone();
    if (dir) {
        santa.position.x += dir.x * SPEED * dt;
        santa.position.z += dir.z * SPEED * dt;
        collide(santa.position);
        const want = Math.atan2(dir.x, dir.z);
        santa.rotation.set(0, santa.rotation.y + angDiff(santa.rotation.y, want) * Math.min(1, dt * 14), 0);
    }
    st.moving = santa.position.distanceTo(before) > SPEED * dt * 0.25;
    if (st.moving) {
        // つま先立ちで、手を前にそろそろ歩く
        const w = st.time * 11;
        setLimb(u.legs[0], -1, [Math.sin(w) * 0.55, 0]); setLimb(u.legs[1], 1, [-Math.sin(w) * 0.55, 0]);
        setLimb(u.arms[0], -1, [-1.0 + Math.sin(w) * 0.2, 0.25]); setLimb(u.arms[1], 1, [-1.0 - Math.sin(w) * 0.2, 0.25]);
        santa.position.y = Math.abs(Math.sin(w)) * 0.1;
        santa.rotation.z = 0;
        santaPose = -1;
    } else if (santaPose === -1 && st.mode === 'play') {
        santaPose = Math.floor(Math.random() * POSES.length);
    }
    if (!st.moving && santaPose >= 0) {
        const P = POSES[santaPose];
        setLimb(u.arms[0], -1, P.aL); setLimb(u.arms[1], 1, P.aR);
        setLimb(u.legs[0], -1, P.lL); setLimb(u.legs[1], 1, P.lR);
        santa.rotation.z = P.tilt;
        santa.position.y = 0;
    }
    // 見られているのに固まっていると汗
    const watched = st.guards.some((g) => !g.ko && ((g.kind === 'kid' && g.state === 'watch') || (g.kind === 'papa' && g.alert > 0.15)));
    st.santaLabel.pos.set(santa.position.x, 2.6, santa.position.z);
    setLabel(st.santaLabel, watched && !st.moving ? '💦' : '', 'santa');
    // 点滅（バトル直後の無敵）
    santa.visible = st.inv > 0 ? Math.floor(st.time * 12) % 2 === 0 : true;

    if (st.mode !== 'play') return;
    const p = santa.position;
    // きしむ床
    for (const c of st.creaks) {
        c.cool -= dt;
        if (Math.abs(p.x - c.x) < 0.55 && Math.abs(p.z - c.z) < 0.55 && st.moving && c.cool <= 0) {
            c.cool = 1.2; makeNoise(34, c.x, c.z); floatText('ギシッ', c.x, 1.4, c.z, 'noise'); sfx('creak');
        }
    }
    // おもちゃ
    for (const t of st.toys) {
        if (!t.hit && Math.hypot(p.x - t.x, p.z - t.z) < 0.55) {
            t.hit = true; st.stats.toys++;
            t.obj.children.forEach((b) => { b.position.x += rand(-0.6, 0.6); b.position.z += rand(-0.6, 0.6); });
            floatText(pick(['いっっったぁ！', 'ぎゃっ', '足の裏が…']), p.x, 2.4, p.z, 'bad');
            makeNoise(55, p.x, p.z); sfx('ouch');
            st.placing = 0.5; // 悶絶して少し動けない
        }
    }
    // クッキー
    if (st.cookie && Math.hypot(p.x - st.cookie.x, p.z - st.cookie.z) < 0.7) {
        world.remove(st.cookie.obj); st.cookie = null; st.stats.cookies++;
        st.hp = Math.min(MAX_HP, st.hp + 1); updateHud();
        floatText('もぐもぐ 体力+1', p.x, 2.6, p.z, 'good'); sfx('good');
    }
    // ゴール
    if (Math.hypot(p.x - st.tree.x, p.z - st.tree.z) < 2.1) deliver();
}

// ================= 配達 =================
function deliver() {
    st.mode = 'deliver';
    const lv = st.level;
    const gift = model('present');
    gift.position.set(st.tree.x + 0.9, 0, st.tree.z + 0.6); gift.rotation.y = rand(0, 1);
    world.add(gift);
    floatText('配達完了！', st.tree.x, 3.6, st.tree.z, 'good');
    sfx('clear');
    st.stats.delivered++;
    PK.track('house_clear', { game: SLUG, house: lv + 1 });
    setTimeout(() => {
        if (lv + 1 >= LEVELS.length) finish(false);
        else startLevel(lv + 1);
    }, 1300);
}

// ================= 見つかった → バトル =================
const ENEMY = {
    kid: { hp: 1, speed: 1.0, zone: 0.3, counter: '泣き声が鼓膜に直撃！', ko: '子どもは夢の中へ帰っていった', line: '…サンタさん？' },
    dog: { hp: 1, speed: 1.35, zone: 0.26, counter: '全力のペロペロ攻撃！', ko: '犬はお腹を見せて気絶した', line: 'ワンワンワン！！' },
    mama: { hp: 2, speed: 1.5, zone: 0.24, counter: 'ママの枕が顔面にヒット！', ko: 'ママは安らかに気絶した', line: 'ちょっと、誰！？' },
    papa: { hp: 2, speed: 1.75, zone: 0.22, counter: 'スリッパでスパーン！', ko: 'パパは床で寝はじめた', line: 'ど、泥棒…！？' }
};
const ATTACKS = ['プレゼント箱アタック', 'ヒゲビンタ', '袋ぶんまわし', 'ジングルベル・ラリアット', 'トナカイ召喚'];
const battle = { g: null, hp: 0, max: 0, cur: 0, v: 1, zc: 0.5, zw: 0.3, lock: false };
st.battle = battle;
st.santaXZ = () => [santa.position.x, santa.position.z];
st.stage = (x, z, rotY, pose) => { santa.position.set(x, 0, z); santa.rotation.set(0, rotY, 0); santaPose = pose; };

function caught(g) {
    if (st.mode !== 'play') return;
    st.mode = 'battle';
    st.stats.spotted++;
    sfx('alert');
    const E = ENEMY[g.kind];
    // ママは寝室から飛んでくる
    if (g.kind === 'mama') {
        const m = person('mama');
        const a = santa.rotation.y;
        m.position.set(santa.position.x + Math.sin(a) * 1.5, 0, santa.position.z + Math.cos(a) * 1.5);
        collide(m.position);
        world.add(m); g.standing = m;
        if (g.head) g.head.visible = false;
        if (g.lump) g.lump.visible = false;
        setLabel(g.label, '', '');
    }
    // サンタと相手を向かい合わせる（近すぎたら少し離す）
    const ep = battleTarget(g);
    if (g.kind !== 'kid') {
        const dx = santa.position.x - ep.x, dz = santa.position.z - ep.z, d = Math.hypot(dx, dz);
        if (d < 1.7) {
            const ux = d > 0.01 ? dx / d : Math.sin(santa.rotation.y + Math.PI), uz = d > 0.01 ? dz / d : Math.cos(santa.rotation.y + Math.PI);
            santa.position.x = ep.x + ux * 1.7; santa.position.z = ep.z + uz * 1.7;
            collide(santa.position);
        }
    }
    santa.rotation.set(0, Math.atan2(ep.x - santa.position.x, ep.z - santa.position.z), 0);
    if (g.kind === 'papa' || g.kind === 'dog' || g.kind === 'mama') {
        const o = g.kind === 'mama' ? g.standing : g.g;
        o.rotation.y = Math.atan2(santa.position.x - o.position.x, santa.position.z - o.position.z);
        if (g.kind === 'papa') g.dir = Math.PI / 2 - o.rotation.y;
    }
    battle.yaw = Math.atan2(ep.x - santa.position.x, ep.z - santa.position.z);
    // カメラを置く側は、家の中心に近いほう
    const mx = (ep.x + santa.position.x) / 2 - HOUSE_W / 2, mz = (ep.z + santa.position.z) / 2 - HOUSE_D / 2;
    const side1 = battle.yaw + Math.PI / 2;
    battle.side = (Math.sin(side1) * mx + Math.cos(side1) * mz) > 0 ? 1 : -1;
    Object.assign(battle, { g, hp: E.hp, max: E.hp, cur: 0, v: E.speed, zw: E.zone, zc: rand(0.3, 0.7), lock: false });
    $('b-name').textContent = g.name;
    $('b-line').textContent = '「' + E.line + '」';
    $('b-msg').textContent = 'ゲージが黄色のところで押せ！';
    $('battle').hidden = false;
    $('hud').classList.add('is-battle');
    renderBattle();
    PK.track('caught', { game: SLUG, by: g.kind, house: st.level + 1 });
}
function renderBattle() {
    $('b-hp').style.width = (battle.hp / battle.max) * 100 + '%';
    $('b-zone').style.left = (battle.zc - battle.zw / 2) * 100 + '%';
    $('b-zone').style.width = battle.zw * 100 + '%';
    $('b-crit').style.left = (battle.zc - 0.035) * 100 + '%';
    $('b-santa').textContent = '♥'.repeat(Math.max(0, st.hp)) + '♡'.repeat(MAX_HP - Math.max(0, st.hp));
}
function battleHit() {
    if (st.mode !== 'battle' || battle.lock) return;
    battle.lock = true;
    const d = Math.abs(battle.cur - battle.zc);
    const E = ENEMY[battle.g.kind];
    if (d <= battle.zw / 2) {
        const crit = d < 0.035;
        battle.hp -= crit ? 2 : 1;
        $('b-msg').textContent = (crit ? '会心の一撃！ ' : '') + pick(ATTACKS) + '！';
        sfx(crit ? 'crit' : 'hit');
        shake = 0.3;
        flash('#FFFFFF');
    } else {
        st.hp--;
        $('b-msg').textContent = E.counter;
        sfx('bad');
        shake = 0.45;
        flash('#FF3B5C');
        updateHud();
    }
    renderBattle();
    setTimeout(() => {
        if (st.hp <= 0) { $('battle').hidden = true; finish(true); return; }
        if (battle.hp <= 0) { knockOut(battle.g, E); return; }
        battle.zc = rand(0.25, 0.75); battle.v *= 1.08; battle.lock = false;
        $('b-msg').textContent = 'もう一回！';
        renderBattle();
    }, 750);
}
$('b-btn').addEventListener('pointerdown', (e) => { e.preventDefault(); battleHit(); });

// バトル相手の位置（カメラを向けるため）
function battleTarget(g) {
    const v = new THREE.Vector3();
    if (g.kind === 'kid') g.head.getWorldPosition(v);
    else if (g.kind === 'mama') v.copy(g.standing.position);
    else v.copy(g.g.position);
    return v;
}
function knockOut(g, E) {
    g.ko = true;
    st.stats.ko++;
    const target = g.kind === 'kid' ? g.head : g.kind === 'mama' ? g.standing : g.g;
    if (g.kind === 'kid') { g.eyesOpen.visible = false; g.eyesClosed.visible = true; g.head.rotation.set(0, 0, 0.5); g.head.position.y = g.headY; }
    else if (target) { target.rotation.set(0, target.rotation.y, Math.PI / 2); target.position.y = g.kind === 'dog' ? 0.25 : 0.3; }
    if (g.kind === 'dog') { const u = g.g.userData; u.body.position.y = 0; u.eyes.scale.y = 0.15; }
    if (g.kind === 'dog') { g.ring.visible = false; }
    if (g.kind === 'mama') st.noise = 0;
    // 頭の上をくるくる回る星
    const ring = new THREE.Group();
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), M('#FFD23F', { emissive: '#FFB000', emissiveIntensity: 0.6 })); s.position.set(Math.cos(i * 1.57) * 0.5, 0, Math.sin(i * 1.57) * 0.5); ring.add(s); }
    const wp = new THREE.Vector3(); (target || g.g).getWorldPosition(wp);
    ring.position.set(wp.x, g.kind === 'kid' ? 1.6 : g.kind === 'dog' ? 1.0 : 1.2, wp.z);
    world.add(ring);
    stars.push(ring);
    setLabel(g.label, '', '');
    $('b-msg').textContent = E.ko;
    sfx('ko');
    setTimeout(() => {
        $('battle').hidden = true;
        $('hud').classList.remove('is-battle');
        st.mode = 'play';
        st.inv = 2;
    }, 1100);
}
let stars = [];

// ================= 効果音 =================
let actx = null, soundOn = true;
function sfx(kind) {
    if (!soundOn) return;
    try {
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        const now = actx.currentTime;
        const N = {
            alert: [[880, 0, 0.08, 'square'], [660, 0.09, 0.1, 'square']], creak: [[140, 0, 0.18, 'sawtooth']],
            ouch: [[600, 0, 0.06, 'square'], [300, 0.06, 0.2, 'sawtooth']], good: [[784, 0, 0.08, 'square'], [1046, 0.08, 0.12, 'square']],
            clear: [[523, 0, 0.1, 'square'], [659, 0.1, 0.1, 'square'], [784, 0.2, 0.1, 'square'], [1046, 0.3, 0.25, 'square']],
            hit: [[220, 0, 0.08, 'square'], [440, 0.05, 0.1, 'square']], crit: [[330, 0, 0.06, 'square'], [660, 0.06, 0.08, 'square'], [990, 0.12, 0.14, 'square']],
            bad: [[180, 0, 0.18, 'sawtooth'], [110, 0.14, 0.25, 'sawtooth']], ko: [[988, 0, 0.08, 'triangle'], [784, 0.1, 0.08, 'triangle'], [523, 0.2, 0.3, 'triangle']]
        }[kind];
        for (const [f, at, dur, type] of N) {
            const o = actx.createOscillator(), gg = actx.createGain();
            o.type = type; o.frequency.value = f;
            gg.gain.setValueAtTime(0.07, now + at); gg.gain.exponentialRampToValueAtTime(0.001, now + at + dur);
            o.connect(gg).connect(actx.destination); o.start(now + at); o.stop(now + at + dur + 0.02);
        }
    } catch (e) { /* 音が出せない環境では無視 */ }
}
$('btn-sound').addEventListener('click', () => { soundOn = !soundOn; $('btn-sound').textContent = soundOn ? '音 ON' : '音 OFF'; });

// ================= HUD・演出 =================
function updateHud() {
    $('hud-house').textContent = (st.level + 1) + ' / ' + LEVELS.length + '軒目';
    $('hud-hp').textContent = '♥'.repeat(Math.max(0, st.hp)) + '♡'.repeat(MAX_HP - Math.max(0, st.hp));
}
function flash(color) {
    const f = $('flash'); f.style.background = color; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
let shake = 0;

// ================= カメラ =================
// 遊んでいる間はサンタの後ろ斜め上から追う（TPS）。家のはじめは全体を見せる
let aspect = 1;
let camYaw = Math.PI / 2;
const camPos = new THREE.Vector3(HOUSE_W / 2, 16, HOUSE_D + 10), camLook = new THREE.Vector3(HOUSE_W / 2, 0, HOUSE_D / 2);
const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? 62 : 45;
    camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
function overview() {
    const cx = HOUSE_W / 2, cz = HOUSE_D / 2;
    if (aspect >= 1.15) {
        const fit = Math.max(1, 1.62 / aspect);
        wantPos.set(cx, 18.5 * fit, cz - 0.4 + 10.5 * fit); wantLook.set(cx, 0, cz - 0.4);
    } else {
        // 縦長は家を90度回して（長い辺を縦に）見せる
        const fit = Math.max(1, 0.56 / aspect);
        wantPos.set(cx - 7.5 * fit, 22.5 * fit, cz); wantLook.set(cx, 0, cz);
    }
}
function updateCamera(dt) {
    const p = santa.position;
    const portrait = aspect < 1;
    let rate = 3;
    if (st.camOverride) {
        // 動作確認・宣伝画像用に、カメラ位置を外から決める
        wantPos.set(...st.camOverride.pos); wantLook.set(...st.camOverride.look); rate = 30;
    } else if (st.mode === 'title') {
        const a = st.time * 0.12;
        wantLook.set(HOUSE_W / 2, 0, HOUSE_D / 2);
        wantPos.set(HOUSE_W / 2 + Math.sin(a) * 17, 12, HOUSE_D / 2 + Math.cos(a) * 17);
        rate = 2;
    } else if (st.mode === 'intro') {
        overview();
    } else if (st.mode === 'battle') {
        // 真横から2人をとらえる。下はバトルの操作パネルなので、2人は画面の上半分に
        const ep = battleTarget(battle.g);
        const sep = Math.hypot(ep.x - p.x, ep.z - p.z);
        const yaw = battle.yaw + Math.PI / 2 * (battle.side || 1);
        const dist = Math.max(4.6, sep * 1.3 + 3.2) * (portrait ? 1.35 : 1);
        wantLook.set((p.x + ep.x) / 2, portrait ? -0.4 : 0.1, (p.z + ep.z) / 2);
        wantPos.set(wantLook.x - Math.sin(yaw) * dist, 2.8, wantLook.z - Math.cos(yaw) * dist);
        rate = 5;
    } else {
        // サンタが前に進んでいるときだけ、カメラがゆっくり後ろへ回り込む
        const d = st.lastDir;
        if (st.mode === 'play' && st.moving && d && d.fwd > 0) camYaw += angDiff(camYaw, santa.rotation.y) * Math.min(1, dt * 2.4 * d.fwd);
        const dist = portrait ? 6.4 : 6.0, h = portrait ? 7.2 : 6.2, ahead = portrait ? 1.3 : 1.6;
        const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
        wantLook.set(p.x + fx * ahead, 0.6, p.z + fz * ahead);
        wantPos.set(p.x - fx * dist, h, p.z - fz * dist);
        rate = st.mode === 'play' ? 7 : 3;
    }
    const k = 1 - Math.exp(-dt * rate);
    camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    shake = Math.max(0, shake - dt);
    const sk = shake * 0.5;
    camera.position.set(camPos.x + rand(-sk, sk), camPos.y + rand(-sk, sk), camPos.z);
    camera.lookAt(camLook);
    // カメラとサンタの間の壁は透かす
    const tps = st.mode === 'play' || st.mode === 'battle' || st.mode === 'deliver';
    for (const w of st.walls) {
        const r = w.r;
        const pad = w.pad === undefined ? 0.2 : w.pad;
        const hit = tps && segHitsRect(camPos.x, camPos.z, p.x, p.z, [r[0] - pad, r[1] - pad, r[2] + pad, r[3] + pad]);
        w.fade += ((hit ? 0.22 : 1) - w.fade) * Math.min(1, dt * 8);
        for (const m of w.mats) { m.opacity = w.fade; m.depthWrite = w.fade > 0.95; }
    }
}

// ================= 小さな地図（右上） =================
const mapEl = $('minimap');
const mctx = mapEl.getContext('2d');
const MS = 6, MD = 2; // 1マス=6px、高解像度用に2倍で描く
mapEl.width = HOUSE_W * MS * MD; mapEl.height = HOUSE_D * MS * MD;
const mapBase = document.createElement('canvas');
mapBase.width = mapEl.width; mapBase.height = mapEl.height;
function drawMapBase(lv) {
    const c = mapBase.getContext('2d');
    const u = MS * MD;
    c.clearRect(0, 0, mapBase.width, mapBase.height);
    c.fillStyle = 'rgba(255, 244, 224, 0.9)'; c.fillRect(0, 0, mapBase.width, mapBase.height);
    c.fillStyle = 'rgba(176, 140, 100, 0.55)';
    for (const f of lv.furn) c.fillRect(f.r[0] * u, f.r[1] * u, (f.r[2] - f.r[0]) * u, (f.r[3] - f.r[1]) * u);
    c.fillStyle = '#B98A5E';
    for (const [x, z] of lv.creak) c.fillRect((x - 0.55) * u, (z - 0.55) * u, 1.1 * u, 1.1 * u);
    if (lv.kid) { c.fillStyle = '#FF8FB1'; c.fillRect((lv.kid.bed[0] - 1.2) * u, (lv.kid.bed[1] - 1.8) * u, 2.4 * u, 3.6 * u); }
    if (lv.mama) { c.fillStyle = '#A48CFF'; c.fillRect((lv.mama.bed[0] - 1.6) * u, (lv.mama.bed[1] - 1.8) * u, 3.2 * u, 3.6 * u); }
    c.fillStyle = '#2A2A35';
    for (const w of [[0, 0, HOUSE_W, 0], [0, HOUSE_D, HOUSE_W, HOUSE_D], [0, 0, 0, HOUSE_D], [HOUSE_W, 0, HOUSE_W, HOUSE_D], ...lv.wall]) {
        const r = wallRect(...w);
        c.fillRect(Math.max(0, r[0] * u - 2), Math.max(0, r[1] * u - 2), (r[2] - r[0]) * u + 4, (r[3] - r[1]) * u + 4);
    }
    c.fillStyle = '#2DA66B'; c.beginPath(); c.arc(lv.tree[0] * u, lv.tree[1] * u, 0.9 * u, 0, 7); c.fill();
    c.fillStyle = '#FFC82E'; c.beginPath(); c.arc(lv.tree[0] * u, lv.tree[1] * u, 0.4 * u, 0, 7); c.fill();
}
function drawMap() {
    const c = mctx, u = MS * MD;
    c.clearRect(0, 0, mapEl.width, mapEl.height);
    c.drawImage(mapBase, 0, 0);
    const dot = (x, z, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x * u, z * u, r, 0, 7); c.fill(); };
    for (const t of st.toys) if (!t.hit) dot(t.x, t.z, 4, '#3D7BFF');
    if (st.cookie) dot(st.cookie.x, st.cookie.z, 5, '#C0803F');
    for (const g of st.guards) {
        if (g.kind === 'papa') {
            const p = g.g.position;
            if (!g.ko) {
                c.fillStyle = g.alert > 0.25 ? 'rgba(255,90,80,0.45)' : 'rgba(255,214,60,0.5)';
                c.beginPath(); c.moveTo(p.x * u, p.z * u); c.arc(p.x * u, p.z * u, CONE_LEN * u, g.dir - CONE_ANG, g.dir + CONE_ANG); c.closePath(); c.fill();
            }
            dot(p.x, p.z, 6, g.ko ? '#999' : '#4F79C9');
        } else if (g.kind === 'dog') {
            const p = g.g.position;
            if (!g.ko) { c.fillStyle = g.state === 'awake' ? 'rgba(255,59,92,0.35)' : 'rgba(255,59,92,0.15)'; c.beginPath(); c.arc(p.x * u, p.z * u, (g.state === 'awake' ? 3.2 : 1.3) * u, 0, 7); c.fill(); }
            dot(p.x, p.z, 5, g.ko ? '#999' : '#D9A066');
        } else if (g.kind === 'kid' && !g.ko && g.state !== 'sleep') {
            const p = g.g.position;
            c.strokeStyle = g.state === 'watch' ? '#FF3B5C' : '#FFC82E'; c.lineWidth = 4;
            c.beginPath(); c.arc(p.x * u, (p.z - 1) * u, (1 + Math.sin(st.time * 10) * 0.2) * u, 0, 7); c.stroke();
        }
    }
    // サンタ（向きつきの三角）
    const sp = santa.position, a = santa.rotation.y;
    const fx = Math.sin(a), fz = Math.cos(a);
    c.fillStyle = '#E53946'; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo((sp.x + fx * 0.75) * u, (sp.z + fz * 0.75) * u);
    c.lineTo((sp.x - fx * 0.45 + fz * 0.5) * u, (sp.z - fz * 0.45 - fx * 0.5) * u);
    c.lineTo((sp.x - fx * 0.45 - fz * 0.5) * u, (sp.z - fz * 0.45 + fx * 0.5) * u);
    c.closePath(); c.fill(); c.stroke();
}

// ================= ループ =================
let last = performance.now();
function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    st.time += dt;
    if (st.inv > 0) st.inv -= dt;
    if (st.placing > 0) st.placing -= dt;
    if (world) {
        if (st.mode === 'play') {
            st.noise = Math.max(0, st.noise - dt * 5);
            for (const g of st.guards) {
                if (g.kind === 'kid') updateKid(g, dt);
                else if (g.kind === 'dog') updateDog(g, dt);
                else if (g.kind === 'papa') updatePapa(g, dt);
            }
        } else if (st.mode === 'battle') {
            battle.cur += battle.v * dt * (battle.lock ? 0 : 1);
            if (battle.cur > 1) { battle.cur = 1; battle.v = -Math.abs(battle.v); }
            if (battle.cur < 0) { battle.cur = 0; battle.v = Math.abs(battle.v); }
            $('b-cursor').style.left = battle.cur * 100 + '%';
        }
        updateSanta(dt);
        for (const s of stars) s.rotation.y += dt * 4;
        if (st.tree) { st.tree.ring.material.opacity = 0.5 + Math.sin(st.time * 4) * 0.3; }
        // 暖炉の火とツリーの電球
        st.flames.forEach((f, i) => f.scale.set(1, 0.85 + Math.sin(st.time * (11 + i * 3) + i) * 0.15, 1));
        if (st.fireLight) st.fireLight.intensity = 5 + Math.sin(st.time * 13) * 0.8 + Math.sin(st.time * 7.3) * 0.6;
        st.twinkle.forEach((o, i) => { o.material.emissiveIntensity = 1.2 + Math.sin(st.time * 2.5 + i * 1.7) * 1.0; });
        $('noise-bar').style.width = st.noise + '%';
        updateCamera(dt);
        if (st.mode !== 'title') drawMap();
    }
    renderer.render(scene, camera);
    updateLabels();
    requestAnimationFrame(frame);
}

// ================= 画面遷移 =================
function startLevel(i) {
    st.level = i;
    stars = [];
    buildLevel(i);
    updateHud();
    st.mode = 'intro';
    santaPose = 0;
    $('intro-name').textContent = LEVELS[i].name;
    $('intro-hint').innerHTML = LEVELS[i].hint;
    $('intro').hidden = false;
}
$('btn-go').addEventListener('click', () => { $('intro').hidden = true; st.mode = 'play'; camYaw = santa.rotation.y; });

function startGame() {
    st.hp = MAX_HP;
    st.stats = { delivered: 0, spotted: 0, ko: 0, cookies: 0, toys: 0, lost: false };
    $('scr-title').hidden = true; $('scr-over').hidden = true; $('hud').hidden = false;
    PK.track('game_start', { game: SLUG });
    startLevel(dbg.has('level') ? clamp(Number(dbg.get('level')) - 1, 0, LEVELS.length - 1) : 0);
}
function finish(lost) {
    st.mode = 'over';
    st.stats.lost = lost;
    const T = TYPESDATA.judge(st.stats);
    const s = st.stats;
    $('o-head').textContent = lost ? '通報されました…' : 'ひと晩の配達、完了！';
    $('o-type').textContent = T.title;
    $('o-type').style.color = T.color;
    $('o-lead').textContent = T.lead;
    $('o-stats').innerHTML =
        '<div><dt>配達</dt><dd>' + s.delivered + ' / ' + LEVELS.length + '軒</dd></div>' +
        '<div><dt>見つかった</dt><dd>' + s.spotted + '回</dd></div>' +
        '<div><dt>気絶させた</dt><dd>' + s.ko + '人</dd></div>' +
        '<div><dt>クッキー</dt><dd>' + s.cookies + '枚</dd></div>';
    st.lastType = T;
    setTimeout(() => { $('hud').hidden = true; $('scr-over').hidden = false; }, lost ? 600 : 200);
    PK.track('game_result', { game: SLUG, type: T.id, delivered: s.delivered, ko: s.ko });
}
$('btn-start').addEventListener('click', startGame);
$('btn-retry').addEventListener('click', () => { PK.track('retry', { game: SLUG }); startGame(); });
$('btn-share').addEventListener('click', () => {
    const T = st.lastType, s = st.stats;
    PK.shareX({
        text: '【しのび足サンタ】\n' + s.delivered + '/' + LEVELS.length + '軒に配達、気絶させたのは' + s.ko + '人。\n判定：「' + T.title + '」\n#しのび足サンタ #ピクタフ',
        url: BASE + 'r/' + T.id + '/', game: SLUG, result: T.id
    });
});

PK.mountMore($('more'), SLUG);
resize();
st.mode = 'title';
requestAnimationFrame(frame);
// モデルを読み込んでから、タイトル画面の背景に1軒目を出す
const startBtn = $('btn-start');
startBtn.disabled = true;
startBtn.textContent = '読み込み中…';
modelsReady.then(() => {
    buildLevel(0);
    startBtn.disabled = false;
    startBtn.textContent = '▶ スタート';
    if (dbg.has('autostart')) startGame();
}).catch((e) => {
    startBtn.textContent = '読み込みに失敗しました（再読み込みしてください）';
    console.error(e);
});

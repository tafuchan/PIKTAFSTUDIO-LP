/* ホラー耐性チェック - ゲーム本体（tools/build-horror.js で game.js に束ねる）
   一人称の3D迷路。化け物から逃げて、オルゴールの鳴る出口を目指す。
   逃げきれたかに加えて「怖いときにどう動いたか」（固まった時間・行き止まり・振り返り）を測る */
import {
    WebGLRenderer, Scene, PerspectiveCamera, Color, FogExp2, AmbientLight, SpotLight, PointLight, Object3D,
    BoxGeometry, PlaneGeometry, CapsuleGeometry, SphereGeometry, Mesh, Group, InstancedMesh, MeshStandardMaterial,
    MeshBasicMaterial, CanvasTexture, RepeatWrapping, SRGBColorSpace, ACESFilmicToneMapping, MathUtils, Vector3, Matrix4,
    AnimationMixer, LoopOnce
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import TYPESDATA from '../types.js';

const L = window.PK_TEXT, t = PK.t; // 文言は i18n/<言語>.js

const SLUG = 'horror-check';
const BASE = PK.pageUrl('/play/' + SLUG + '/');
const N = 8;              // 迷路のマス数（N x N の部屋）
const G = N * 2 + 1;      // 壁も含めたタイル数
const T = 2.2;            // 1タイルの大きさ（m）
const H = 2.8;            // 天井の高さ
const EYE = 1.6;
const R = 0.3;            // プレイヤーの太さ
const WALK = 2.2, RUN = 4.0;
const M_WANDER = 1.4, M_HUNT = 3.0;

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const dbg = new URLSearchParams(location.search);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ================= 描画の準備 =================
const canvas = $('stage');
let renderer;
try { renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); }
catch (e) { // 3Dを出せないブラウザでは、理由を書いて止まる（ページのほかの部分は使える）
    $('btn-start').disabled = true; document.querySelector('#scr-title .lead').textContent = L.noWebgl;
    document.querySelectorAll('#scr-title .rules, #scr-title .note').forEach((n) => n.remove());
    throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new Scene();
scene.background = new Color('#06070A');
scene.fog = new FogExp2('#06070A', 0.06);
const camera = new PerspectiveCamera(70, 1, 0.05, 60);
camera.rotation.order = 'YXZ';
scene.add(camera);
const ambient = new AmbientLight('#3A4466', 0.16);
scene.add(ambient);
// 懐中電灯
const torch = new SpotLight('#FFE7C2', 60, 26, 0.6, 0.5, 1.5);
torch.position.set(0.15, -0.15, 0);
torch.target.position.set(0, -0.35, -3);
camera.add(torch, torch.target);
// 足もとがうっすら見える程度の明かり
const glow = new PointLight('#9AA6C8', 0.6, 3.5, 2);
camera.add(glow);

// ---------- 手描きテクスチャ ----------
function tex(draw, rx, ry) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    draw(c.getContext('2d'));
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
    return t;
}
function stains(x, n, col) {
    for (let i = 0; i < n; i++) {
        const cx = Math.random() * 512, cy = Math.random() * 512, r = rand(20, 90);
        const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
}
const wallTex = tex((x) => {
    x.fillStyle = '#7A7263'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(60,52,40,0.18)' : 'rgba(150,140,120,0.08)'; x.fillRect(i * 32, 0, 32, 512); }
    stains(x, 26, 'rgba(70,52,30,0.35)');
    stains(x, 8, 'rgba(30,36,24,0.4)');
    // 下から上がってくる黒ずみ
    const g = x.createLinearGradient(0, 512, 0, 300); g.addColorStop(0, 'rgba(20,16,12,0.7)'); g.addColorStop(1, 'rgba(20,16,12,0)');
    x.fillStyle = g; x.fillRect(0, 300, 512, 212);
    x.fillStyle = '#2E2820'; x.fillRect(0, 486, 512, 26);
    x.strokeStyle = 'rgba(25,20,15,0.5)'; x.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { x.beginPath(); let px = Math.random() * 512, py = Math.random() * 300; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rand(-25, 25); py += rand(8, 30); x.lineTo(px, py); } x.stroke(); }
}, 1, 1);
const floorTex = tex((x) => {
    x.fillStyle = '#3A3630'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { x.fillStyle = (i + k) % 2 ? '#423D35' : '#35312B'; x.fillRect(i * 128 + 2, k * 128 + 2, 124, 124); }
    stains(x, 30, 'rgba(15,12,8,0.45)');
    stains(x, 6, 'rgba(60,20,15,0.25)');
}, G * T / 4, G * T / 4);
const ceilTex = tex((x) => {
    x.fillStyle = '#2A2A2C'; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = '#1A1A1C'; x.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, 512); x.moveTo(0, i * 128); x.lineTo(512, i * 128); x.stroke(); }
    stains(x, 16, 'rgba(60,45,25,0.4)');
}, G * T / 4, G * T / 4);
const wallMat = new MeshStandardMaterial({ map: wallTex, roughness: 0.92 });
const floorMat = new MeshStandardMaterial({ map: floorTex, roughness: 0.8 });
const ceilMat = new MeshStandardMaterial({ map: ceilTex, roughness: 1 });

// ================= 迷路 =================
let grid = [];            // grid[z][x] = 1 壁 / 0 通路
let start = [1, 1], exit = [1, 1];
let distExit = [];        // 出口までの道のり（タイル数）
let world = null;
const idx = (x, z) => z * G + x;
const isWallT = (x, z) => x < 0 || z < 0 || x >= G || z >= G || grid[z][x] === 1;
const tileOf = (p) => [Math.round(p.x / T), Math.round(p.z / T)];
const isWallP = (x, z) => isWallT(Math.round(x / T), Math.round(z / T));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function bfs(from) {
    const d = new Array(G * G).fill(-1), prev = new Array(G * G).fill(-1);
    const q = [from]; d[idx(...from)] = 0;
    for (let h = 0; h < q.length; h++) {
        const [x, z] = q[h];
        for (const [dx, dz] of DIRS) {
            const nx = x + dx, nz = z + dz;
            if (isWallT(nx, nz) || d[idx(nx, nz)] >= 0) continue;
            d[idx(nx, nz)] = d[idx(x, z)] + 1; prev[idx(nx, nz)] = idx(x, z); q.push([nx, nz]);
        }
    }
    return { d, prev };
}
function pathTo(from, to) {
    const { prev, d } = bfs(from);
    if (d[idx(...to)] < 0) return [];
    const path = []; let k = idx(...to);
    while (k !== idx(...from)) { path.push([k % G, Math.floor(k / G)]); k = prev[k]; }
    return path.reverse();
}
function openNeighbors(x, z) { let n = 0; for (const [dx, dz] of DIRS) if (!isWallT(x + dx, z + dz)) n++; return n; }

function makeMaze() {
    grid = Array.from({ length: G }, () => new Array(G).fill(1));
    const seen = Array.from({ length: N }, () => new Array(N).fill(false));
    const stack = [[0, 0]]; seen[0][0] = true; grid[1][1] = 0;
    while (stack.length) {
        const [cx, cz] = stack[stack.length - 1];
        const opts = DIRS.filter(([dx, dz]) => { const nx = cx + dx, nz = cz + dz; return nx >= 0 && nz >= 0 && nx < N && nz < N && !seen[nz][nx]; });
        if (!opts.length) { stack.pop(); continue; }
        const [dx, dz] = opts[Math.floor(Math.random() * opts.length)];
        const nx = cx + dx, nz = cz + dz;
        seen[nz][nx] = true;
        grid[cz * 2 + 1 + dz][cx * 2 + 1 + dx] = 0;
        grid[nz * 2 + 1][nx * 2 + 1] = 0;
        stack.push([nx, nz]);
    }
    // ぐるっと回れる道を少し足す（追いかけっこで逃げ道ができるように）
    let loops = Math.round(N * N * 0.12);
    for (let tries = 0; loops > 0 && tries < 500; tries++) {
        const x = 1 + Math.floor(Math.random() * (G - 2)), z = 1 + Math.floor(Math.random() * (G - 2));
        if (grid[z][x] !== 1 || (x % 2) === (z % 2)) continue;
        const horiz = x % 2 === 0; // 左右の部屋をつなぐ壁
        if (horiz ? (grid[z][x - 1] || grid[z][x + 1]) : (grid[z - 1][x] || grid[z + 1][x])) continue;
        grid[z][x] = 0; loops--;
    }
    start = [1, 1];
    const d0 = bfs(start).d;
    let best = 0;
    for (let z = 1; z < G; z += 2) for (let x = 1; x < G; x += 2) if (d0[idx(x, z)] > best) { best = d0[idx(x, z)]; exit = [x, z]; }
    distExit = bfs(exit).d;
}

function buildWorld() {
    if (world) scene.remove(world);
    world = new Group(); scene.add(world);
    let n = 0;
    for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (grid[z][x]) n++;
    const walls = new InstancedMesh(new BoxGeometry(T, H, T), wallMat, n);
    const m = new Matrix4(); let k = 0;
    for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (grid[z][x]) { m.makeTranslation(x * T, H / 2, z * T); walls.setMatrixAt(k++, m); }
    world.add(walls);
    const size = G * T;
    const floor = new Mesh(new PlaneGeometry(size, size), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(size / 2 - T / 2, 0, size / 2 - T / 2); world.add(floor);
    const ceil = new Mesh(new PlaneGeometry(size, size), ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(size / 2 - T / 2, H, size / 2 - T / 2); world.add(ceil);
    // 出口：緑の光と「EXIT」
    const ex = new Group(); ex.position.set(exit[0] * T, 0, exit[1] * T); world.add(ex);
    const exLight = new PointLight('#6CFF9A', 6, 9, 1.8); exLight.position.y = 2.2; ex.add(exLight);
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 96;
    const sx = sc.getContext('2d'); sx.fillStyle = '#0E9A4A'; sx.fillRect(0, 0, 256, 96);
    sx.fillStyle = '#EFFFF4'; sx.font = 'bold 60px sans-serif'; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText('EXIT', 128, 52);
    const st2 = new CanvasTexture(sc); st2.colorSpace = SRGBColorSpace;
    const sign = new Mesh(new BoxGeometry(0.9, 0.34, 0.05), new MeshBasicMaterial({ map: st2 }));
    sign.position.y = 2.45; ex.add(sign);
    // 看板は通路の向きに合わせて立てる
    const open = DIRS.find(([dx, dz]) => !isWallT(exit[0] + dx, exit[1] + dz)) || [1, 0];
    sign.rotation.y = Math.atan2(open[0], open[1]);
    sign.position.x = -open[0] * 0.9; sign.position.z = -open[1] * 0.9;
    const door = new Mesh(new PlaneGeometry(1.3, 2.2), new MeshBasicMaterial({ color: '#D8FFE6' }));
    door.position.set(-open[0] * 1.08, 1.1, -open[1] * 1.08); door.rotation.y = sign.rotation.y; ex.add(door);
    // 化け物
    world.add(monster.g);
}

// ================= 化け物：ケイビイン（懐中電灯を持ったマネキンの警備員） =================
// モデルは m/keibiin.glb（idle / walk / attack の動きつき）。読み込むまでは「はじめる」を押せない
const M_STRIDE = 1.44;   // 歩きの動き1回分で進む距離（m）
function makeMonster() {
    const g = new Group();
    // 手に持った懐中電灯の光。廊下の奥から光が近づいてくるのが見える
    const beam = new SpotLight('#FFE2B0', 30, 15, 0.42, 0.55, 1.6);
    const aim = new Object3D(); scene.add(beam, aim); beam.target = aim;
    return { g, beam, aim, hand: null, mixer: null, acts: {}, cur: null, state: 'wait', t: 0, path: [], target: null, last: null, speed: 0, step: 0, repath: 0 };
}
function loadMonster() {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    return new Promise((ok, ng) => loader.load('/play/horror-check/m/keibiin.glb', (gl) => {
        const M = monster, o = gl.scene;
        o.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
        M.g.add(o);
        M.hand = o.getObjectByName('DEF-handR') || o.getObjectByName('DEF-hand.R');
        M.mixer = new AnimationMixer(o);
        for (const c of gl.animations) M.acts[c.name] = M.mixer.clipAction(c);
        playM('idle', 0);
        ok();
    }, undefined, ng));
}
function playM(name, fade = 0.25) {
    const M = monster, a = M.acts[name];
    if (!a || M.cur === a) return;
    a.reset().fadeIn(fade).play();
    if (name === 'attack') { a.setLoop(LoopOnce); a.clampWhenFinished = true; }
    if (M.cur) M.cur.fadeOut(fade);
    M.cur = a;
}
const monster = makeMonster();

// ================= 状態 =================
const st = {
    mode: 'title', time: 0, stamina: 100, running: false, yaw: 0, pitch: 0,
    stats: null, lastTile: '', near: false, wasClose: false, yawHist: [], panicCool: 0, flick: 1, flickLen: 0
};
window.__horror = st; // 動作確認用
st.info = () => renderer.info.render;
const pos = new Vector3();

function newGame() {
    makeMaze();
    buildWorld();
    pos.set(start[0] * T, 0, start[1] * T);
    // 最初に開いている方向を向く
    const d = DIRS.find(([dx, dz]) => !isWallT(start[0] + dx, start[1] + dz));
    st.yaw = Math.atan2(-d[0], -d[1]); st.pitch = 0;
    st.stamina = 100; st.time = 0; st.lastTile = ''; st.wasClose = false; st.yawHist = [];
    st.stats = { escaped: false, time: 0, freeze: 0, deadEnds: 0, runTime: 0, moveTime: 0, runRatio: 0, closeCalls: 0, progress: 0, panic: 0 };
    // 化け物は、出口までのいちばん短い道から離れた、遠いところから
    const ds = bfs(start).d;
    const route = [start, ...pathTo(start, exit)];
    const offRoute = (x, z) => Math.min(...route.map(([rx, rz]) => Math.abs(rx - x) + Math.abs(rz - z)));
    let cands = [];
    for (let z = 1; z < G; z += 2) for (let x = 1; x < G; x += 2) if (ds[idx(x, z)] >= 14 && !(x === exit[0] && z === exit[1])) cands.push([x, z, offRoute(x, z)]);
    cands.sort((a, b) => b[2] - a[2]);
    cands = cands.slice(0, Math.max(2, Math.ceil(cands.length / 3)));
    const c = cands[Math.floor(Math.random() * cands.length)] || [G - 2, 1];
    Object.assign(monster, { state: 'wait', t: dbg.has('nomonster') ? 1e9 : 12, path: [], target: null, last: null, speed: 0, repath: 0 });
    monster.g.position.set(c[0] * T, 0, c[1] * T);
}

// 動作確認・宣伝画像用：いちばん長いまっすぐな廊下の端から、奥を向く
st.shot = (monsterAhead) => {
    let best = null;
    for (let z = 1; z < G; z++) for (let x = 1; x < G; x++) {
        if (isWallT(x, z)) continue;
        for (const [dx, dz] of DIRS) {
            if (!isWallT(x - dx, z - dz)) continue;
            let n = 0; while (!isWallT(x + dx * (n + 1), z + dz * (n + 1))) n++;
            if (!best || n > best.n) best = { x, z, dx, dz, n };
        }
    }
    pos.set(best.x * T, 0, best.z * T);
    st.yaw = Math.atan2(-best.dx, -best.dz); st.pitch = -0.04;
    if (monsterAhead) { monster.g.position.set((best.x + best.dx * monsterAhead) * T, 0, (best.z + best.dz * monsterAhead) * T); monster.g.rotation.y = Math.atan2(-best.dx, -best.dz); monster.t = 1e9; monster.state = 'wait'; animMonster(0, 0); }
    return best;
};
st.exitTile = () => exit; st.tile = () => tileOf(pos); st.grid = () => grid;
st.pathToExit = () => pathTo(tileOf(pos), exit).map(([x, z]) => [x * T, z * T]);
st.ppos = () => [pos.x, pos.z];
st.mpos = () => [monster.g.position.x, monster.g.position.z, monster.state];

// ================= 入力 =================
const keys = new Set();
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const look = { id: null, x: 0, y: 0 };
const STICK_R = 56;
const stickEl = $('stick'), knobEl = $('stick-knob');
const frameEl = $('frame');
function rel(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width]; }
canvas.addEventListener('pointerdown', (e) => {
    if (st.mode !== 'play') return;
    const [x, y, w] = rel(e);
    // タッチの左半分は移動スティック、右半分と、マウスは見回し
    if (e.pointerType === 'touch' && x < w / 2 && stick.id === null) {
        Object.assign(stick, { id: e.pointerId, ox: x, oy: y, x: 0, y: 0 });
        stickEl.style.transform = `translate(${x}px, ${y}px)`; knobEl.style.transform = 'translate(0px, 0px)'; stickEl.hidden = false;
    } else if (look.id === null) {
        Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
    } else return;
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
        const [x, y] = rel(e);
        let dx = x - stick.ox, dy = y - stick.oy;
        const l = Math.hypot(dx, dy);
        if (l > STICK_R) { dx *= STICK_R / l; dy *= STICK_R / l; }
        stick.x = dx / STICK_R; stick.y = dy / STICK_R;
        knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    } else if (e.pointerId === look.id) {
        const k = e.pointerType === 'touch' ? 0.006 : 0.0045;
        st.yaw -= (e.clientX - look.x) * k;
        st.pitch = clamp(st.pitch - (e.clientY - look.y) * k, -1.0, 0.8);
        look.x = e.clientX; look.y = e.clientY;
    }
});
const up = (e) => {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; }
    if (e.pointerId === look.id) look.id = null;
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyE'];
window.addEventListener('keydown', (e) => { if (KEYS.includes(e.code)) { keys.add(e.code); if (st.mode === 'play') e.preventDefault(); } });
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); stick.id = look.id = null; stick.x = stick.y = 0; stickEl.hidden = true; });
// 走るボタン（スマホ）
const runBtn = $('btn-run');
let runHeld = false;
runBtn.addEventListener('pointerdown', (e) => { runHeld = true; runBtn.classList.add('on'); runBtn.setPointerCapture(e.pointerId); e.preventDefault(); });
const runUp = () => { runHeld = false; runBtn.classList.remove('on'); };
runBtn.addEventListener('pointerup', runUp); runBtn.addEventListener('pointercancel', runUp); runBtn.addEventListener('lostpointercapture', runUp);

// 入力 → { f: 前後, s: 左右, run }
function readInput(dt) {
    if (keys.has('ArrowLeft') || keys.has('KeyQ')) st.yaw += dt * 2.4;
    if (keys.has('ArrowRight') || keys.has('KeyE')) st.yaw -= dt * 2.4;
    if (st.debugMove) return st.debugMove;
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyA')) s -= 1;
    if (keys.has('KeyD')) s += 1;
    if (!f && !s && stick.id !== null) { f = -stick.y; s = stick.x; }
    const l = Math.hypot(f, s);
    if (l < 0.18) return null;
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || runHeld || (stick.id !== null && l > 0.95);
    if (l > 1) { f /= l; s /= l; }
    return { f, s, run };
}

// ================= 当たり判定・見通し =================
function collide(p, r) {
    const [tx, tz] = tileOf(p);
    for (let z = tz - 1; z <= tz + 1; z++) for (let x = tx - 1; x <= tx + 1; x++) {
        if (!isWallT(x, z)) continue;
        const cx = clamp(p.x, x * T - T / 2, x * T + T / 2), cz = clamp(p.z, z * T - T / 2, z * T + T / 2);
        const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
        if (d < r && d > 1e-6) { p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; }
    }
}
function lineOfSight(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.3);
    for (let i = 1; i < n; i++) { const t = i / n; if (isWallP(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; }
    return true;
}

// ================= プレイヤー =================
let bob = 0;
function updatePlayer(dt) {
    const inp = st.mode === 'play' ? readInput(dt) : null;
    let moving = false;
    st.running = false;
    if (inp) {
        const canRun = inp.run && st.stamina > (st.tired ? 30 : 1) && inp.f > 0.2;
        if (st.stamina <= 1) st.tired = true;
        if (st.stamina > 30) st.tired = false;
        st.running = canRun;
        const sp = (canRun ? RUN : WALK) * (inp.f < 0 ? 0.7 : 1);
        const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);
        const rx = -fz, rz = fx;
        const before = pos.clone();
        pos.x += (fx * inp.f + rx * inp.s) * sp * dt;
        pos.z += (fz * inp.f + rz * inp.s) * sp * dt;
        collide(pos, R);
        moving = pos.distanceTo(before) > sp * dt * 0.2;
    }
    st.stamina = clamp(st.stamina + (st.running ? -26 : 14) * dt, 0, 100);
    st.moving = moving;
    bob += dt * (moving ? (st.running ? 13 : 8) : 0);
    const bobY = moving ? Math.sin(bob) * (st.running ? 0.06 : 0.03) : 0;
    camera.position.set(pos.x, EYE + bobY, pos.z);
    camera.rotation.set(st.pitch, st.yaw, 0);
    // 計測
    if (st.mode !== 'play') return;
    const s = st.stats;
    s.time += dt;
    if (moving) { s.moveTime += dt; if (st.running) s.runTime += dt; }
    const md = monsterDist();
    if (!moving && (monster.state === 'hunt' || md < 9)) s.freeze += dt;
    // 素早い振り返り（0.5秒で140度以上）
    st.yawHist.push([st.time, st.yaw]);
    while (st.yawHist.length && st.time - st.yawHist[0][0] > 0.5) st.yawHist.shift();
    st.panicCool -= dt;
    if (st.panicCool <= 0 && st.yawHist.length > 1 && Math.abs(angDiff(st.yawHist[0][1], st.yaw)) > 2.4) { s.panic++; st.panicCool = 1.2; }
    // 行き止まりに入った回数
    const [tx, tz] = tileOf(pos);
    const key = tx + ',' + tz;
    if (key !== st.lastTile) {
        st.lastTile = key;
        if (!(tx === start[0] && tz === start[1]) && !(tx === exit[0] && tz === exit[1]) && openNeighbors(tx, tz) === 1) s.deadEnds++;
    }
    s.progress = Math.max(s.progress, 1 - (distExit[idx(tx, tz)] || 0) / distExit[idx(...start)]);
    // 間一髪
    if (md < 3) st.wasClose = true;
    if (st.wasClose && md > 10) { st.wasClose = false; s.closeCalls++; }
    if (tx === exit[0] && tz === exit[1]) finish(true);
}

// ================= 化け物の動き =================
function monsterDist() { return Math.hypot(monster.g.position.x - pos.x, monster.g.position.z - pos.z); }
function notices() {
    const mp = monster.g.position;
    const d = monsterDist();
    // 見える（まっすぐ見通せて、近い）
    if (d < 9 && lineOfSight(mp, pos)) return true;
    // 聞こえる（走る足音は遠くまで）
    const steps = pathLen(tileOf(mp), tileOf(pos));
    if (st.running && steps <= 7) return true;
    if (st.moving && steps <= 2) return true;
    return false;
}
let pathCache = null;
function pathLen(a, b) {
    if (!pathCache || pathCache.key !== a.join()) pathCache = { key: a.join(), d: bfs(a).d };
    return pathCache.d[idx(...b)];
}
function updateMonster(dt) {
    const M = monster, mp = M.g.position;
    if (st.mode !== 'play') { if (M.state === 'caught' && M.mixer) { const dx = pos.x - mp.x, dz = pos.z - mp.z; M.g.rotation.y = Math.atan2(dx, dz); } animMonster(dt, 0); return; }
    M.t -= dt;
    M.repath -= dt;
    if (M.state === 'wait') { if (M.t <= 0) { M.state = 'wander'; M.path = []; } animMonster(dt, 0); return; }
    const sees = notices();
    if (sees) {
        if (M.state !== 'hunt') { sfx('notice'); M.state = 'hunt'; }
        M.last = tileOf(pos); M.lost = 0;
        if (M.repath <= 0) { M.path = pathTo(tileOf(mp), M.last); M.repath = 0.3; }
    }
    if (M.state === 'hunt') {
        M.speed = M_HUNT + Math.min(0.5, st.stats.time / 240);
        if (!sees) {
            M.lost = (M.lost || 0) + dt;
            if (!M.path.length || M.lost > 7) { M.state = 'search'; M.t = 3; }
        }
    } else if (M.state === 'search') {
        M.speed = 0;
        M.g.rotation.y += dt * 1.5;
        if (M.t <= 0) { M.state = 'wander'; M.path = []; }
    } else {
        M.speed = M_WANDER;
        if (!M.path.length) {
            // ときどきプレイヤーのいるあたりへ寄っていく
            let tgt;
            if (Math.random() < 0.4) {
                const [px, pz] = tileOf(pos);
                const opts = [];
                for (let z = pz - 6; z <= pz + 6; z++) for (let x = px - 6; x <= px + 6; x++) if (!isWallT(x, z)) opts.push([x, z]);
                tgt = opts[Math.floor(Math.random() * opts.length)];
            } else {
                do { tgt = [1 + 2 * Math.floor(Math.random() * N), 1 + 2 * Math.floor(Math.random() * N)]; } while (isWallT(...tgt));
            }
            M.path = pathTo(tileOf(mp), tgt);
        }
    }
    // 道にそって進む
    let moved = 0;
    if (M.speed > 0 && M.path.length) {
        const [nx, nz] = M.path[0];
        const tx = nx * T, tz = nz * T;
        const dx = tx - mp.x, dz = tz - mp.z, d = Math.hypot(dx, dz);
        const step = Math.min(d, M.speed * dt);
        if (d > 0.001) { mp.x += (dx / d) * step; mp.z += (dz / d) * step; moved = step; }
        const want = Math.atan2(dx, dz);
        let a = want - M.g.rotation.y; while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
        M.g.rotation.y += a * Math.min(1, dt * 8);
        if (d < 0.05) M.path.shift();
    }
    animMonster(dt, moved / dt);
    // 足音
    if (moved > 0) {
        M.step += moved;
        const stride = M.state === 'hunt' ? 1.1 : 0.85;
        if (M.step > stride) { M.step = 0; sfx('mstep', M.state === 'hunt' ? 1 : 0.6); }
    }
    if (monsterDist() < 0.85) { M.state = 'caught'; finish(false); }
}
const _hp = new Vector3();
function animMonster(dt, speed) {
    const M = monster;
    if (M.mixer) {
        if (M.state === 'caught') playM('attack', 0.12);
        else if (speed > 0.1) { playM('walk'); M.cur.timeScale = speed / M_STRIDE * M.cur.getClip().duration; }
        else playM('idle');
        M.mixer.update(dt);
    }
    // 懐中電灯：手の位置から、向いている方向の少し下を照らす
    M.g.updateMatrixWorld(true);
    if (M.hand) M.hand.getWorldPosition(_hp); else _hp.copy(M.g.position).setY(1.1);
    M.beam.position.copy(_hp);
    const ry = M.g.rotation.y;
    M.aim.position.set(_hp.x + Math.sin(ry) * 5, 0.2, _hp.z + Math.cos(ry) * 5);
    M.beam.intensity = M.state === 'hunt' ? 38 : 26;
}

// ================= 音（じわ怖：急な大音量は出さない） =================
let actx = null, master = null, soundOn = true;
const AU = {};
function audioStart() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        master = actx.createGain(); master.gain.value = soundOn ? 0.9 : 0; master.connect(actx.destination);
        // 低いうなり
        const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170;
        const dg = actx.createGain(); dg.gain.value = 0.05; lp.connect(dg).connect(master);
        for (const f of [55, 55.6, 82.3]) { const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
        // すきま風
        const nb = noiseBuffer(3);
        const ns = actx.createBufferSource(); ns.buffer = nb; ns.loop = true;
        const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
        const ng = actx.createGain(); ng.gain.value = 0.025; ns.connect(bp).connect(ng).connect(master); ns.start();
        AU.wind = bp;
        // 出口のオルゴール（出口の位置から鳴る）
        AU.box = actx.createPanner(); Object.assign(AU.box, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5, rolloffFactor: 1.1, maxDistance: 80 });
        AU.boxGain = actx.createGain(); AU.boxGain.gain.value = 0.5; AU.box.connect(AU.boxGain).connect(master);
        // 化け物の足音（化け物の位置から鳴る）
        AU.mon = actx.createPanner(); Object.assign(AU.mon, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2, rolloffFactor: 1.4, maxDistance: 60 });
        AU.mon.connect(master);
        // 心臓の音
        AU.heartT = 0; AU.boxT = 0; AU.boxI = 0; AU.ambT = 6;
    } catch (e) { actx = null; }
}
function noiseBuffer(sec) {
    const b = actx.createBuffer(1, actx.sampleRate * sec, actx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}
function setPos(p, x, y, z) {
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
}
function tone(dest, freq, at, dur, type, vol, glide) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, at + dur);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest); o.start(at); o.stop(at + dur + 0.05);
}
function thud(dest, at, vol, cutoff) {
    const s = actx.createBufferSource(); s.buffer = AU.nb || (AU.nb = noiseBuffer(0.4));
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = actx.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
    s.connect(f).connect(g).connect(dest); s.start(at); s.stop(at + 0.3);
}
const MELODY = [76, 79, 83, 81, 79, 76, 74, 76, 71, 74, 76, 0, 79, 78, 76, 0]; // 少し外れたオルゴール
function updateAudio(dt) {
    if (!actx || st.mode === 'title') return;
    const now = actx.currentTime;
    const L = actx.listener;
    const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);
    if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = EYE; L.positionZ.value = pos.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(pos.x, EYE, pos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    setPos(AU.box, exit[0] * T, 1.5, exit[1] * T);
    const mp = monster.g.position; setPos(AU.mon, mp.x, 1, mp.z);
    if (st.mode !== 'play') return;
    // オルゴール
    AU.boxT -= dt;
    if (AU.boxT <= 0) {
        AU.boxT = 0.42;
        const n = MELODY[AU.boxI++ % MELODY.length];
        if (n) { const f = 440 * Math.pow(2, (n - 69) / 12) * (1 + rand(-0.006, 0.006)); tone(AU.box, f, now, 1.1, 'sine', 0.22); tone(AU.box, f * 2, now, 0.5, 'sine', 0.05); }
    }
    // 心臓：化け物が近いほど速く大きく
    const md = monsterDist();
    const fear = clamp(1 - (md - 2) / 14, 0, 1) * (monster.state === 'hunt' ? 1 : 0.7);
    AU.heartT -= dt;
    if (fear > 0.05 && AU.heartT <= 0) {
        AU.heartT = 1.1 - fear * 0.65;
        tone(master, 58, now, 0.16, 'sine', 0.12 + fear * 0.25); tone(master, 52, now + 0.16, 0.18, 'sine', 0.08 + fear * 0.18);
    }
    // ときどき遠くで物音
    AU.ambT -= dt;
    if (AU.ambT <= 0) {
        AU.ambT = rand(9, 20);
        const p = actx.createPanner(); Object.assign(p, { panningModel: 'HRTF', refDistance: 3, rolloffFactor: 1 });
        const a = rand(0, Math.PI * 2); setPos(p, pos.x + Math.sin(a) * 10, 1.5, pos.z + Math.cos(a) * 10); p.connect(master);
        const k = Math.floor(Math.random() * 3);
        if (k === 0) tone(p, rand(300, 420), now, 1.4, 'sawtooth', 0.04, rand(180, 260)); // ドアのきしみ
        else if (k === 1) { thud(p, now, 0.25, 300); thud(p, now + 0.5, 0.15, 260); }      // 何かが落ちる
        else tone(p, rand(800, 1000), now, 2.2, 'sine', 0.015, rand(700, 900));            // 耳鳴りのような音
    }
    if (AU.wind) AU.wind.frequency.value = 380 + Math.sin(st.time * 0.3) * 120;
}
function sfx(kind, v = 1) {
    if (!actx) return;
    const now = actx.currentTime;
    if (kind === 'mstep') { thud(AU.mon, now, 0.5 * v, 220); tone(AU.mon, 48, now, 0.18, 'sine', 0.25 * v); }
    else if (kind === 'notice') { tone(master, 110, now, 1.6, 'sawtooth', 0.035, 82); tone(master, 116.5, now, 1.6, 'sawtooth', 0.03, 87); }
    else if (kind === 'caught') { tone(master, 70, now, 2.4, 'sawtooth', 0.09, 38); thud(master, now + 0.1, 0.4, 160); }
    else if (kind === 'escape') { [72, 76, 79, 84].forEach((n, i) => tone(master, 440 * Math.pow(2, (n - 69) / 12), now + i * 0.14, 0.9, 'sine', 0.16)); }
}
$('btn-sound').addEventListener('click', () => {
    soundOn = !soundOn; $('btn-sound').textContent = soundOn ? L.soundOn : L.soundOff;
    if (master) master.gain.value = soundOn ? 0.9 : 0;
});

// ================= 画面の演出 =================
function updateFx(dt) {
    const md = monsterDist();
    const fear = st.mode === 'play' ? clamp(1 - (md - 2) / 12, 0, 1) : 0;
    $('vignette').style.opacity = String(0.35 + fear * 0.55);
    // 懐中電灯のちらつき（近いほど起きやすい）。激しい点滅にならないよう、1回ずつなめらかに暗くし、次まで0.7秒以上あける
    st.flick += dt;
    if (!CALM && st.flick > st.flickLen + 0.7 && Math.random() < 0.004 + fear * 0.05) { st.flick = 0; st.flickLen = rand(0.25, 0.45); }
    torch.intensity = 60 * (st.flick < st.flickLen ? 1 - 0.6 * Math.sin(Math.PI * st.flick / st.flickLen) : 1);
    $('stamina-bar').style.width = st.stamina + '%';
    $('stamina').classList.toggle('low', !!st.tired);
}

// ================= ループ =================
let aspect = 1, last = performance.now();
function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    aspect = w / h; camera.aspect = aspect; camera.fov = aspect < 1 ? 80 : 70; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
// 説明やほかのゲームを見ていて、画面の外にある間は描かない
let onScreen = true;
new IntersectionObserver((e) => { onScreen = e[e.length - 1].isIntersecting; }).observe(canvas);
function frame(now) {
    if (!onScreen) { last = now; requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (st.mode === 'title') {
        // タイトルの背景：ゆっくり廊下を見回す
        st.yaw += dt * 0.12; camera.position.set(pos.x, EYE, pos.z); camera.rotation.set(-0.05, st.yaw, 0);
        st.time += dt;
    } else {
        if (st.mode === 'play') st.time += dt;
        updatePlayer(dt);
        updateMonster(dt);
    }
    updateFx(dt);
    updateAudio(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
}

// ================= 画面遷移 =================
function startGame() {
    $('frame').classList.add('started'); resize(); $('frame').scrollIntoView({ block: 'start' });   // 言語のお知らせを閉じたあとや、横向きで始めたあとは、高さが変わっている
    audioStart();
    newGame();
    $('scr-title').hidden = true; $('scr-over').hidden = true; $('hud').hidden = false;
    $('fade').classList.remove('on');
    st.mode = 'play';
    const hint = $('hint'); hint.hidden = false; hint.classList.remove('out'); void hint.offsetWidth;
    setTimeout(() => hint.classList.add('out'), 4500);
    PK.track('game_start', { game: SLUG });
}
function finish(escaped) {
    if (st.mode !== 'play') return;
    st.mode = 'over';
    const s = st.stats;
    s.escaped = escaped;
    s.runRatio = s.moveTime > 0 ? s.runTime / s.moveTime : 0;
    s.freeze = Math.round(s.freeze * 10) / 10;
    const T2 = TYPESDATA.judge(s), pct = TYPESDATA.score(s);
    st.lastType = T2; st.lastPct = pct;
    sfx(escaped ? 'escape' : 'caught');
    if (!escaped) {
        // 振り向かせて、ゆっくり暗転
        const mp = monster.g.position;
        st.yaw = Math.atan2(-(mp.x - pos.x), -(mp.z - pos.z)); st.pitch = 0.15;
    }
    $('fade').classList.toggle('green', escaped);
    $('fade').classList.add('on');
    $('o-head').textContent = escaped ? L.escaped : L.caught;
    $('o-pct').textContent = pct;
    $('o-type').textContent = L.types[T2.id].title; $('o-type').style.setProperty('--c', T2.color);
    $('o-lead').textContent = L.types[T2.id].lead;
    $('o-stats').innerHTML =
        [[L.stats.time, t('sec', { n: Math.round(s.time) })], [L.stats.freeze, t('sec', { n: Math.round(s.freeze) })],
            [L.stats.deadEnds, t('times', { n: s.deadEnds })], [L.stats.panic, t('times', { n: s.panic })]]
            .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
    setTimeout(() => { $('hud').hidden = true; $('scr-over').hidden = false; }, escaped ? 1400 : 2600);
    PK.track('game_result', { game: SLUG, result: T2.id, pct, escaped });
}
const btnStart = $('btn-start'), startLabel = btnStart.textContent;
btnStart.disabled = true; btnStart.textContent = L.loading;
st.ready = false;
loadMonster().then(() => { st.ready = true; btnStart.disabled = false; btnStart.textContent = startLabel; if (dbg.has('autostart')) startGame(); })
    .catch(() => { btnStart.disabled = false; btnStart.textContent = startLabel; $('hint').textContent = L.loadError; });
btnStart.addEventListener('click', startGame);
$('btn-retry').addEventListener('click', () => { PK.track('retry', { game: SLUG }); startGame(); });
$('btn-share').addEventListener('click', () => {
    const T2 = st.lastType, s = st.stats;
    PK.shareX({
        text: t('shareText', { pct: st.lastPct, type: L.types[T2.id].title, outcome: s.escaped ? t('shareEscaped', { sec: Math.round(s.time) }) : L.shareCaught }),
        url: BASE + 'r/' + T2.id + '/', game: SLUG, result: T2.id
    });
});

resize();
newGame();
requestAnimationFrame(frame);

/* 注文の多い料理店 - 一人称3D脱出（three.js） */
import * as THREE from 'three';
import { DOORS, ORDERS, CLUES, OPENING, REALIZE, VOICES, RESCUE, EATEN } from './story.js';
import R from '../results.js';

const BASE = 'https://piktaf-studio.com/play/chumon/';
const SLUG = 'chumon';
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PK = window.PK || { track() { }, shareX() { }, mountMore() { }, esc: (x) => String(x) };
const SIGN_FONT = '"Shippori Mincho B1", "Hiragino Mincho ProN", serif';
const UI_FONT = '"M PLUS Rounded 1c", sans-serif';

/* ---------- 基本 ---------- */
const frame = $('frame');
const canvas = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 140);
camera.rotation.order = 'YXZ';

scene.background = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#8E7FE0'); gr.addColorStop(0.55, '#E7A9D3'); gr.addColorStop(1, '#FFD3B5');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog('#EDC3DA', 9, 52);

scene.add(new THREE.HemisphereLight('#FFF4FA', '#A994C8', 1.7));
const sun = new THREE.DirectionalLight('#FFD6B8', 1.3);
sun.position.set(-6, 10, 12);
scene.add(sun);

function resize() {
    const w = frame.clientWidth, h = frame.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 80 : 70;
    camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

/* ---------- テクスチャ ---------- */
function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}
function wrapText(g, text, maxW) {
    const lines = [];
    let cur = '';
    for (const ch of text) {
        if (cur && g.measureText(cur + ch).width > maxW) {
            if ('、。」，,'.includes(ch)) { cur += ch; continue; }
            lines.push(cur); cur = ch;
        } else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
}
function signTex(text, o) {
    const w = o.w || 1024, h = o.h || 768, pad = o.pad || 70;
    return canvasTex(w, h, (g) => {
        if (o.bg) {
            g.fillStyle = o.bg; g.fillRect(0, 0, w, h);
            if (o.border) { g.strokeStyle = o.border; g.lineWidth = 14; g.strokeRect(22, 22, w - 44, h - 44); }
        }
        let size = o.size || 120, lines;
        for (; size > 24; size -= 4) {
            g.font = `800 ${size}px ${o.font || SIGN_FONT}`;
            lines = wrapText(g, text, w - pad * 2);
            if (lines.length * size * 1.35 <= h - pad * 2) break;
        }
        g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
        if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = 12; }
        const lh = size * 1.35, top = h / 2 - (lines.length - 1) * lh / 2;
        lines.forEach((l, i) => g.fillText(l, w / 2, top + i * lh));
    });
}
const STRIPE_CACHE = {};
function wallTex(base, stripe, len) {
    const key = base + stripe;
    if (!STRIPE_CACHE[key]) {
        STRIPE_CACHE[key] = canvasTex(256, 256, (g, w, h) => {
            g.fillStyle = base; g.fillRect(0, 0, w, h);
            g.fillStyle = stripe;
            for (let x = 0; x < w; x += 64) g.fillRect(x + 22, 0, 20, h);
            g.globalAlpha = 0.5;
            for (let y = 16; y < h; y += 64) for (let x = 0; x < w; x += 64) {
                g.beginPath(); g.arc(x + 32 - 22 + 11, y, 3, 0, 7); g.fill();
            }
            g.globalAlpha = 1;
            g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, h - 40, w, 40);
        });
    }
    const t = STRIPE_CACHE[key].clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(len / 1.2, 1);
    t.needsUpdate = true;
    return t;
}
function floorTex(a, b, len) {
    const t = canvasTex(128, 128, (g) => {
        g.fillStyle = a; g.fillRect(0, 0, 128, 128);
        g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    t.repeat.set(4 / 1.0, len / 1.0);
    return t;
}

const M = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
function put(obj, x, y, z, parent) { obj.position.set(x, y, z); (parent || scene).add(obj); return obj; }

/* ---------- 森 ---------- */
const forest = new THREE.Group(); scene.add(forest);
const house = new THREE.Group(); scene.add(house);
function rand(a, b) { return a + Math.random() * (b - a); }

function buildForest() {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), M('#CBDDA0'));
    ground.rotation.x = -Math.PI / 2;
    forest.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 22), M('#EADBB8'));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 15);
    forest.add(path);

    // すすき
    const blade = new THREE.ConeGeometry(0.05, 1.3, 4); blade.translate(0, 0.65, 0);
    const plume = new THREE.ConeGeometry(0.09, 0.42, 5); plume.translate(0, 1.38, 0);
    const N = 1100;
    const bm = new THREE.InstancedMesh(blade, M('#B9C97A'), N);
    const pm = new THREE.InstancedMesh(plume, M('#F3E1A8'), N);
    const d = new THREE.Object3D();
    let i = 0;
    while (i < N) {
        const x = rand(-26, 26), z = rand(-44, 34);
        if (Math.abs(x) < 1.6 && z > 3) continue;
        if (Math.abs(x) < 3.6 && z < 4.6) continue;
        d.position.set(x, 0, z);
        d.rotation.set(rand(-0.25, 0.25), rand(0, 6), rand(-0.25, 0.25));
        const s = rand(0.7, 1.35); d.scale.set(s, s, s);
        d.updateMatrix();
        bm.setMatrixAt(i, d.matrix); pm.setMatrixAt(i, d.matrix);
        i++;
    }
    forest.add(bm, pm);

    // 木（丸くてポップ）
    const trunkG = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 7); trunkG.translate(0, 1.1, 0);
    const leafG = new THREE.IcosahedronGeometry(1.3, 1);
    const leafCols = ['#7FBF9E', '#99CFA8', '#6FAE95', '#A9D6A0'];
    for (let k = 0; k < 70; k++) {
        const x = rand(-34, 34), z = rand(-48, 40);
        if (Math.abs(x) < 5.5 && z > -40) continue;
        if (Math.abs(x) < 3 && z > 0) continue;
        const t = new THREE.Group();
        t.add(new THREE.Mesh(trunkG, M('#94706A')));
        const lf = new THREE.Mesh(leafG, M(leafCols[k % 4], { flatShading: true }));
        lf.position.y = 2.7; lf.scale.set(1, rand(1.1, 1.5), 1);
        t.add(lf);
        const s = rand(0.8, 1.5); t.scale.set(s, s, s);
        put(t, x, 0, z, forest);
    }
}

/* ---------- 家 ---------- */
const WALL_H = 3, HALF = 2, DOOR_W = 1.4, DOOR_H = 2.3;
const ROOMS = [
    { from: 4, to: -3, base: '#FFF6E6', stripe: '#FBE0E6', floorA: '#FFFFFF', floorB: '#F2DDE3' },
    { from: -3, to: -9, base: '#E2F5EE', stripe: '#CBEBDF', floorA: '#FFFFFF', floorB: '#D6EDE4' },
    { from: -9, to: -15, base: '#ECE6FF', stripe: '#DCD2FF', floorA: '#FFFFFF', floorB: '#E1DAF7' },
    { from: -15, to: -21, base: '#FFE6EC', stripe: '#FFD0DC', floorA: '#FFFFFF', floorB: '#F7D5DE' },
    { from: -21, to: -27, base: '#FFF2C9', stripe: '#FFE5A0', floorA: '#FFFFFF', floorB: '#F5E3B5' },
    { from: -27, to: -33, base: '#FFD9D2', stripe: '#F7B9B0', floorA: '#FFF4F2', floorB: '#E9A9A6' }
];
const roomLights = [];

function buildHouse() {
    // 外観：白い瀬戸の煉瓦
    const tile = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#D9D4DE'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#FFFFFF';
        for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) {
            const off = r % 2 ? 32 : 0;
            g.fillRect(c * 64 + off + 3, r * 32 + 3, 58, 26);
        }
    });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    const tileMat = (rw, rh) => { const t = tile.clone(); t.needsUpdate = true; t.repeat.set(rw, rh); return M('#FFFFFF', { map: t }); };
    const H = 4.6, L = 38;
    // 正面（入口の穴あき）
    const side = (DOOR_W / 2);
    put(box(3 - side, H, 0.3, tileMat(1.5, 2.3)), -(side + (3 - side) / 2), H / 2, 4.15, house);
    put(box(3 - side, H, 0.3, tileMat(1.5, 2.3)), (side + (3 - side) / 2), H / 2, 4.15, house);
    put(box(DOOR_W, H - DOOR_H, 0.3, tileMat(0.7, 1.1)), 0, DOOR_H + (H - DOOR_H) / 2, 4.15, house);
    // 側面と屋根
    put(box(0.3, H, L, tileMat(L / 2, 2.3)), -3, H / 2, 4 - L / 2, house);
    put(box(0.3, H, L, tileMat(L / 2, 2.3)), 3, H / 2, 4 - L / 2, house);
    put(box(6.3, H, 0.3, tileMat(3, 2.3)), 0, H / 2, 4 - L, house);
    const rs = new THREE.Shape();
    rs.moveTo(-3.5, 0); rs.lineTo(3.5, 0); rs.lineTo(0, 2.1); rs.closePath();
    const roofG = new THREE.ExtrudeGeometry(rs, { depth: L + 0.8, bevelEnabled: false });
    const roof = new THREE.Mesh(roofG, M('#7E4E8C', { flatShading: true }));
    put(roof, 0, H, 4.4 - L - 0.8, house);
    // 煙突
    put(box(0.7, 1.6, 0.7, M('#C96F7E')), 1.6, H + 1.6, -6, house);
    // 看板
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.45), new THREE.MeshBasicMaterial({
        map: canvasTex(1024, 464, (g, w, h) => {
            g.fillStyle = '#5B2E63'; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#F5CF62'; g.lineWidth = 10; g.strokeRect(18, 18, w - 36, h - 36);
            g.fillStyle = '#F5CF62'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.font = `800 46px ${SIGN_FONT}`; g.fillText('RESTAURANT　　西洋料理店', w / 2, 92);
            g.font = `800 150px ${SIGN_FONT}`; g.fillText('山猫軒', w / 2, 240);
            g.font = `800 52px ${SIGN_FONT}`; g.fillText('WILDCAT HOUSE', w / 2, 380);
        })
    }));
    put(board, 0, 3.45, 4.32, house);
    // 玄関のランプ
    for (const sx of [-1.15, 1.15]) {
        put(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: '#FFE9A8' })), sx, 2.55, 4.45, house);
    }
    const porch = new THREE.PointLight('#FFE3B0', 6, 7, 1.6); porch.position.set(0, 2.6, 5.2); house.add(porch);
    // 玄関前の段
    put(box(2.6, 0.12, 1.2, M('#F3EEF6')), 0, 0.06, 4.9, house);

    // 部屋
    ROOMS.forEach((r, i) => {
        const len = r.from - r.to, cz = (r.from + r.to) / 2;
        const wm = M('#FFFFFF', { map: wallTex(r.base, r.stripe, len) });
        const lw = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), wm);
        lw.rotation.y = Math.PI / 2; put(lw, -HALF, WALL_H / 2, cz, house);
        const rw = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), wm);
        rw.rotation.y = -Math.PI / 2; put(rw, HALF, WALL_H / 2, cz, house);
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, len), M('#FFFFFF', { map: floorTex(r.floorA, r.floorB, len) }));
        fl.rotation.x = -Math.PI / 2; put(fl, 0, 0.005, cz, house);
        const ce = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, len), new THREE.MeshBasicMaterial({ color: i === 5 ? '#F2D2D6' : '#F7EEF2' }));
        ce.rotation.x = Math.PI / 2; put(ce, 0, WALL_H, cz, house);
        // 腰板
        put(box(0.04, 0.12, len, M('#C79AA8')), -HALF + 0.02, 0.9, cz, house);
        put(box(0.04, 0.12, len, M('#C79AA8')), HALF - 0.02, 0.9, cz, house);
        // ランプ
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: i === 5 ? '#FFC2B8' : '#FFF1C8' }));
        put(lamp, 0, WALL_H - 0.25, cz, house);
        put(box(0.02, 0.25, 0.02, M('#6B4E5E')), 0, WALL_H - 0.08, cz, house);
        const pl = new THREE.PointLight(i === 5 ? '#FFB5A8' : '#FFE9C8', 7, 9, 1.4);
        pl.position.set(0, WALL_H - 0.5, cz);
        house.add(pl); roomLights.push(pl);
    });
    // 突き当たりの奥（最後の扉の向こうは真っ暗）
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ color: '#0E0912', fog: false }));
    put(dark, 0, 1.5, -33.6, house);
}

/* ---------- 扉 ---------- */
const doorObjs = [];
function buildDoors() {
    DOORS.forEach((d, i) => {
        // 仕切り壁（入口は正面の壁がかねる）
        if (i > 0) {
            const wm = M('#FBF5F0');
            const sideW = HALF - DOOR_W / 2;
            put(box(sideW, WALL_H, 0.14, wm), -(DOOR_W / 2 + sideW / 2), WALL_H / 2, d.z, house);
            put(box(sideW, WALL_H, 0.14, wm), (DOOR_W / 2 + sideW / 2), WALL_H / 2, d.z, house);
            put(box(DOOR_W, WALL_H - DOOR_H, 0.14, wm), 0, DOOR_H + (WALL_H - DOOR_H) / 2, d.z, house);
        }
        // 枠
        const fm = M(d.kind === 'black' || d.kind === 'final' ? '#3A2A34' : '#8E5E6E');
        put(box(0.1, DOOR_H + 0.1, 0.22, fm), -DOOR_W / 2 - 0.05, DOOR_H / 2, d.z, house);
        put(box(0.1, DOOR_H + 0.1, 0.22, fm), DOOR_W / 2 + 0.05, DOOR_H / 2, d.z, house);
        put(box(DOOR_W + 0.2, 0.1, 0.22, fm), 0, DOOR_H + 0.05, d.z, house);

        const pivot = new THREE.Group();
        pivot.position.set(-DOOR_W / 2, 0, d.z);
        house.add(pivot);
        const glass = d.kind === 'glass';
        const pg = new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.07); pg.translate(DOOR_W / 2, DOOR_H / 2, 0);
        const pmat = glass
            ? new THREE.MeshLambertMaterial({ color: d.color, transparent: true, opacity: 0.38 })
            : M(d.color);
        const panel = new THREE.Mesh(pg, pmat);
        pivot.add(panel);
        if (glass) {
            // 金の枠
            const gm = M('#E2B84A');
            for (const [w, h, x, y] of [[DOOR_W, 0.08, DOOR_W / 2, DOOR_H - 0.04], [DOOR_W, 0.08, DOOR_W / 2, 0.04], [0.08, DOOR_H, 0.04, DOOR_H / 2], [0.08, DOOR_H, DOOR_W - 0.04, DOOR_H / 2]]) {
                put(box(w, h, 0.09, gm), x, y, 0, pivot);
            }
        } else {
            // 鏡板
            const inset = M(shade(d.color, d.kind === 'black' || d.kind === 'final' ? 1.25 : 0.93));
            put(box(1.05, 0.7, 0.09, inset), DOOR_W / 2, 0.55, 0, pivot);
        }
        // とって
        put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#E7C25A')), DOOR_W - 0.15, 1.05, 0.06, pivot);
        put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#E7C25A')), DOOR_W - 0.15, 1.05, -0.06, pivot);

        // 表の貼り紙
        const final = d.kind === 'final';
        const sw = final ? 1.2 : 1.12, sh = final ? 0.62 : 0.8;
        const front = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({
            map: signTex(d.front, glass
                ? { ink: d.ink, glow: '#FFF3C0', w: 1024, h: 730 }
                : { ink: d.ink, bg: d.signBg || (final ? '#2C2030' : (d.kind === 'black' ? '#2E2833' : '#FFFDF6')), border: final ? '#BFB9CC' : d.ink, w: 1024, h: final ? 530 : 730 }),
            transparent: glass, toneMapped: false
        }));
        front.position.set(DOOR_W / 2, final ? 1.9 : 1.55, glass ? 0.045 : 0.05);
        pivot.add(front);

        // 裏の貼り紙（扉の横の壁、奥側を向く）
        if (d.back) {
            const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.75), new THREE.MeshBasicMaterial({
                map: signTex(d.back, { ink: d.signBg ? '#B98A00' : (d.ink === '#F4EEDC' ? '#2E2833' : d.ink), bg: '#FFFDF6', border: d.signBg ? '#B98A00' : (d.ink === '#F4EEDC' ? '#2E2833' : d.ink), w: 1024, h: 768 })
            }));
            bp.rotation.y = Math.PI;
            put(bp, 1.35, 1.55, d.z - (i === 0 ? 0.02 : 0.09), house);
        }

        let eyes = null;
        if (final) {
            // 銀のホークとナイフ、かぎ穴ふたつ
            const sm = new THREE.MeshLambertMaterial({ color: '#E4E7F0', emissive: '#30323A' });
            const fork = new THREE.Group();
            put(box(0.06, 0.55, 0.02, sm), 0, -0.2, 0, fork);
            put(box(0.2, 0.05, 0.02, sm), 0, 0.08, 0, fork);
            for (const tx of [-0.08, 0, 0.08]) put(box(0.035, 0.22, 0.02, sm), tx, 0.2, 0, fork);
            put(fork, 0.33, 0.95, 0.05, pivot);
            const knife = new THREE.Group();
            put(box(0.06, 0.4, 0.02, sm), 0, -0.27, 0, knife);
            put(box(0.11, 0.42, 0.02, sm), 0.02, 0.15, 0, knife);
            put(knife, DOOR_W - 0.33, 0.95, 0.05, pivot);
            eyes = [];
            for (const kx of [0.55, 0.85]) {
                const kh = new THREE.Group();
                put(new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshBasicMaterial({ color: '#000000' })), 0, 0, 0, kh);
                const tri = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.12), new THREE.MeshBasicMaterial({ color: '#000000' }));
                put(tri, 0, -0.07, 0, kh);
                const eye = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), new THREE.MeshBasicMaterial({ color: '#46A6FF', fog: false }));
                eye.position.z = 0.002; eye.visible = false;
                kh.add(eye); eyes.push(eye);
                put(kh, kx, 1.38, 0.045, pivot);
            }
        }

        doorObjs.push({ d, i, pivot, angle: 0, target: 0, open: false, locked: false, eyes, passed: false, readShown: false });
    });
}
function shade(hex, k) {
    const c = new THREE.Color(hex);
    c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
    return '#' + c.getHexString();
}

/* ---------- 小道具と「しらべる」もの ---------- */
const interactables = [];
const done = {};
const found = {};
const props = {};
function addIA(o) { interactables.push(o); return o; }

function buildProps() {
    // 額の絵（廊下）
    const pic = new THREE.Group();
    put(box(0.05, 0.78, 0.98, M('#D8AE4E')), 0, 0, 0, pic);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.66), new THREE.MeshBasicMaterial({
        map: canvasTex(430, 330, (g, w, h) => {
            g.fillStyle = '#FCEFD6'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#FFFFFF'; g.strokeStyle = '#C9B9A8'; g.lineWidth = 6;
            g.beginPath(); g.ellipse(w / 2, h / 2 + 10, 120, 80, 0, 0, 7); g.fill(); g.stroke();
            g.beginPath(); g.ellipse(w / 2, h / 2 + 10, 80, 50, 0, 0, 7); g.stroke();
            g.fillStyle = '#9BA3B5';
            g.fillRect(48, 70, 14, 200); for (const k of [0, 1, 2]) g.fillRect(38 + k * 12, 50, 7, 50);
            g.fillRect(w - 62, 120, 14, 150); g.beginPath(); g.ellipse(w - 55, 90, 14, 50, 0, 0, 7); g.fill();
        })
    }));
    art.rotation.y = -Math.PI / 2; art.position.x = -0.03; pic.add(art);
    put(pic, HALF - 0.03, 1.6, 0.4, house);
    addIA({ kind: 'clue', id: 'painting', anchor: new THREE.Vector3(1.7, 1.6, 0.4), mesh: pic });

    // 鏡とブラシ
    const mir = new THREE.Group();
    put(box(0.05, 1.1, 0.75, M('#C9A24A')), 0, 0, 0, mir);
    const glassM = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.96), new THREE.MeshLambertMaterial({ color: '#CDEBFA', emissive: '#4E6A88' }));
    glassM.rotation.y = Math.PI / 2; glassM.position.x = 0.03; mir.add(glassM);
    put(mir, -HALF + 0.03, 1.65, -6.9, house);
    addIA({ kind: 'clue', id: 'mirror', anchor: new THREE.Vector3(-1.7, 1.6, -6.9), mesh: mir });
    put(box(0.3, 0.05, 0.6, M('#B98A6A')), -HALF + 0.15, 0.95, -8.0, house);
    const brush = new THREE.Group();
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), M('#8C5A3C'));
    hb.rotation.x = Math.PI / 2; brush.add(hb);
    put(box(0.1, 0.07, 0.2, M('#F1D9B8')), 0, 0, -0.33, brush);
    put(brush, -HALF + 0.17, 1.01, -7.9, house);
    props.brush = brush;
    addIA({ kind: 'order', id: 'brush', anchor: new THREE.Vector3(-1.75, 1.0, -8.0), mesh: brush });

    // 黒い台（鉄砲）
    const table = box(0.6, 0.8, 1.0, M('#26212A'));
    put(table, HALF - 0.32, 0.4, -10.7, house);
    const gun = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), M('#5E6170'));
    barrel.rotation.x = Math.PI / 2; gun.add(barrel);
    put(box(0.08, 0.1, 0.36, M('#9A6440')), 0, -0.02, 0.58, gun);
    gun.visible = false; put(gun, HALF - 0.32, 0.84, -10.6, house);
    props.gun = gun;
    addIA({ kind: 'order', id: 'gun', anchor: new THREE.Vector3(1.6, 0.9, -10.7), mesh: table });

    // 床の爪あと
    const scratch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.6), new THREE.MeshBasicMaterial({
        transparent: true,
        map: canvasTex(128, 512, (g, w, h) => {
            g.strokeStyle = 'rgba(90,50,60,0.55)'; g.lineWidth = 5; g.lineCap = 'round';
            for (let y = 20; y < h; y += 110) for (let k = 0; k < 3; k++) {
                g.beginPath(); g.moveTo(30 + k * 24, y); g.lineTo(36 + k * 24, y + 70); g.stroke();
            }
        })
    }));
    scratch.rotation.x = -Math.PI / 2;
    put(scratch, -0.75, 0.012, -12.8, house);
    addIA({ kind: 'clue', id: 'scratch', anchor: new THREE.Vector3(-0.75, 0.6, -12.6), mesh: scratch });

    // 帽子かけ（帽子・外套・靴）
    const rack = new THREE.Group();
    put(box(0.05, 0.12, 1.5, M('#8C5A3C')), 0, 0, 0, rack);
    for (const pz of [-0.55, 0, 0.55]) {
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), M('#E2B84A'));
        peg.rotation.z = Math.PI / 2; put(peg, -0.09, 0, pz, rack);
    }
    put(rack, HALF - 0.03, 1.85, -13.4, house);
    const hatG = () => {
        const h = new THREE.Group();
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), M('#3B3440')), 0, 0, 0, h);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.16, 16), M('#3B3440')), 0, 0.09, 0, h);
        return h;
    };
    const oldhat = hatG();
    oldhat.children.forEach((c) => { c.material = M('#A69A88'); });
    oldhat.rotation.z = 0.5;
    put(oldhat, HALF - 0.2, 1.75, -12.85, house);
    addIA({ kind: 'clue', id: 'oldhat', anchor: new THREE.Vector3(1.7, 1.7, -12.85), mesh: oldhat });
    const myhat = hatG(); myhat.rotation.z = 0.5; myhat.visible = false;
    put(myhat, HALF - 0.2, 1.75, -13.4, house);
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.0, 10), M('#6E8A5A'));
    coat.visible = false; put(coat, HALF - 0.22, 1.3, -13.95, house);
    const shoes = new THREE.Group();
    put(box(0.12, 0.1, 0.28, M('#4A3328')), -0.09, 0.05, 0, shoes);
    put(box(0.12, 0.1, 0.28, M('#4A3328')), 0.09, 0.05, 0, shoes);
    shoes.visible = false; put(shoes, HALF - 0.35, 0, -14.2, house);
    props.coat = [myhat, coat, shoes];
    addIA({ kind: 'order', id: 'coat', anchor: new THREE.Vector3(1.7, 1.4, -13.8), mesh: rack });

    // 金庫
    const safe = new THREE.Group();
    put(box(0.7, 0.8, 0.6, M('#22202A')), 0, 0.4, 0, safe);
    const sd = new THREE.Group();
    put(box(0.04, 0.7, 0.5, M('#33303D')), 0, 0, 0.25, sd);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), M('#E2B84A')), 0.02, 0.05, 0.3, sd).rotation.z = Math.PI / 2;
    sd.position.set(0.37, 0.4, -0.25); sd.rotation.y = -1.6;
    safe.add(sd);
    put(safe, -HALF + 0.4, 0, -16.6, house);
    props.safeDoor = sd;
    addIA({ kind: 'order', id: 'safe', anchor: new THREE.Vector3(-1.6, 0.8, -16.6), mesh: safe });

    // 献立表
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.95), new THREE.MeshBasicMaterial({
        map: canvasTex(350, 475, (g, w, h) => {
            g.fillStyle = '#2F3B34'; g.fillRect(0, 0, w, h);
            g.strokeStyle = '#B98A6A'; g.lineWidth = 18; g.strokeRect(0, 0, w, h);
            g.fillStyle = '#F2EEDF'; g.textAlign = 'center';
            g.font = `800 44px ${SIGN_FONT}`; g.fillText('本日の献立', w / 2, 80);
            g.font = `800 34px ${SIGN_FONT}`; g.fillText('若い紳士の', w / 2, 190);
            g.fillStyle = '#F2EEDF'; g.fillRect(70, 225, w - 140, 46);
            g.fillStyle = '#F2EEDF'; g.font = `700 30px ${SIGN_FONT}`; g.fillText('（二名様分）', w / 2, 340);
            g.font = `700 26px ${SIGN_FONT}`; g.fillText('山猫軒', w / 2, 420);
        })
    }));
    menu.rotation.y = -Math.PI / 2;
    put(menu, HALF - 0.02, 1.55, -18.2, house);
    addIA({ kind: 'clue', id: 'menu', anchor: new THREE.Vector3(1.7, 1.55, -18.2), mesh: menu });

    // 台（クリーム・耳のクリーム・香水・塩）
    const stand = (x, z) => {
        const s = new THREE.Group();
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 16), M('#FFFFFF')), 0, 0.45, 0, s);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20), M('#E8C9D2')), 0, 0.92, 0, s);
        return put(s, x, 0, z, house);
    };
    stand(1.25, -20.1);
    const pot = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.3, 18), new THREE.MeshLambertMaterial({ color: '#E6F6FF', transparent: true, opacity: 0.5 })), 0, 0.15, 0, pot);
    const creamIn = put(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.22, 18), M('#FFF8EC')), 0, 0.11, 0, pot);
    put(pot, 1.25, 0.95, -20.1, house);
    props.creamIn = creamIn;
    addIA({ kind: 'order', id: 'cream', anchor: new THREE.Vector3(1.25, 1.1, -20.1), mesh: pot });

    stand(-1.45, -22.0);
    const pot2 = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 14), new THREE.MeshLambertMaterial({ color: '#E6F6FF', transparent: true, opacity: 0.5 })), 0, 0.08, 0, pot2);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.12, 14), M('#FFF8EC')), 0, 0.06, 0, pot2);
    put(pot2, -1.45, 0.95, -22.0, house);
    addIA({ kind: 'order', id: 'ear', anchor: new THREE.Vector3(-1.45, 1.05, -22.0), mesh: pot2 });

    // エプロン
    const apron = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), M('#E2B84A')), -0.09, 0.32, 0, apron).rotation.z = Math.PI / 2;
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.55), new THREE.MeshLambertMaterial({ color: '#FFFFFF', side: THREE.DoubleSide,
        map: canvasTex(128, 168, (g, w, h) => {
            g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#B49A86';
            for (let k = 0; k < 60; k++) { g.save(); g.translate(Math.random() * w, Math.random() * h); g.rotate(Math.random() * 3); g.fillRect(0, 0, 9, 1.6); g.restore(); }
            g.strokeStyle = '#F2A7B6'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
        }) }));
    ap.rotation.y = -Math.PI / 2; ap.position.set(-0.04, 0, 0);
    apron.add(ap);
    put(apron, HALF - 0.02, 1.5, -23.9, house);
    addIA({ kind: 'clue', id: 'apron', anchor: new THREE.Vector3(1.7, 1.45, -23.9), mesh: apron });

    // 香水（金ピカの瓶）
    stand(1.25, -26.0);
    const bottle = new THREE.Group();
    put(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshLambertMaterial({ color: '#F3C64A', emissive: '#5A4210' })), 0, 0.11, 0, bottle);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 10), new THREE.MeshLambertMaterial({ color: '#F3C64A', emissive: '#5A4210' })), 0, 0.26, 0, bottle);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), M('#F28FB0')), 0, 0.34, 0, bottle);
    put(bottle, 1.25, 0.95, -26.0, house);
    addIA({ kind: 'order', id: 'perfume', anchor: new THREE.Vector3(1.25, 1.1, -26.0), mesh: bottle });

    // 塩（青い瀬戸の壺）
    stand(1.3, -29.0);
    const salt = new THREE.Group();
    put(new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 14), new THREE.MeshLambertMaterial({ color: '#3F6FD8', emissive: '#0E1E48' })), 0, 0.17, 0, salt).scale.set(1, 0.9, 1);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.06, 16), new THREE.MeshLambertMaterial({ color: '#3F6FD8' })), 0, 0.34, 0, salt);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), M('#FFFFFF')), 0, 0.37, 0, salt);
    put(salt, 1.3, 0.95, -29.0, house);
    addIA({ kind: 'order', id: 'salt', anchor: new THREE.Vector3(1.3, 1.1, -29.0), mesh: salt });

    // 扉
    doorObjs.forEach((o) => {
        if (o.d.kind === 'final') return;
        addIA({ kind: 'door', id: 'door' + o.i, door: o, anchor: new THREE.Vector3(0, 1.2, o.d.z + 0.25), mesh: o.pivot });
    });

    interactables.forEach((ia) => ia.mesh.traverse((m) => { m.userData.ia = ia; }));
}

/* ---------- 音（WebAudio で合成） ---------- */
let AC = null, master = null, muted = false, windGain = null;
function audio() {
    if (AC) return AC;
    try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
        master = AC.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(AC.destination);
        // 風
        const nb = noiseBuf(2);
        const src = AC.createBufferSource(); src.buffer = nb; src.loop = true;
        const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.7;
        windGain = AC.createGain(); windGain.gain.value = 0.05;
        const lfo = AC.createOscillator(); lfo.frequency.value = 0.13;
        const lg = AC.createGain(); lg.gain.value = 0.035;
        lfo.connect(lg); lg.connect(windGain.gain); lfo.start();
        src.connect(bp); bp.connect(windGain); windGain.connect(master); src.start();
    } catch (e) { AC = null; }
    return AC;
}
function noiseBuf(sec) {
    const b = AC.createBuffer(1, AC.sampleRate * sec, AC.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}
function noise(dur, freq, vol, type) {
    if (!AC) return;
    const s = AC.createBufferSource(); s.buffer = noiseBuf(dur);
    const f = AC.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq;
    const g = AC.createGain(); const t = AC.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start();
}
function tone(f1, f2, dur, vol, type, delay) {
    if (!AC) return;
    const o = AC.createOscillator(); o.type = type || 'sine';
    const g = AC.createGain(); const t = AC.currentTime + (delay || 0);
    o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
    creak() { tone(180, 110, 0.7, 0.06, 'sawtooth'); noise(0.3, 900, 0.05); },
    slam() { noise(0.5, 180, 0.9); tone(90, 40, 0.4, 0.4, 'sine'); },
    pick() { tone(660, 990, 0.12, 0.12, 'triangle'); },
    clue() { tone(520, 520, 0.12, 0.1, 'triangle'); tone(390, 390, 0.3, 0.1, 'triangle', 0.13); },
    nope() { tone(200, 150, 0.18, 0.12, 'square'); },
    whoosh() { noise(1.4, 700, 0.35, 'bandpass'); },
    step(soft) { noise(0.06, soft ? 1400 : 500, soft ? 0.05 : 0.08); },
    bark() { for (let k = 0; k < 3; k++) { tone(560, 260, 0.16, 0.35, 'square', k * 0.26); noise(0.12, 1200, 0.2); } },
    meow() { tone(500, 900, 0.25, 0.15, 'sawtooth'); tone(900, 380, 0.5, 0.15, 'sawtooth', 0.25); },
    sting() { tone(110, 104, 2.2, 0.18, 'sawtooth'); tone(166, 157, 2.2, 0.12, 'sawtooth'); }
};

/* ---------- プレイヤーと入力 ---------- */
const P = { x: 0, z: 15.5, yaw: 0, pitch: -0.02, r: 0.3, speed: 2.7, bob: 0, stepT: 0 };
const keys = {};
let joy = { id: null, x0: 0, y0: 0, dx: 0, dy: 0 };
const looks = {};
let controlsOn = false, moveLock = false;
const stickEl = $('stick'), knobEl = stickEl.querySelector('.stick-knob');

addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    keys[e.code] = true;
    if ((e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') && controlsOn) { e.preventDefault(); act(); }
    if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

canvas.addEventListener('pointerdown', (e) => {
    audio(); if (AC && AC.state === 'suspended') AC.resume();
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left, ly = e.clientY - rect.top;
    if (e.pointerType !== 'mouse' && lx < rect.width * 0.45 && ly > rect.height * 0.35 && joy.id === null) {
        joy = { id: e.pointerId, x0: lx, y0: ly, dx: 0, dy: 0 };
        stickEl.style.transform = `translate(${lx}px,${ly}px)`; stickEl.hidden = false; knobEl.style.transform = '';
    } else {
        looks[e.pointerId] = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() };
    }
    canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === joy.id) {
        const rect = canvas.getBoundingClientRect();
        let dx = e.clientX - rect.left - joy.x0, dy = e.clientY - rect.top - joy.y0;
        const L = Math.hypot(dx, dy), max = 50;
        if (L > max) { dx *= max / L; dy *= max / L; }
        joy.dx = dx / max; joy.dy = dy / max;
        knobEl.style.transform = `translate(${dx}px,${dy}px)`;
        return;
    }
    const l = looks[e.pointerId];
    if (!l) return;
    const k = e.pointerType === 'mouse' ? 0.0042 : 0.0062;
    P.yaw -= (e.clientX - l.x) * k;
    P.pitch = Math.max(-1.1, Math.min(1.0, P.pitch - (e.clientY - l.y) * k));
    l.x = e.clientX; l.y = e.clientY;
});
function endPointer(e) {
    if (e.pointerId === joy.id) { joy = { id: null, dx: 0, dy: 0 }; stickEl.hidden = true; return; }
    const l = looks[e.pointerId];
    if (l) {
        if (Math.hypot(e.clientX - l.sx, e.clientY - l.sy) < 8 && performance.now() - l.t < 350) tapAt(e.clientX, e.clientY);
        delete looks[e.pointerId];
    }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

const ray = new THREE.Raycaster();
function tapAt(cx, cy) {
    if (!controlsOn) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), camera);
    const hits = ray.intersectObjects(interactables.map((i) => i.mesh), true);
    for (const h of hits) {
        if (h.distance > 3.6) break;
        const ia = h.object.userData.ia;
        if (ia && iaEnabled(ia)) { doIA(ia); return; }
    }
}

function insideHouse(z) { return z < 4; }
function blocked(x, z) {
    const r = P.r;
    if (!houseGone) {
        if (z < 4.3 + r) {
            if (z >= 4 - r) { if (Math.abs(x) > DOOR_W / 2 - r) return true; }
            else if (Math.abs(x) > HALF - r) return true;
        }
        if (z < -33 + r) return true;
        for (const o of doorObjs) {
            if (Math.abs(z - o.d.z) < r + 0.06) {
                if (!o.open || o.locked) return true;
                if (Math.abs(x) > DOOR_W / 2 - r + 0.08) return true;
            }
        }
    }
    if (Math.abs(x) > 24 || z > 30 || z < -46) return true;
    return false;
}

/* ---------- ゲームの状態 ---------- */
const S = {
    started: false, ended: false, passed: 0, maxPassed: 0, phase: 'explore',
    t0: 0, confirmOpen: false, backUntil: 0, backText: '', backInk: '#333'
};
let houseGone = false;
let shakeT = 0;

function iaEnabled(ia) {
    if (S.ended) return false;
    if (ia.kind === 'clue') return !found[ia.id];
    if (ia.kind === 'door') return !ia.door.open && !ia.door.locked;
    if (ia.id === 'salt') return S.phase === 'choice';
    return !done[ia.id];
}
function iaLabel(ia) {
    if (ia.kind === 'clue') return CLUES[ia.id].label;
    if (ia.kind === 'door') return '扉をあける';
    return ORDERS[ia.id].label;
}

function doIA(ia) {
    if (ia.kind === 'clue') {
        found[ia.id] = true; SFX.clue();
        toast('🔍 ' + CLUES[ia.id].text, 4200);
        updateHUD();
        PK.track('clue', { game: SLUG, id: ia.id });
        return;
    }
    if (ia.kind === 'door') return tryDoor(ia.door);
    if (ia.id === 'salt') return chooseSalt();
    const o = ORDERS[ia.id];
    done[ia.id] = true; SFX.pick();
    toast(o.done, 3600);
    if (o.line) say([o.line].concat(o.line2 ? [{ who: '紳士', text: o.line2 }] : []));
    if (ia.id === 'brush') {
        setTimeout(() => {
            props.brush.visible = false; SFX.whoosh(); shakeT = 0.4;
            say([{ who: '', text: o.after }]);
        }, 900);
    }
    if (ia.id === 'gun') props.gun.visible = true;
    if (ia.id === 'coat') props.coat.forEach((m) => { m.visible = true; });
    if (ia.id === 'safe') { props.safeDoor.rotation.y = 0; setTimeout(() => SFX.slam(), 50); }
    if (ia.id === 'cream') { props.creamIn.scale.y = 0.25; props.creamIn.position.y = 0.03; frame.classList.add('fx-cream'); }
    if (ia.id === 'perfume') frame.classList.add('fx-sour');
    updateHUD();
}

function tryDoor(o) {
    const miss = o.d.needs.filter((n) => !done[n]);
    if (miss.length) {
        SFX.nope(); shakeT = 0.12;
        toast('扉はびくとも動かない。貼り紙の注文に、まだしたがっていない。', 3000);
        return;
    }
    o.open = true; o.target = Math.PI / 2 * 0.94; SFX.creak();
}

function updateHUD() {
    $('hud-door').textContent = `🚪 通った扉 ${S.maxPassed}枚`;
    $('hud-clue').textContent = `🔍 証拠 ${Object.keys(found).length}/${R.EVIDENCE_TOTAL}`;
}

/* ---------- 字幕・お知らせ ---------- */
// 字幕の順番待ち。ambient（歩きながらのせりふ）はたまったら古いものを捨てる
const subQ = [];
let subBusy = false, subCur = null;
function say(lines, hook, ambient) {
    if (ambient === undefined) ambient = !hook && S.phase === 'explore';
    return new Promise((res) => {
        if (!ambient) {
            for (let k = subQ.length - 1; k >= 0; k--) if (subQ[k].ambient) subQ.splice(k, 1)[0].res();
            if (subCur && subCur.ambient) subCur.cut = true;
        } else {
            const pend = subQ.filter((q) => q.ambient);
            if (pend.length >= 1) { subQ.splice(subQ.indexOf(pend[0]), 1); pend[0].res(); }
        }
        subQ.push({ lines, hook, res, ambient });
        pump();
    });
}
async function pump() {
    if (subBusy) return;
    subBusy = true;
    const el = $('subtitle');
    while (subQ.length) {
        const it = subCur = subQ.shift();
        for (let i = 0; i < it.lines.length && !it.cut; i++) {
            const L = typeof it.lines[i] === 'string' ? { who: 'もうひとりの紳士', text: it.lines[i] } : it.lines[i];
            if (it.hook) it.hook(i, L);
            el.innerHTML = (L.who ? `<b>${PK.esc(L.who)}</b>` : '') + `<span>${PK.esc(L.text)}</span>`;
            el.classList.toggle('big', !!L.big);
            el.classList.toggle('narr', !L.who);
            el.hidden = false;
            const until = performance.now() + 1500 + Array.from(L.text).length * 75;
            while (performance.now() < until && !it.cut) await sleep(100);
        }
        it.res();
    }
    subCur = null; subBusy = false;
    el.hidden = true;
}
let toastTimer = null;
function toast(text, ms) {
    const el = $('toast');
    el.textContent = text; el.hidden = false;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms || 2500);
}

/* ---------- 1フレームごと ---------- */
const clock = new THREE.Clock();
let focus = null;
const _f = new THREE.Vector3();

function update(dt) {
    // 移動
    let mx = 0, mz = 0;
    if (controlsOn && !moveLock && !S.confirmOpen) {
        if (keys.KeyW || keys.ArrowUp) mz += 1;
        if (keys.KeyS || keys.ArrowDown) mz -= 1;
        if (keys.KeyA) mx -= 1;
        if (keys.KeyD) mx += 1;
        if (keys.ArrowLeft) P.yaw += dt * 2.0;
        if (keys.ArrowRight) P.yaw -= dt * 2.0;
        if (joy.id !== null) { mx += joy.dx; mz -= joy.dy; }
    }
    const L = Math.hypot(mx, mz);
    if (L > 1) { mx /= L; mz /= L; }
    if (L > 0.05) {
        const sp = P.speed * dt;
        const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
        const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
        const dx = (fx * mz + rx * mx) * sp, dz = (fz * mz + rz * mx) * sp;
        if (!blocked(P.x + dx, P.z)) P.x += dx;
        if (!blocked(P.x, P.z + dz)) P.z += dz;
        P.bob += dt * 9 * Math.min(1, L);
        P.stepT += dt * Math.min(1, L);
        if (P.stepT > 0.42) { P.stepT = 0; SFX.step(done.coat); }
    }
    camera.position.set(P.x, 1.6 + Math.sin(P.bob) * 0.03, P.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
    if (shakeT > 0) {
        shakeT -= dt;
        camera.position.x += (Math.random() - 0.5) * shakeT * 0.25;
        camera.position.y += (Math.random() - 0.5) * shakeT * 0.25;
    }

    // 扉の開閉
    for (const o of doorObjs) {
        o.angle += (o.target - o.angle) * Math.min(1, dt * (o.slam ? 18 : 3.2));
        o.pivot.rotation.y = o.angle;
        if (o.eyes && o.eyes[0].visible) {
            const t = performance.now() / 1000;
            const ex = Math.sin(t * 2.3) * 0.016 + Math.sin(t * 7.1) * 0.006;
            o.eyes.forEach((e) => { e.position.x = ex; e.position.y = Math.sin(t * 1.7) * 0.008; });
        }
    }

    if (!S.started || S.ended) return;

    // 何枚目の扉を通ったか
    let passed = 0;
    for (const o of doorObjs) if (P.z < o.d.z - 0.05) passed++;
    if (passed > S.maxPassed) {
        for (let k = S.maxPassed; k < passed; k++) onPass(k);
        S.maxPassed = passed; updateHUD();
    }
    S.passed = passed;

    // 逃げる・帰る
    if (!S.confirmOpen && S.phase === 'explore') {
        if (S.maxPassed >= 1 && P.z > 8.5) askEscape();
        else if (S.maxPassed === 0 && P.z > 24) askEscape();
    }

    // 貼り紙カード
    const now = performance.now();
    const card = $('signcard');
    let show = null;
    if (now < S.backUntil) show = { kicker: '扉の裏側には', text: S.backText };
    else {
        for (const o of doorObjs) {
            const dz = P.z - o.d.z;
            if (!o.open && dz > 0 && dz < 3.6 && Math.abs(P.x) < 1.9 && (o.d.kind !== 'glass' || P.z < 9)) {
                show = { kicker: o.d.kind === 'final' ? '銀のナイフとフォークの扉' : '扉の貼り紙', text: o.d.front };
                if (!o.readShown) { o.readShown = true; if (o.d.readLines.length) say(o.d.readLines); }
                break;
            }
        }
    }
    if (show) {
        if (card.dataset.text !== show.text) {
            card.dataset.text = show.text;
            card.innerHTML = `<small>${show.kicker}</small><p>${PK.esc ? PK.esc(show.text) : show.text}</p>`;
        }
        card.hidden = false;
    } else card.hidden = true;

    // しらべる対象
    focus = null;
    if (controlsOn && !S.confirmOpen) {
        camera.getWorldDirection(_f);
        const fx = _f.x, fz = _f.z, fl = Math.hypot(fx, fz) || 1;
        let best = 1e9;
        for (const ia of interactables) {
            if (!iaEnabled(ia)) continue;
            const dx = ia.anchor.x - P.x, dz = ia.anchor.z - P.z;
            const d = Math.hypot(dx, dz);
            const lim = ia.kind === 'door' ? 2.5 : 2.1;
            if (d > lim) continue;
            const cos = (dx * fx + dz * fz) / (d * fl || 1);
            if (d > 0.5 && cos < 0.55) continue;
            const score = d - cos;
            if (score < best) { best = score; focus = ia; }
        }
    }
    const pb = $('prompt');
    if (focus) {
        const lbl = iaLabel(focus);
        if (pb.dataset.l !== lbl) { pb.dataset.l = lbl; pb.textContent = lbl; pb.className = 'prompt ' + focus.kind; }
        pb.hidden = false;
    } else pb.hidden = true;
}

function act() { if (focus) doIA(focus); }
$('prompt').addEventListener('click', () => { audio(); act(); });

function onPass(k) {
    const o = doorObjs[k];
    if (!o) return;
    o.passed = true;
    PK.track('door', { game: SLUG, door: k + 1 });
    if (o.d.back) {
        S.backText = o.d.back;
        S.backUntil = performance.now() + 5200;
    }
    if (k === 5) { finale(); return; }
    if (o.d.passLines.length) say(o.d.passLines);
}

/* ---------- 逃げる ---------- */
function askEscape() {
    S.confirmOpen = true;
    const entered = S.maxPassed >= 1;
    $('cf-title').textContent = entered ? '山猫軒から逃げ出しますか？' : '山を下りますか？';
    $('cf-text').textContent = entered
        ? `${S.maxPassed}枚目の扉まで進んだところで引き返しました。ここで逃げると、ゲームは終わりです。`
        : 'お店には入らずに帰ります。ここで帰ると、ゲームは終わりです。';
    $('ov-confirm').hidden = false;
}
$('cf-yes').addEventListener('click', () => {
    $('ov-confirm').hidden = true; S.confirmOpen = false;
    const m = S.maxPassed;
    const id = m === 0 ? 'kaeru' : m === 1 ? 'kan' : m === 2 ? 'chumon' : m === 3 ? 'kami' : m === 4 ? 'hadashi' : (done.perfume ? 'su' : 'cream');
    finish(id);
});
$('cf-no').addEventListener('click', () => {
    $('ov-confirm').hidden = true; S.confirmOpen = false;
    P.z = S.maxPassed >= 1 ? 7.6 : 22.5; P.yaw = 0;
});

/* ---------- 最後の部屋 ---------- */
async function finale() {
    S.phase = 'finale';
    await sleep(2600);
    SFX.sting();
    await say(REALIZE, (i) => {
        if (i === 4) {
            const back = doorObjs[5];
            back.slam = true; back.target = 0; back.locked = true;
            setTimeout(() => { SFX.slam(); shakeT = 0.5; }, 160);
        }
    });
    await say([{ who: '', text: 'うしろの戸は、もう一分も動きませんでした。' },
        { who: '', text: '奥の扉のかぎ穴から、きょろきょろ二つの青い眼玉がこっちをのぞいています。' }], (i) => {
        if (i === 1) doorObjs[6].eyes.forEach((e) => { e.visible = true; });
    });
    roomLights[5].color.set('#FF9C9C');
    await say(VOICES);
    S.phase = 'choice';
    $('choice').hidden = false;
}
$('ch-salt').addEventListener('click', () => chooseSalt());
$('ch-cry').addEventListener('click', () => chooseCry());

async function chooseSalt() {
    if (S.phase !== 'choice') return;
    S.phase = 'end'; $('choice').hidden = true; moveLock = true; controlsOn = false;
    $('prompt').hidden = true;
    frame.classList.add('fx-salt');
    await say(EATEN, (i) => {
        if (i === 2) {
            const fd = doorObjs[6]; fd.target = Math.PI / 2 * 0.9; SFX.creak();
            fd.eyes.forEach((e) => { e.visible = false; });
            walkTo = { z: -34.2, x: 0 };
        }
    });
    fade('#3A0F1C', 900);
    await sleep(1100);
    finish('kanshoku');
}

let walkTo = null;
async function chooseCry() {
    if (S.phase !== 'choice') return;
    S.phase = 'end'; $('choice').hidden = true; moveLock = true;
    await say(RESCUE, (i) => {
        if (i === 2) {
            SFX.bark(); shakeT = 0.8;
            const back = doorObjs[5]; back.locked = false; back.slam = true; back.target = Math.PI / 2 * 0.94;
            doorObjs[6].eyes.forEach((e) => { e.visible = false; });
            P.yaw = Math.PI; // ふり返る
        }
        if (i === 4) {
            SFX.meow(); shakeT = 0.5;
            const fd = doorObjs[6]; fd.slam = true; fd.target = Math.PI / 2 * 0.9;
            P.yaw = 0;
        }
        if (i === 5) vanish();
    });
    await say([{ who: '', text: 'うしろからは、「旦那あ、旦那あ、」と叫ぶものがあります。' }]);
    await sleep(600);
    finish('gensaku');
}
function vanish() {
    fade('#FFFFFF', 1400, async () => {
        house.visible = false; houseGone = true;
        P.x = 0; P.z = -8; P.yaw = 0; P.pitch = 0;
        frame.classList.remove('fx-cream', 'fx-sour');
        // 枝にぶらさがった上着、根もとにちらばった靴や財布
        const cm = M('#6E8A5A');
        const t = new THREE.Group();
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 7), M('#94706A')), 0, 1.1, 0, t);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.4, 6), M('#94706A'));
        br.rotation.z = Math.PI / 2.4; put(br, 0.5, 2.0, 0, t);
        const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), M('#7FBF9E', { flatShading: true }));
        put(lf, 0, 3.0, 0, t);
        const co = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 0.9, 10), cm);
        put(co, 1.0, 1.6, 0, t);
        put(t, -2.6, 0, -13.5, forest);
        put(box(0.12, 0.1, 0.28, M('#4A3328')), 0.7, 0.05, -10.4, forest).rotation.y = 0.8;
        put(box(0.12, 0.1, 0.28, M('#4A3328')), 1.2, 0.05, -11.2, forest).rotation.y = -0.4;
        put(box(0.22, 0.04, 0.15, M('#B5544C')), -0.4, 0.02, -10.2, forest).rotation.y = 0.3;
        const hat = new THREE.Group();
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), M('#3B3440')), 0, 0, 0, hat);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.16, 16), M('#3B3440')), 0, 0.09, 0, hat);
        hat.rotation.z = 0.4; put(hat, -0.9, 0.08, -9.6, forest);
        if (windGain) windGain.gain.value = 0.1;
    });
}
function fade(color, ms, mid) {
    const f = $('fade');
    f.style.background = color;
    f.style.transition = `opacity ${ms}ms`;
    f.style.opacity = '1';
    setTimeout(() => {
        if (mid) { mid(); setTimeout(() => { f.style.opacity = '0'; }, 200); }
    }, ms);
}

/* ---------- 結果 ---------- */
function finish(id) {
    if (S.ended) return;
    S.ended = true; controlsOn = false;
    $('prompt').hidden = true; $('signcard').hidden = true; $('choice').hidden = true;
    const r = R.byId(id);
    const clues = Object.keys(found).length;
    const sec = Math.round((performance.now() - S.t0) / 1000);
    PK.track('result', { game: SLUG, result: id, clues });
    let got = [];
    try { got = JSON.parse(localStorage.getItem('chumon-got') || '[]'); } catch (e) { }
    if (!got.includes(id)) got.push(id);
    try { localStorage.setItem('chumon-got', JSON.stringify(got)); } catch (e) { }

    setTimeout(() => {
        $('r-type').textContent = r.title;
        $('r-type').style.color = r.color;
        $('r-lead').textContent = r.lead;
        $('r-body').textContent = r.body;
        $('r-rare').hidden = !r.rare;
        $('r-door').textContent = r.door;
        $('r-clue').textContent = `${clues} / ${R.EVIDENCE_TOTAL}`;
        $('r-time').textContent = `${Math.floor(sec / 60)}分${sec % 60}秒`;
        $('r-got').innerHTML = R.RESULTS.map((x) => `<li class="${got.includes(x.id) ? 'on' : ''}" style="--c:${x.color}">${got.includes(x.id) ? PK.esc(x.title) : '？？？'}</li>`).join('');
        $('r-count').textContent = `${got.length} / ${R.RESULTS.length}`;
        $('ov-result').hidden = false;
        $('btn-share').onclick = () => PK.shareX({
            text: `『注文の多い料理店』3D脱出\n${r.door}で…\n結果は「${r.title}」でした。（証拠 ${clues}/${R.EVIDENCE_TOTAL}）\nあなたは何枚目の扉で気づく？\n#ピクタフ #注文の多い料理店`,
            url: `${BASE}r/${id}/`, game: SLUG, result: id
        });
    }, 500);
}
$('btn-again').addEventListener('click', () => { location.reload(); });

/* ---------- はじまり ---------- */
$('btn-start').addEventListener('click', async () => {
    audio(); if (AC && AC.state === 'suspended') AC.resume();
    $('ov-start').hidden = true;
    S.started = true; S.t0 = performance.now(); controlsOn = true;
    PK.track('start', { game: SLUG });
    updateHUD();
    $('hud').hidden = false;
    say(OPENING);
});
$('hud-sound').addEventListener('click', () => {
    muted = !muted;
    $('hud-sound').textContent = muted ? '🔇' : '🔊';
    if (master) master.gain.value = muted ? 0 : 0.9;
});

function loop() {
    const dt = Math.min(0.05, clock.getDelta());
    if (walkTo) { P.z += (walkTo.z - P.z) * dt * 0.8; P.x += (walkTo.x - P.x) * dt * 2; P.pitch *= 0.95; }
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
}

async function init() {
    const all = DOORS.map((d) => d.front + d.back).join('') + '山猫軒西洋料理店本日の献立若い紳士の二名様分RESTAURANTWILDCATHOUSE';
    try {
        await Promise.race([
            Promise.all([
                document.fonts.load(`800 60px "Shippori Mincho B1"`, all),
                document.fonts.load(`700 60px "Shippori Mincho B1"`, all)
            ]),
            sleep(3500)
        ]);
    } catch (e) { }
    buildForest();
    buildHouse();
    buildDoors();
    buildProps();
    resize();
    loop();
    $('loading').hidden = true;
    $('btn-start').disabled = false;
    if (window.__CHUMON_DEBUG) window.__G = { P, S, doorObjs, done, found, finish, doIA, interactables, tryDoor, chooseCry, chooseSalt };
}
init();

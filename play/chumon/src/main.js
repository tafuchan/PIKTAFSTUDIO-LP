/* 注文の多い料理店 - 一人称3D脱出（three.js） */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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

/* ---------- 画像（Codex で描いたテクスチャ） ---------- */
const IMG = {};
const TEX_NAMES = ['tex_ground', 'tex_brick', 'tex_roof', 'wall_0', 'wall_1', 'wall_2', 'wall_3', 'wall_4', 'wall_5',
    'floor_a', 'floor_b', 'paper', 'painting', 'door_paint', 'door_black', 'door_wood', 'door_final', 'menu', 'sky', 'board', 'susuki', 'tree'];
function loadImages() {
    return Promise.all(TEX_NAMES.map((n) => new Promise((res) => {
        const im = new Image();
        im.onload = () => { IMG[n] = im; res(); };
        im.onerror = () => res();
        im.src = 'tex/' + n + '.webp';
    })));
}
function tex(name, rx, ry, mirror) {
    const im = IMG[name];
    if (!im) return null;
    const t = new THREE.Texture(im);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (rx) {
        t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
    }
    t.needsUpdate = true;
    return t;
}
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
function drawText(g, text, w, h, o) {
    const pad = o.pad || 70;
    let size = o.size || 120, lines;
    for (; size > 24; size -= 4) {
        g.font = `800 ${size}px ${o.font || SIGN_FONT}`;
        lines = wrapText(g, text, w - pad * 2);
        if (lines.length * size * 1.35 <= h - pad * 2) break;
    }
    g.fillStyle = o.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = 12; }
    const lh = size * 1.35, top = (o.cy || h / 2) - (lines.length - 1) * lh / 2;
    lines.forEach((l, i) => g.fillText(l, w / 2, top + i * lh));
    g.shadowBlur = 0;
}
// 貼り紙（古い紙に字）
function signTex(text, o) {
    const w = o.w || 1024, h = o.h || 768;
    return canvasTex(w, h, (g) => {
        if (o.bg === 'paper') {
            if (IMG.paper) g.drawImage(IMG.paper, 0, 0, w, h); else { g.fillStyle = '#FFF6DE'; g.fillRect(0, 0, w, h); }
            g.strokeStyle = o.border || o.ink; g.lineWidth = 8; g.strokeRect(30, 30, w - 60, h - 60);
        } else if (o.bg) {
            g.fillStyle = o.bg; g.fillRect(0, 0, w, h);
            if (o.border) { g.strokeStyle = o.border; g.lineWidth = 10; g.strokeRect(22, 22, w - 44, h - 44); }
        }
        drawText(g, text, w, h, o);
    });
}
// 腰板（濃い木のパネル）
const WAINSCOT = () => {
    const t = canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = '#7A4A3A'; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,30,20,${Math.random() * 0.15})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 3); }
        g.strokeStyle = '#5A3226'; g.lineWidth = 10; g.strokeRect(24, 28, w - 48, h - 56);
        g.strokeStyle = 'rgba(255,220,190,0.25)'; g.lineWidth = 3; g.strokeRect(32, 36, w - 64, h - 72);
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
};
// 板の床
const PLANKS = () => {
    const t = canvasTex(256, 256, (g, w, h) => {
        for (let i = 0; i < 8; i++) {
            g.fillStyle = ['#B4754E', '#A86A45', '#BC7F55', '#AE7049'][i % 4]; g.fillRect(i * 32, 0, 32, h);
            g.fillStyle = 'rgba(70,35,20,0.5)'; g.fillRect(i * 32, 0, 2, h);
            g.fillRect(i * 32, (i * 97) % h, 32, 2);
        }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
};
// レースのカーテン
const LACE = () => canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = 'rgba(255,255,255,0.72)'; g.fillRect(0, 0, w, h - 18);
    g.fillStyle = 'rgba(255,255,255,0.0)';
    g.globalCompositeOperation = 'destination-out';
    for (let y = 18; y < h - 30; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < w; x += 22) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let x = 0; x < w; x += 16) { g.beginPath(); g.arc(x + 8, h - 18, 8, 0, Math.PI); g.fill(); }
});

const M = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
function put(obj, x, y, z, parent) { obj.position.set(x, y, z); (parent || scene).add(obj); return obj; }
function shade(hex, k) {
    const c = new THREE.Color(hex);
    c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
    return '#' + c.getHexString();
}

/* ---------- 森 ---------- */
const forest = new THREE.Group(); scene.add(forest);
const house = new THREE.Group(); scene.add(house);
function rand(a, b) { return a + Math.random() * (b - a); }

function buildForest() {
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 48), M('#FFFFFF', { map: tex('tex_ground', 26, 26) }));
    ground.rotation.x = -Math.PI / 2;
    forest.add(ground);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 22), M('#E8D3AC', {
        map: canvasTex(64, 512, (g, w, h) => {
            g.fillStyle = '#E8D3AC'; g.fillRect(0, 0, w, h);
            for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(150,110,80,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        }), transparent: true, opacity: 0.92
    }));
    path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 15);
    forest.add(path);

    // 空と山（ぐるりと囲む円筒）
    if (IMG.sky) {
        const st = tex('sky', 3, 1, true);
        const sky = new THREE.Mesh(new THREE.CylinderGeometry(85, 85, 64, 48, 1, true),
            new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false }));
        sky.position.y = 64 / 2 - 7;
        forest.add(sky);
    }

    // すすき（十字に組んだ板に絵を貼る）
    const p1 = new THREE.PlaneGeometry(0.95, 1.38); p1.translate(0, 0.69, 0);
    const p2 = p1.clone(); p2.rotateY(Math.PI / 2);
    const blade = mergeGeometries([p1, p2]);
    const N = 950;
    const sm = IMG.susuki
        ? new THREE.MeshLambertMaterial({ map: tex('susuki'), alphaTest: 0.45, side: THREE.DoubleSide })
        : M('#E9D38A');
    const bm = new THREE.InstancedMesh(blade, sm, N);
    const d = new THREE.Object3D();
    let i = 0;
    while (i < N) {
        const x = rand(-26, 26), z = rand(-44, 34);
        if (Math.abs(x) < 1.5 && z > 3) continue;
        if (Math.abs(x) < 3.6 && z < 4.6) continue;
        d.position.set(x, 0, z);
        d.rotation.set(rand(-0.12, 0.12), rand(0, 6), rand(-0.12, 0.12));
        const s = rand(0.85, 1.6); d.scale.set(s, s, s);
        d.updateMatrix();
        bm.setMatrixAt(i, d.matrix);
        i++;
    }
    forest.add(bm);

    // 木（絵の木を板にして、いつもこちらを向かせる）
    const tm = IMG.tree ? new THREE.SpriteMaterial({ map: tex('tree'), alphaTest: 0.4 }) : null;
    for (let k = 0; k < 60; k++) {
        const x = rand(-36, 36), z = rand(-50, 40);
        if (Math.abs(x) < 6 && z > -40) continue;
        if (!tm) break;
        const sp = new THREE.Sprite(tm);
        const s = rand(5, 8.5);
        sp.scale.set(s, s * 0.97, 1);
        sp.center.set(0.5, 0.02);
        put(sp, x, 0, z, forest);
    }
}

/* ---------- 家 ---------- */
const WALL_H = 3, HALF = 2, DOOR_W = 1.4, DOOR_H = 2.3;
// 部屋ごとの見た目（Codex の場面イメージに合わせる）
const ROOMS = [
    { from: 4, to: -3, wall: 'wall_0', floor: 'floor_a', windows: [['L', 0.4]], light: '#FFE9C8' },
    { from: -3, to: -9, wall: 'wall_1', floor: 'floor_a', windows: [['R', -6.2]], light: '#FFEFD2' },
    { from: -9, to: -15, wall: 'wall_2', floor: 'floor_a', windows: [['L', -12.2]], light: '#FFE9D8' },
    { from: -15, to: -21, wall: 'wall_3', floor: 'floor_a', floorTint: '#D8C4E6', windows: [['L', -18.4]], light: '#FFE2CC' },
    { from: -21, to: -27, wall: 'wall_4', floor: 'planks', windows: [['L', -23.8]], light: '#FFD9A8' },
    { from: -27, to: -33, wall: 'wall_5', floor: 'floor_b', windows: [['L', -30.2]], light: '#FFB0A0', sconces: true }
];
const roomLights = [];
const WOOD = '#6B3F2E';

function addWindow(side, z) {
    const sx = side === 'L' ? -1 : 1;
    const x = sx * (HALF - 0.02);
    const g = new THREE.Group();
    const W = 1.05, H = 1.35, y0 = 1.05;
    // 外の景色
    const view = tex('sky', 0.3, 0.55);
    if (view) view.offset.set(Math.random() * 0.7, 0.08);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), view ? new THREE.MeshBasicMaterial({ map: view, fog: false }) : new THREE.MeshBasicMaterial({ color: '#CFE3F6' }));
    put(pane, 0, y0 + H / 2, 0, g);
    const fm = M('#FFFFFF', { color: '#F7EFE6' });
    for (const [w, h, px, py] of [[W + 0.16, 0.09, 0, y0 + H + 0.04], [W + 0.22, 0.08, 0, y0 - 0.04], [0.08, H, -W / 2 - 0.04, y0 + H / 2], [0.08, H, W / 2 + 0.04, y0 + H / 2], [0.04, H, 0, y0 + H / 2], [W, 0.04, 0, y0 + H * 0.62]]) {
        put(box(w, h, 0.06, fm), px, py, 0.02, g);
    }
    put(box(W + 0.3, 0.05, 0.16, M(WOOD)), 0, y0 - 0.08, 0.06, g);
    // レースのカーテン
    const lace = new THREE.MeshLambertMaterial({ map: LACE(), transparent: true, side: THREE.DoubleSide, depthWrite: false });
    for (const k of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.36, H + 0.25), lace);
        c.rotation.y = k * 0.25;
        put(c, k * (W / 2 - 0.1), y0 + H / 2 + 0.05, 0.09, g);
    }
    put(box(W + 0.4, 0.04, 0.04, M('#C9A24A')), 0, y0 + H + 0.18, 0.1, g);
    g.rotation.y = side === 'L' ? Math.PI / 2 : -Math.PI / 2;
    put(g, x, 0, z, house);
}

function lampShade(color) {
    const g = new THREE.Group();
    const shadeG = new THREE.CylinderGeometry(0.08, 0.22, 0.18, 18, 1, true);
    put(new THREE.Mesh(shadeG, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, emissive: shade(color, 0.22) })), 0, 0, 0, g);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: '#FFF4D6' })), 0, -0.1, 0, g);
    put(box(0.015, 0.3, 0.015, M('#8C6A3C')), 0, 0.26, 0, g);
    return g;
}

function buildHouse() {
    const brick = (rw, rh) => M('#FFFFFF', { map: tex('tex_brick', rw, rh) || null });
    const H = 4.6, L = 38;
    const side = DOOR_W / 2;
    put(box(3 - side, H, 0.3, brick(1.6, 3)), -(side + (3 - side) / 2), H / 2, 4.15, house);
    put(box(3 - side, H, 0.3, brick(1.6, 3)), (side + (3 - side) / 2), H / 2, 4.15, house);
    put(box(DOOR_W, H - DOOR_H, 0.3, brick(0.8, 1.4)), 0, DOOR_H + (H - DOOR_H) / 2, 4.15, house);
    put(box(0.3, H, L, brick(L / 1.8, 3)), -3, H / 2, 4 - L / 2, house);
    put(box(0.3, H, L, brick(L / 1.8, 3)), 3, H / 2, 4 - L / 2, house);
    put(box(6.3, H, 0.3, brick(3.5, 3)), 0, H / 2, 4 - L, house);
    // 土台
    put(box(6.4, 0.35, 0.36, M('#B9A9B8')), 0, 0.17, 4.2, house);
    // 屋根
    const rs = new THREE.Shape();
    rs.moveTo(-3.5, 0); rs.lineTo(3.5, 0); rs.lineTo(0, 2.1); rs.closePath();
    const roofG = new THREE.ExtrudeGeometry(rs, { depth: L + 0.8, bevelEnabled: false });
    const roof = new THREE.Mesh(roofG, M('#FFFFFF', { map: tex('tex_roof', 0.45, 0.45) || null }));
    put(roof, 0, H, 4.4 - L - 0.8, house);
    put(box(7.2, 0.12, 0.2, M('#5A2E5E')), 0, H + 0.02, 4.45, house);
    put(box(0.7, 1.6, 0.7, brick(0.4, 0.9)), 1.6, H + 1.6, -6, house);
    // 正面の窓（中があたたかく光る）
    for (const sx of [-1.95, 1.95]) {
        const wg = new THREE.Group();
        const glow = canvasTex(128, 180, (g, w, h) => {
            const gr = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w);
            gr.addColorStop(0, '#FFF1C4'); gr.addColorStop(1, '#F4A85A');
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
            g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);
            g.fillStyle = 'rgba(120,60,40,0.35)'; g.fillRect(30, h - 40, w - 60, 10);
        });
        put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25), new THREE.MeshBasicMaterial({ map: glow })), 0, 0, 0, wg);
        put(new THREE.Mesh(new THREE.CircleGeometry(0.45, 20, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#FFD98A' })), 0, 0.62, 0, wg);
        const fm = M(WOOD);
        put(box(0.05, 1.3, 0.04, fm), 0, 0, 0.02, wg);
        put(box(0.95, 0.05, 0.04, fm), 0, 0.15, 0.02, wg);
        put(box(1.05, 0.08, 0.12, M('#F7EFE6')), 0, -0.66, 0.04, wg);
        put(wg, sx, 1.75, 4.31, house);
    }
    // 看板（無地の板に字を重ねる）
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.6), new THREE.MeshBasicMaterial({
        map: canvasTex(1024, 528, (g, w, h) => {
            if (IMG.board) g.drawImage(IMG.board, 0, 0, w, h); else { g.fillStyle = '#5B2E63'; g.fillRect(0, 0, w, h); }
            g.fillStyle = '#F5CF62'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6;
            g.font = `800 40px ${SIGN_FONT}`; g.fillText('RESTAURANT　　西洋料理店', w / 2, 128);
            g.font = `800 150px ${SIGN_FONT}`; g.fillText('山猫軒', w / 2, 270);
            g.font = `800 46px ${SIGN_FONT}`; g.fillText('WILDCAT HOUSE', w / 2, 400);
        })
    }));
    put(board, 0, 3.5, 4.32, house);
    // ランプ
    for (const sx of [-1.05, 1.05]) {
        const lg = new THREE.Group();
        put(box(0.05, 0.05, 0.25, M('#2E2620')), 0, 0.2, -0.1, lg);
        put(box(0.2, 0.3, 0.2, new THREE.MeshBasicMaterial({ color: '#FFE3A0' })), 0, 0, 0, lg);
        put(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), M('#2E2620')), 0, 0.22, 0, lg).rotation.y = Math.PI / 4;
        put(lg, sx, 2.45, 4.45, house);
    }
    const porch = new THREE.PointLight('#FFE3B0', 7, 7, 1.6); porch.position.set(0, 2.6, 5.2); house.add(porch);
    put(box(2.6, 0.12, 1.2, M('#E9E1EA')), 0, 0.06, 4.9, house);
    put(box(2.2, 0.12, 0.6, M('#E9E1EA')), 0, 0.18, 4.6, house);

    // 部屋
    const wains = WAINSCOT();
    ROOMS.forEach((r, i) => {
        const len = r.from - r.to, cz = (r.from + r.to) / 2;
        const wm = M('#FFFFFF', { map: tex(r.wall, len / 1.25, WALL_H / 1.25) });
        for (const sx of [-1, 1]) {
            const w = new THREE.Mesh(new THREE.PlaneGeometry(len, WALL_H), wm);
            w.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
            put(w, sx * HALF, WALL_H / 2, cz, house);
            // 腰板と手すり
            const wt = wains.clone(); wt.repeat.set(len / 0.9, 1); wt.needsUpdate = true;
            const wp = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.95), M('#FFFFFF', { map: wt }));
            wp.rotation.y = w.rotation.y;
            put(wp, sx * (HALF - 0.01), 0.475, cz, house);
            put(box(0.05, 0.07, len, M('#5A3226')), sx * (HALF - 0.03), 0.97, cz, house);
            // 天井まわりの飾り
            put(box(0.08, 0.12, len, M('#F4E8DE')), sx * (HALF - 0.04), WALL_H - 0.06, cz, house);
        }
        // 床
        let fmat;
        if (r.floor === 'planks') { const t = PLANKS(); t.repeat.set(2, len / 2); fmat = M('#FFFFFF', { map: t }); }
        else fmat = M(r.floorTint || '#FFFFFF', { map: tex(r.floor, 2, len / 2) });
        const fl = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, len), fmat);
        fl.rotation.x = -Math.PI / 2; put(fl, 0, 0.005, cz, house);
        if (r.floor === 'planks') {
            const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.5, len - 1.4), M('#D2546A', {
                map: canvasTex(128, 512, (g, w, h) => {
                    g.fillStyle = '#C84A5E'; g.fillRect(0, 0, w, h);
                    g.strokeStyle = '#F2C27A'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
                    g.fillStyle = '#E98A7A'; for (let y = 60; y < h; y += 90) { g.beginPath(); g.arc(w / 2, y, 16, 0, 7); g.fill(); }
                })
            }));
            rug.rotation.x = -Math.PI / 2; put(rug, 0, 0.01, cz, house);
        }
        // 天井と梁
        const ce = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, len), new THREE.MeshBasicMaterial({ color: i === 5 ? '#F2D6D2' : '#FBF3EA' }));
        ce.rotation.x = Math.PI / 2; put(ce, 0, WALL_H, cz, house);
        for (let bz = r.from - 0.9; bz > r.to + 0.3; bz -= 1.5) put(box(HALF * 2, 0.12, 0.14, M(WOOD)), 0, WALL_H - 0.06, bz, house);
        // 窓
        (r.windows || []).forEach(([s, z]) => addWindow(s, z));
        // ランプ
        put(lampShade(i === 5 ? '#F7B7B0' : '#FFE6C9'), 0, WALL_H - 0.36, cz, house);
        if (r.sconces) {
            for (const sx of [-1, 1]) for (const zz of [-28.2, -32.2]) {
                const sc = new THREE.Group();
                put(box(0.04, 0.2, 0.08, M('#C9A24A')), 0, 0, 0, sc);
                put(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#FFD0A8' })), sx * -0.1, 0.12, 0, sc);
                put(sc, sx * (HALF - 0.03), 2.1, zz, house);
            }
        }
        const pl = new THREE.PointLight(r.light, 7, 9, 1.4);
        pl.position.set(0, WALL_H - 0.6, cz);
        house.add(pl); roomLights.push(pl);
    });
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ color: '#0E0912', fog: false }));
    put(dark, 0, 1.5, -33.6, house);
}

/* ---------- 扉 ---------- */
const doorObjs = [];
const DOOR_TEX = { paint: 'door_paint', black: 'door_black', wood: 'door_wood', final: 'door_final' };
function buildDoors() {
    DOORS.forEach((d, i) => {
        if (i > 0) {
            const pt = ROOMS[i - 1];
            const wm = M('#FFFFFF', { map: tex(pt.wall, 1.0, WALL_H / 1.25) });
            const sideW = HALF - DOOR_W / 2;
            put(box(sideW, WALL_H, 0.14, wm), -(DOOR_W / 2 + sideW / 2), WALL_H / 2, d.z, house);
            put(box(sideW, WALL_H, 0.14, wm), (DOOR_W / 2 + sideW / 2), WALL_H / 2, d.z, house);
            put(box(DOOR_W, WALL_H - DOOR_H, 0.14, wm), 0, DOOR_H + (WALL_H - DOOR_H) / 2, d.z, house);
            for (const sx of [-1, 1]) put(box(HALF - DOOR_W / 2, 0.95, 0.16, M('#7A4A3A')), sx * (DOOR_W / 2 + (HALF - DOOR_W / 2) / 2), 0.475, d.z, house);
        }
        const fm = M(d.kind === 'glass' ? '#3F7A5A' : WOOD);
        put(box(0.12, DOOR_H + 0.12, 0.22, fm), -DOOR_W / 2 - 0.06, DOOR_H / 2, d.z, house);
        put(box(0.12, DOOR_H + 0.12, 0.22, fm), DOOR_W / 2 + 0.06, DOOR_H / 2, d.z, house);
        put(box(DOOR_W + 0.24, 0.14, 0.24, fm), 0, DOOR_H + 0.07, d.z, house);

        const pivot = new THREE.Group();
        pivot.position.set(-DOOR_W / 2, 0, d.z);
        house.add(pivot);
        const glass = d.kind === 'glass';
        const pg = new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.07); pg.translate(DOOR_W / 2, DOOR_H / 2, 0);
        let pmat;
        if (glass) pmat = new THREE.MeshLambertMaterial({ color: '#BFE8D8', transparent: true, opacity: 0.35 });
        else {
            const dt = tex(DOOR_TEX[d.kind]);
            const face = M(d.tint || '#FFFFFF', { map: dt });
            const edge = M(d.kind === 'black' || d.kind === 'final' ? '#2A1E26' : '#8E6A55');
            pmat = [edge, edge, edge, edge, face, face];
        }
        pivot.add(new THREE.Mesh(pg, pmat));
        if (glass) {
            const gm = M('#3F7A5A'), gold = M('#E2B84A');
            for (const [w, h, x, y] of [[DOOR_W, 0.12, DOOR_W / 2, DOOR_H - 0.06], [DOOR_W, 0.4, DOOR_W / 2, 0.2], [0.12, DOOR_H, 0.06, DOOR_H / 2], [0.12, DOOR_H, DOOR_W - 0.06, DOOR_H / 2], [0.06, DOOR_H, DOOR_W / 2, DOOR_H / 2]]) {
                put(box(w, h, 0.09, gm), x, y, 0, pivot);
            }
            put(box(DOOR_W - 0.24, 0.03, 0.1, gold), DOOR_W / 2, 0.42, 0, pivot);
            put(box(0.03, 0.3, 0.1, gold), DOOR_W / 2 - 0.08, 1.05, 0.03, pivot);
            put(box(0.03, 0.3, 0.1, gold), DOOR_W / 2 + 0.08, 1.05, 0.03, pivot);
        }

        // 表の貼り紙
        const final = d.kind === 'final';
        const sw = final ? 1.12 : glass ? 1.1 : 0.86, sh = final ? 0.42 : glass ? 0.8 : 0.66;
        const front = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({
            map: signTex(d.front, glass
                ? { ink: '#D9A72A', glow: '#FFF3C0', w: 1024, h: 730 }
                : final ? { ink: '#E8E4F0', w: 1024, h: 384, pad: 40 }
                    : { ink: d.ink, bg: 'paper', w: 820, h: 630, pad: 60 }),
            transparent: glass || final, toneMapped: false
        }));
        front.position.set(DOOR_W / 2, final ? 2.04 : glass ? 1.55 : 1.72, glass ? 0.045 : 0.04);
        pivot.add(front);

        // 裏の貼り紙（扉の横の壁、奥側を向く）
        if (d.back) {
            const bp = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.72), new THREE.MeshBasicMaterial({
                map: signTex(d.back, { ink: d.ink === '#F4EEDC' ? '#3A2A34' : d.ink, bg: 'paper', w: 1024, h: 776 })
            }));
            bp.rotation.y = Math.PI;
            put(bp, 1.35, 1.6, d.z - (i === 0 ? 0.02 : 0.09), house);
        }

        let eyes = null;
        if (final) {
            // かぎ穴は扉の絵の中にある（横 29% と 70%、下から 59%）
            eyes = [];
            for (const kx of [0.294, 0.703]) {
                const eye = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: '#46A6FF', fog: false }));
                eye.visible = false;
                const holder = new THREE.Group();
                holder.add(eye);
                put(holder, kx * DOOR_W, DOOR_H * 0.6, 0.04, pivot);
                eyes.push(eye);
            }
        }
        doorObjs.push({ d, i, pivot, angle: 0, target: 0, open: false, locked: false, eyes, passed: false, readShown: false });
    });
}

/* ---------- 小道具と「しらべる」もの ---------- */
const interactables = [];
const done = {};
const found = {};
const props = {};
function addIA(o) { interactables.push(o); return o; }
const WHITE = '#FBF7F2';
const colliders = [];
function pedestal(x, z) {
    colliders.push({ x, z, r: 0.3 });
    const s = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.85, 16), M(WHITE)), 0, 0.45, 0, s);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 18), M(WHITE)), 0, 0.04, 0, s);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.06, 18), M(WHITE)), 0, 0.91, 0, s);
    return put(s, x, 0, z, house);
}

function buildProps() {
    // 額の絵（廊下・右の壁）
    const pic = new THREE.Group();
    put(box(0.05, 0.98, 0.98, M('#D8AE4E')), 0, 0, 0, pic);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tex('painting') }));
    art.rotation.y = -Math.PI / 2; art.position.x = -0.03; pic.add(art);
    put(pic, HALF - 0.03, 1.75, -0.6, house);
    addIA({ kind: 'clue', id: 'painting', anchor: new THREE.Vector3(1.7, 1.6, -0.6), mesh: pic });

    // 楕円の鏡とブラシ（左の壁）
    const mir = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.48, 40), M('#D9AE48', { side: THREE.DoubleSide }));
    ring.scale.set(0.75, 1.15, 1); ring.position.z = 0.01; mir.add(ring);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshLambertMaterial({ color: '#D7EEF8', emissive: '#55708A' }));
    gl.scale.set(0.75, 1.15, 1); mir.add(gl);
    mir.rotation.y = Math.PI / 2;
    put(mir, -HALF + 0.03, 1.75, -6.6, house);
    addIA({ kind: 'clue', id: 'mirror', anchor: new THREE.Vector3(-1.7, 1.6, -6.6), mesh: mir });
    const shelf = new THREE.Group();
    put(box(0.26, 0.05, 0.62, M('#8C5A3C')), 0, 0, 0, shelf);
    for (const zz of [-0.24, 0.24]) put(box(0.04, 0.16, 0.04, M('#8C5A3C')), -0.08, -0.1, zz, shelf);
    put(shelf, -HALF + 0.14, 1.12, -7.9, house);
    const brush = new THREE.Group();
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.5, 8), M('#A0683F'));
    hb.rotation.x = Math.PI / 2; brush.add(hb);
    put(box(0.09, 0.05, 0.2, M('#E9C9A0')), 0, 0.01, -0.3, brush);
    put(box(0.07, 0.03, 0.18, M('#5A3A28')), 0, -0.03, -0.3, brush);
    put(brush, -HALF + 0.16, 1.18, -7.85, house);
    props.brush = brush;
    addIA({ kind: 'order', id: 'brush', anchor: new THREE.Vector3(-1.75, 1.1, -7.9), mesh: brush });

    // 黒い台（細長いテーブル）
    const table = new THREE.Group();
    put(box(0.55, 0.06, 1.7, M('#1E1A22')), 0, 0.82, 0, table);
    for (const [lx, lz] of [[-0.22, -0.78], [0.22, -0.78], [-0.22, 0.78], [0.22, 0.78]]) put(box(0.06, 0.8, 0.06, M('#1E1A22')), lx, 0.4, lz, table);
    put(box(0.5, 0.05, 1.5, M('#2A2430')), 0, 0.22, 0, table);
    put(table, HALF - 0.35, 0, -11.0, house);
    colliders.push({ x: 1.6, z: -10.3, r: 0.3 }, { x: 1.6, z: -11.0, r: 0.3 }, { x: 1.6, z: -11.7, r: 0.3 });
    const gun = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 8), M('#5E6170'));
    barrel.rotation.x = Math.PI / 2; gun.add(barrel);
    put(box(0.08, 0.1, 0.36, M('#9A6440')), 0, -0.02, 0.56, gun);
    gun.visible = false; put(gun, HALF - 0.35, 0.9, -10.9, house);
    props.gun = gun;
    addIA({ kind: 'order', id: 'gun', anchor: new THREE.Vector3(1.6, 0.9, -11.0), mesh: table });

    // 床の爪あと
    const scratch = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.6), new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false,
        map: canvasTex(128, 512, (g, w, h) => {
            g.strokeStyle = 'rgba(90,50,60,0.6)'; g.lineWidth = 5; g.lineCap = 'round';
            for (let y = 20; y < h; y += 110) for (let k = 0; k < 3; k++) {
                g.beginPath(); g.moveTo(30 + k * 24, y); g.lineTo(36 + k * 24, y + 70); g.stroke();
            }
        })
    }));
    scratch.rotation.x = -Math.PI / 2;
    put(scratch, -0.6, 0.012, -12.8, house);
    addIA({ kind: 'clue', id: 'scratch', anchor: new THREE.Vector3(-0.6, 0.6, -12.6), mesh: scratch });

    // 帽子かけ
    const rack = new THREE.Group();
    put(box(0.05, 0.14, 1.5, M('#7A4A3A')), 0, 0, 0, rack);
    for (const pz of [-0.55, 0, 0.55]) {
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.18, 6), M('#E2B84A'));
        peg.rotation.z = Math.PI / 2; put(peg, -0.09, 0, pz, rack);
    }
    put(rack, HALF - 0.03, 1.9, -13.4, house);
    const hatG = (col) => {
        const h = new THREE.Group();
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), M(col)), 0, 0, 0, h);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.16, 16), M(col)), 0, 0.09, 0, h);
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.131, 0.131, 0.04, 16), M('#4A2E2A')), 0, 0.04, 0, h);
        return h;
    };
    const oldhat = hatG('#A69A88');
    oldhat.rotation.z = 0.5;
    put(oldhat, HALF - 0.2, 1.8, -12.85, house);
    addIA({ kind: 'clue', id: 'oldhat', anchor: new THREE.Vector3(1.7, 1.7, -12.85), mesh: oldhat });
    const myhat = hatG('#3B3440'); myhat.rotation.z = 0.5; myhat.visible = false;
    put(myhat, HALF - 0.2, 1.8, -13.4, house);
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, 1.0, 10), M('#8A7A5A'));
    coat.visible = false; put(coat, HALF - 0.22, 1.35, -13.95, house);
    const shoes = new THREE.Group();
    put(box(0.12, 0.1, 0.28, M('#6A3E28')), -0.09, 0.05, 0, shoes);
    put(box(0.12, 0.1, 0.28, M('#6A3E28')), 0.09, 0.05, 0, shoes);
    shoes.visible = false; put(shoes, HALF - 0.4, 0, -14.3, house);
    props.coat = [myhat, coat, shoes];
    addIA({ kind: 'order', id: 'coat', anchor: new THREE.Vector3(1.7, 1.4, -13.8), mesh: rack });

    // 金庫（黒に金の飾り）
    const safe = new THREE.Group();
    put(box(0.75, 1.0, 0.65, M('#1E1C24')), 0, 0.5, 0, safe);
    put(box(0.77, 0.04, 0.67, M('#C9A24A')), 0, 0.98, 0, safe);
    put(box(0.6, 0.04, 0.5, M('#3A3644')), 0, 0.5, 0, safe);
    const sd = new THREE.Group();
    put(box(0.04, 0.9, 0.6, M('#25222C')), 0, 0, 0.3, sd);
    put(box(0.045, 0.5, 0.36, M('#C9A24A')), 0.002, 0, 0.3, sd).scale.set(1, 1, 1);
    put(box(0.05, 0.46, 0.32, M('#25222C')), 0.004, 0, 0.3, sd);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), M('#E2B84A')), 0.03, 0.05, 0.42, sd).rotation.z = Math.PI / 2;
    sd.position.set(0.39, 0.5, -0.3); sd.rotation.y = -1.6;
    safe.add(sd);
    put(safe, -HALF + 0.42, 0, -16.6, house);
    colliders.push({ x: -1.55, z: -16.6, r: 0.45 });
    props.safeDoor = sd;
    addIA({ kind: 'order', id: 'safe', anchor: new THREE.Vector3(-1.6, 0.8, -16.6), mesh: safe });

    // 献立表（黒板に字を重ねる）
    const menu = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.25), new THREE.MeshBasicMaterial({
        map: canvasTex(400, 556, (g, w, h) => {
            if (IMG.menu) g.drawImage(IMG.menu, 0, 0, w, h); else { g.fillStyle = '#2F3B34'; g.fillRect(0, 0, w, h); }
            g.fillStyle = '#F2EEDF'; g.textAlign = 'center';
            g.font = `800 44px ${SIGN_FONT}`; g.fillText('本日の献立', w / 2, 120);
            g.font = `800 34px ${SIGN_FONT}`; g.fillText('若い紳士の', w / 2, 230);
            g.fillRect(90, 262, w - 180, 46);
            g.font = `700 30px ${SIGN_FONT}`; g.fillText('（二名様分）', w / 2, 370);
            g.font = `700 26px ${SIGN_FONT}`; g.fillText('山猫軒', w / 2, 450);
        })
    }));
    menu.rotation.y = -Math.PI / 2;
    put(menu, HALF - 0.02, 1.65, -17.6, house);
    addIA({ kind: 'clue', id: 'menu', anchor: new THREE.Vector3(1.7, 1.55, -17.6), mesh: menu });
    // 丸テーブルと椅子
    const tbl = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.72, 20, 1, true), M('#FFFFFF', { side: THREE.DoubleSide })), 0, 0.4, 0, tbl);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 20), M('#FFFFFF')), 0, 0.76, 0, tbl);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M('#F28FB0')), 0, 0.82, 0, tbl);
    put(tbl, 1.35, 0, -19.0, house);
    colliders.push({ x: 1.35, z: -19.0, r: 0.5 }, { x: 0.7, z: -19.0, r: 0.22 });
    const chair = () => {
        const c = new THREE.Group(); const wm = M('#8A4E32');
        put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), wm), 0, 0.46, 0, c);
        for (const [lx, lz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) put(box(0.03, 0.46, 0.03, wm), lx, 0.23, lz, c);
        put(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 16, Math.PI), wm), 0, 0.78, -0.17, c);
        put(box(0.03, 0.32, 0.03, wm), -0.17, 0.62, -0.17, c); put(box(0.03, 0.32, 0.03, wm), 0.17, 0.62, -0.17, c);
        return c;
    };
    const c1 = chair(); c1.rotation.y = Math.PI / 2; put(c1, 0.7, 0, -19.0, house);

    // クリーム（取っ手つきのガラスの器）
    pedestal(1.25, -20.3);
    const pot = new THREE.Group();
    put(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#E6F6FF', transparent: true, opacity: 0.5, side: THREE.DoubleSide })), 0, 0.2, 0, pot).scale.set(1, 1, 1);
    for (const k of [-1, 1]) put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 14), new THREE.MeshLambertMaterial({ color: '#E6F6FF', transparent: true, opacity: 0.6 })), k * 0.21, 0.14, 0, pot).rotation.y = Math.PI / 2;
    const creamIn = put(new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#FFF9EE')), 0, 0.15, 0, pot);
    put(pot, 1.25, 0.95, -20.3, house);
    props.creamIn = creamIn;
    addIA({ kind: 'order', id: 'cream', anchor: new THREE.Vector3(1.25, 1.1, -20.3), mesh: pot });

    // 耳のクリーム（花がらの小さな壺）
    pedestal(-1.45, -22.2);
    const pot2 = new THREE.Group();
    const flower = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#FFFDF8'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2A0B4'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(10 + k * 22, 32, 6, 0, 7); g.fill(); } });
    put(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), M('#FFFFFF', { map: flower })), 0, 0.1, 0, pot2).scale.set(1, 0.8, 1);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 14), M('#FFFDF8')), 0, 0.2, 0, pot2);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M('#E2B84A')), 0, 0.24, 0, pot2);
    put(pot2, -1.45, 0.95, -22.2, house);
    addIA({ kind: 'order', id: 'ear', anchor: new THREE.Vector3(-1.45, 1.05, -22.2), mesh: pot2 });

    // エプロン
    const apron = new THREE.Group();
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6), M('#E2B84A')), -0.09, 0.32, 0, apron).rotation.z = Math.PI / 2;
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.55), new THREE.MeshLambertMaterial({
        color: '#FFFFFF', side: THREE.DoubleSide,
        map: canvasTex(128, 168, (g, w, h) => {
            g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
            g.fillStyle = '#B49A86';
            for (let k = 0; k < 60; k++) { g.save(); g.translate(Math.random() * w, Math.random() * h); g.rotate(Math.random() * 3); g.fillRect(0, 0, 9, 1.6); g.restore(); }
            g.strokeStyle = '#F2A7B6'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
        })
    }));
    ap.rotation.y = -Math.PI / 2; ap.position.set(-0.04, 0, 0);
    apron.add(ap);
    put(apron, HALF - 0.02, 1.5, -23.9, house);
    addIA({ kind: 'clue', id: 'apron', anchor: new THREE.Vector3(1.7, 1.45, -23.9), mesh: apron });

    // 香水（金ピカの瓶）
    pedestal(0.0, -26.1);
    const bottle = new THREE.Group();
    const goldM = new THREE.MeshLambertMaterial({ color: '#F3C64A', emissive: '#6A4A10' });
    put(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), goldM), 0, 0.11, 0, bottle).scale.set(1, 1.1, 1);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.12, 10), goldM), 0, 0.27, 0, bottle);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#F28FB0')), 0, 0.36, 0, bottle);
    put(bottle, 0.0, 0.95, -26.1, house);
    addIA({ kind: 'order', id: 'perfume', anchor: new THREE.Vector3(0.0, 1.1, -26.1), mesh: bottle });

    // 塩（青い染付の壺）
    pedestal(1.3, -29.0);
    const salt = new THREE.Group();
    const blue = canvasTex(256, 128, (g, w, h) => {
        g.fillStyle = '#F6F8FF'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#2E55B8'; g.fillStyle = '#2E55B8'; g.lineWidth = 4;
        g.fillRect(0, 8, w, 8); g.fillRect(0, h - 16, w, 8);
        for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(32 + k * 64, h / 2, 18, 0, 7); g.stroke(); g.beginPath(); g.arc(32 + k * 64, h / 2, 6, 0, 7); g.fill(); }
    });
    const pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector2(0.06 + Math.sin(t * Math.PI) * 0.16 + t * 0.02, t * 0.36)); }
    put(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M('#FFFFFF', { map: blue })), 0, 0, 0, salt);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 18), M('#FFFFFF', { map: blue })), 0, 0.38, 0, salt);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M('#2E55B8')), 0, 0.42, 0, salt);
    put(salt, 1.3, 0.95, -29.0, house);
    addIA({ kind: 'order', id: 'salt', anchor: new THREE.Vector3(1.3, 1.1, -29.0), mesh: salt });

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
        for (const c of colliders) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true;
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
        const cm = M('#8A7A5A');
        if (IMG.tree) {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('tree'), alphaTest: 0.4 }));
            sp.scale.set(6, 5.8, 1); sp.center.set(0.5, 0.02);
            put(sp, -2.6, 0, -14.5, forest);
        }
        const co = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.28, 0.9, 10), cm);
        put(co, -1.5, 1.7, -13.6, forest);
        put(box(0.9, 0.05, 0.05, M('#6A4A3A')), -1.7, 2.18, -13.6, forest).rotation.z = 0.25;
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
        $('r-img').src = 'img/' + r.img + '.jpg';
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
    await loadImages();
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

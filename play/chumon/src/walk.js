/* 一人称の歩き・見回し。タップで歩く／ドラッグで見る／押しつづけると前へ */
import * as THREE from 'three';
const ease = (t) => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const cruise = (t, a = .14, b = .2) => { const v = 1 / (1 - a / 2 - b / 2); return t < a ? v * t * t / (2 * a) : t < 1 - b ? v * (t - a / 2) : 1 - v * (1 - t) ** 2 / (2 * b); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const angDiff = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;

export class Walker {
    constructor(camera) {
        this.cam = camera; this.x = 0; this.z = 0; this.yaw = 0; this.pitch = 0; this.eye = 1.57; this.vyaw = 0; this.vpitch = 0;
        this.path = []; this.keys = {}; this.hold = 0; this.bob = 0; this.sp = 0; this.poly = []; this.boxes = []; this.tw = null; this.lock = false; this.onStep = null; this.stepAt = 0; this.lean = 0; this.roll = 0;
    }
    setRoom(info) { this.poly = info.poly.map(([x, y]) => [x, -y]); this.boxes = (info.boxes || []).map(([x, y, r]) => [x, -y, r]); this.eye = info.eye || 1.57; }
    place(x, y, yawDeg, pitchDeg) { this.x = x; this.z = -y; this.yaw = -yawDeg * Math.PI / 180; this.pitch = pitchDeg * Math.PI / 180; this.path = []; this.tw = null; }
    /* なめらかに移る。to: {x,z,yaw,pitch,eye}（ラジアン） */
    glide(to, sec) {
        this.path = []; this.vyaw = this.vpitch = 0; const old = this.tw; this.tw = null; if (old) old.done(false);   // 上書きされた移動も、必ず終わらせる
        return new Promise((done) => { this.tw = { t: 0, sec, f: { x: this.x, z: this.z, yaw: this.yaw, pitch: this.pitch, eye: this.eye }, to: { x: this.x, z: this.z, yaw: this.yaw, pitch: this.pitch, eye: this.eye, ...to }, done }; });
    }
    /* 点をつないだ道を、止まらずに歩く。pts: [[x,z]...]（今の場所は自動で入る） */
    ride(pts, to, sec) {
        const p = this.glide(to, sec), end = pts[pts.length - 1]; this.tw.to.x = end[0]; this.tw.to.z = end[1]; this.tw.curve = new THREE.CatmullRomCurve3([[this.x, this.z], ...pts].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); this.tw.len = this.tw.curve.getLength(); return p;
    }
    /* 部屋を移るとき、世界の原点を次の部屋へずらす */
    shift(dx, dz) { this.x -= dx; this.z -= dz; this.path = this.path.map(([x, z]) => [x - dx, z - dz]); if (this.tw) { for (const k of ['f', 'to']) { this.tw[k].x -= dx; this.tw[k].z -= dz; } if (this.tw.curve) this.tw.curve.points.forEach((p) => { p.x -= dx; p.z -= dz; }); } }
    lookAt(v, pitchBias = 0) { const dx = v.x - this.x, dz = v.z - this.z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(v.y - this.eye, Math.hypot(dx, dz)) + pitchBias }; }
    drag(dx, dy) { const k = .0042; this.vyaw = this.vyaw * .4 + dx * k * 26; this.vpitch = this.vpitch * .4 + dy * k * 22; this.yaw += dx * k; this.pitch = Math.max(-1.25, Math.min(1.1, this.pitch + dy * k)); if (this.tw && !this.lock) { const o = this.tw; this.tw = null; o.done(false); } }
    ok(x, z) {
        const r = .25; let inside = false; const P = this.poly;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
            const [ax, az] = P[j], [bx, bz] = P[i];
            if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
            const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
            if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return false;
        }
        return inside && !this.boxes.some(([bx, bz, q]) => { const d = Math.hypot(x - bx, z - bz); return d < q + .16 && d < Math.hypot(this.x - bx, this.z - bz) + 1e-4; });
    }
    goTo(x, z) {
        for (let k = 0; k < 30 && !this.ok(x, z); k++) { x += (this.x - x) * .08; z += (this.z - z) * .08; }
        this.path = [[x, z]];
    }
    update(dt, speed = 2) {
        if (this.tw) {
            const w = this.tw; w.t = Math.min(1, w.t + dt * (this.ff || 1) / w.sec * (w.pace ? (w.pk = damp(w.pk ?? 1, w.pace(), 6, dt)) : 1)); const e = w.curve ? cruise(w.t) : ease(w.t), ez = ease(w.t);
            for (const k of ['pitch', 'eye']) this[k] = w.f[k] + (w.to[k] - w.f[k]) * ez;
            if (w.curve) {      // 進む先を見ながら歩き、終わりぎわに決まった向きへ
                const p = w.curve.getPointAt(e), q = w.curve.getPointAt(Math.min(1, e + .55 / w.len)); this.x = p.x; this.z = p.z;
                const ahead = Math.hypot(q.x - p.x, q.z - p.z) > .05 ? Math.atan2(-(q.x - p.x), -(q.z - p.z)) : w.to.yaw, b = Math.max(0, Math.min(1, (w.t - .62) / .38)), k = b * b * (3 - 2 * b);
                this.yaw += angDiff(this.yaw, ahead + angDiff(ahead, w.to.yaw) * k) * (1 - Math.exp(-(3.2 + 9 * k) * dt)); this.sp = damp(this.sp, w.len / w.sec * Math.min(1, w.t * 7, (1 - w.t) * 5) * 1.2 * (w.pk ?? 1), 8, dt);
            } else {
                this.x = w.f.x + (w.to.x - w.f.x) * e; this.z = w.f.z + (w.to.z - w.f.z) * e; this.yaw = w.f.yaw + angDiff(w.f.yaw, w.to.yaw) * e;
                this.sp = damp(this.sp, Math.hypot(w.to.x - w.f.x, w.to.z - w.f.z) / w.sec, 8, dt);
            }
            if (w.t >= 1) { this.tw = null; w.done(true); }
        } else if (!this.lock) {
            this.yaw += this.vyaw * dt * .35; this.pitch = Math.max(-1.25, Math.min(1.1, this.pitch + this.vpitch * dt * .3));
            this.vyaw = damp(this.vyaw, 0, 9, dt); this.vpitch = damp(this.vpitch, 0, 9, dt);
            const k = this.keys; let f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) + this.hold, s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
            this.yaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * dt * 1.9; this.pitch += ((k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0)) * dt * 1.2;
            let vx = 0, vz = 0; const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
            if (f || s) { this.path = []; const l = Math.max(1, Math.hypot(f, s)); vx = (-sy * f + cy * s) / l; vz = (-cy * f - sy * s) / l; }
            else if (this.path.length) { const [x, z] = this.path[0], dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < .06) this.path.shift(); else { const g = Math.min(1, d / .35 + .15); vx = dx / d * g; vz = dz / d * g; } }
            const want = Math.hypot(vx, vz) * speed; this.sp = damp(this.sp, want, want > this.sp ? 7 : 10, dt);
            if (want > 0) { const n = this.sp / (want / speed) * dt, nx = this.x + vx * n, nz = this.z + vz * n; const ax = this.ok(nx, this.z), az = this.ok(this.x, nz);
                if (this.ok(nx, nz)) { this.x = nx; this.z = nz; } else if (ax) this.x = nx; else if (az) this.z = nz; else this.path = []; }
        }
        // 足どり
        this.bob += this.sp * dt * 4.6;
        if (this.sp > .35 && this.bob - this.stepAt > Math.PI) { this.stepAt = this.bob; this.onStep && this.onStep(); }
        const a = Math.min(1, this.sp / 1.6), t = performance.now() / 1000;
        this.cam.position.set(this.x + Math.cos(this.yaw) * Math.sin(this.bob * .5) * .012 * a, this.eye + Math.abs(Math.sin(this.bob * .5)) * .022 * a + Math.sin(t * 1.5) * .0035, this.z);
        this.cam.rotation.set(this.pitch + this.lean, this.yaw + Math.sin(t * .7) * .0012, this.roll + Math.sin(this.bob * .5) * .0035 * a, 'YXZ');
    }
}

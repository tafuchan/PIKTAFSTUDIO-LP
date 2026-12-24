/* 画面 = 自分の顔。クリーム(r)・水(g)・塩(b) を小さな絵にためて、仕上げの描画で重ねる */
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const NOISE = `float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }`;
const STROKE = `varying vec2 vUv; uniform sampler2D t; uniform vec2 a, b; uniform float asp, rad, cream, water, salt, wipe, seed; ${NOISE}
void main(){ vec4 o = texture2D(t, vUv); vec2 k = vec2(asp, 1.), p = vUv*k, A = a*k, B = b*k, d = B-A; float L = dot(d,d), s = L > 1e-7 ? clamp(dot(p-A,d)/L, 0., 1.) : 0.; vec2 q = p-(A+d*s); vec2 dir = L > 1e-7 ? normalize(d) : vec2(0.,1.); float across = dot(q, vec2(-dir.y, dir.x));
  float e = length(q)/rad; e += (n2(p*26.+seed)-.5)*.34; float in_ = 1.-smoothstep(.72, 1., e);
  // 指のすじと、両わきに寄った盛り上がり
  float bristle = .5+.5*sin(across/rad*15. + n2(p*9.+seed)*2.4); float body = (.34 + .20*bristle + .42*smoothstep(.5,.86,e)*(1.-smoothstep(.88,1.02,e))) * (.8+.4*n2(p*14.-seed));
  o.r = mix(o.r, max(o.r*.45, body), in_ * cream); o.r *= 1. - in_*wipe; o.g *= 1. - in_*wipe; o.b *= 1. - in_*wipe*.9;
  o.g = max(o.g, in_*water*(.5+.5*n2(p*18.+seed)));
  o.b = max(o.b, in_*salt*(.55+.45*n2(p*20.+seed))*(1.-e*.55)); gl_FragColor = o; }`;
const FLOW = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float dt, time, drip, rise, thin, open; ${NOISE}
void main(){ vec4 o = texture2D(t, vUv); vec4 m = (texture2D(t, vUv+vec2(px.x,0.))+texture2D(t, vUv-vec2(px.x,0.))+texture2D(t, vUv+vec2(0.,px.y))+texture2D(t, vUv-vec2(0.,px.y)))*.25;
  o.r = mix(o.r, m.r, min(.5, dt*1.1)); 
  float lane = n2(vec2(vUv.x*22., 3.)), sp = drip*(.4+lane)*smoothstep(.45,.75,lane); vec4 up = texture2D(t, vUv + vec2((n2(vec2(vUv.x*30., vUv.y*12.))-.5)*px.x*1.5, px.y*sp*dt*60.));
  o.g = mix(o.g, up.g, min(1., sp*1.5)) * (1.-dt*.10); o.r = mix(o.r, up.r, min(.6, sp*o.g*1.2)); o.r *= 1. - min(.5, o.g*sp*dt*2.5);
  // 涙: 下からじわじわ
  float lv = rise + .025*sin(vUv.x*7.+time*1.3)*rise + .02*(n2(vec2(vUv.x*5., time*.4))-.5); float w = 1.-smoothstep(lv-.05, lv+.01, vUv.y); o.g = max(o.g, w*.62*step(.001, rise));
  o.r *= 1. - thin*dt*(1.-smoothstep(mix(.34,.45,open), mix(.60,.66,open), length((vUv-.5)*vec2(.95,.92)))); gl_FragColor = max(o - vec4(0.), vec4(0.)); }`;
export class Lens {
    constructor(renderer, post) {
        this.r = renderer; this.post = post; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(256, 512, o); this.b = this.a.clone();
        const U = (e) => ({ t: { value: null }, ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, { value: v }])) });
        this.ms = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: STROKE, uniforms: U({ a: new THREE.Vector2(), b: new THREE.Vector2(), asp: .5, rad: .09, cream: 0, water: 0, salt: 0, wipe: 0, seed: 0 }), depthTest: false, depthWrite: false });
        this.mf = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FLOW, uniforms: U({ px: new THREE.Vector2(1 / 256, 1 / 512), dt: 0, time: 0, drip: 0, rise: 0, thin: 0, open: 0 }), depthTest: false, depthWrite: false });
        this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.ms); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.zones = new Float32Array(6 * 12); this.on = false; this.drip = 0; this.rise = 0; this.thin = 0;
    }
    pass(m) { m.uniforms.t.value = this.a.texture; this.q.material = m; const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.b); this.r.render(this.sc, this.cam); this.r.setRenderTarget(old);[this.a, this.b] = [this.b, this.a]; this.post.u.tLens.value = this.a.texture; }
    wake() { if (this.on) return; this.on = true; const old = this.r.getRenderTarget(), c = this.r.getClearColor(new THREE.Color()), al = this.r.getClearAlpha(); this.r.setClearColor(0, 0); for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(old); this.r.setClearColor(c, al); this.post.u.uLensOn.value = 1; this.zones.fill(0); }
    /* 画面の点 (css px) から点へひと塗り。kind: 'cream' | 'water' | 'salt' | 'wipe'。rad は画面の高さに対する太さ */
    stroke(x0, y0, x1, y1, kind, { rad = .085, amt = 1 } = {}) {
        this.wake(); const w = innerWidth, h = innerHeight, u = this.ms.uniforms; u.a.value.set(x0 / w, 1 - y0 / h); u.b.value.set(x1 / w, 1 - y1 / h); u.asp.value = w / h; u.rad.value = rad; for (const k of ['cream', 'water', 'salt', 'wipe']) u[k].value = k === kind ? amt : 0; u.seed.value = Math.random() * 40; this.pass(this.ms);
        if (kind === 'cream' || kind === 'wipe') { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / 12)), R = rad * h; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let c = 0; c < 6; c++) for (let r = 0; r < 12; r++) if (Math.hypot((c + .5) / 6 * w - x, (r + .5) / 12 * h - y) < R * 1.05) this.zones[r * 6 + c] = kind === 'cream' ? 1 : 0; } }
    }
    /* ふちにだけ残ったクリーム（塗り終わったあとの部屋） */
    rim(amt = .8) { if (this.on) return; const w = innerWidth, h = innerHeight, R = (a, b) => a + Math.random() * (b - a); for (let i = 0; i < 30; i++) { const a = R(0, Math.PI * 2), d = R(.55, .74), l = R(.10, .34), e = a + l, k = R(.96, 1.06), P = (q, r) => { const c = Math.cos(q), s = Math.sin(q), m = Math.max(Math.abs(c), Math.abs(s)) ** .55; return [w * (.5 + r * c / m), h * (.5 + r * s / m)]; }; if (Math.sin(a) > .2 && Math.random() < .35) continue; this.stroke(...P(a, d), ...P(e, d * k), 'cream', { rad: R(.022, .05), amt: R(.55, 1) * amt }); } }
    /* まだ塗れていない所（手のマークで指すため）。0..1 の座標、なければ null */
    gap() { let best = null, bd = 0; for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) if (!this.zones[r * 6 + c]) { let k = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (r + y >= 0 && r + y < 12 && c + x >= 0 && c + x < 6 && !this.zones[(r + y) * 6 + c + x]) k++; if (k > bd) { bd = k; best = [(c + .5) / 6, (r + .5) / 12]; } } return best; }
    get cover() { let s = 0; for (const v of this.zones) s += v; return s / this.zones.length; }
    /* 毎フレーム。drip: 流れ落ちる速さ, rise: 涙の高さ 0..1, thin: 真ん中のクリームがうすれる速さ */
    step(dt, t) { if (!this.on) return; const u = this.mf.uniforms; u.dt.value = Math.min(.05, dt); u.time.value = t; u.drip.value = this.drip; u.rise.value = this.rise; u.thin.value = this.thin; u.open.value = this.open || 0; this.pass(this.mf); }
    off() { this.on = false; this.drip = this.rise = this.thin = this.open = 0; this.post.u.uLensOn.value = 0; this.zones.fill(0); }
}

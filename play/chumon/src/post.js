/* 画面の仕上げ: 色調・レンズ（クリーム、酢、塩、涙）・ぼけ・周辺減光を1回で描く */
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const FS = `
varying vec2 vUv;
uniform sampler2D tScene, tBlur, tLens;
uniform vec2 uRes; uniform float uTime, uBlur, uLensOn, uSour, uVig, uSat, uFade, uWet; uniform vec3 uFadeCol, uTint; uniform float uExpo;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec3 curve(vec3 c){                       // 明るい所だけをやわらかく丸める
  vec3 x = max(c, 0.) * uExpo; const float a = .50;
  vec3 hi = a + (.90-a) * (1. - exp(-(x-a)/(.90-a)));
  return mix(x, hi, step(a, x));
}
void main(){
  vec2 uv = vUv; vec4 L = vec4(0.);
  vec3 n = vec3(0.,0.,1.);
  if (uLensOn > .5) {
    L = texture2D(tLens, uv);
    vec2 e = 1. / vec2(textureSize(tLens, 0));
    float hx = texture2D(tLens, uv + vec2(e.x,0.)).r - texture2D(tLens, uv - vec2(e.x,0.)).r;
    float hy = texture2D(tLens, uv + vec2(0.,e.y)).r - texture2D(tLens, uv - vec2(0.,e.y)).r;
    n = normalize(vec3(-hx*2.6, -hy*2.6, 1.));
    uv += n.xy * .03 * (1. - L.r);
  }
  vec3 c = texture2D(tScene, uv).rgb;
  vec3 b = texture2D(tBlur, uv).rgb;
  c = mix(c, b, clamp(uBlur + L.g * .9, 0., 1.));
  c += b * b * .06;                                   // ほんの少しのにじみ
  c = curve(c * vec3(1.015, .975, 1.02));
  // クリーム: 厚みで不透明、縁に光
  if (uLensOn > .5) {
    float th = smoothstep(.04, .5, L.r);
    float dif = .74 + .34 * dot(n, normalize(vec3(-.45,.65,.6)));
    float sp = pow(max(dot(n, normalize(vec3(-.3,.55,.9))), 0.), 42.) * .35;
    vec3 cream = vec3(1.,.955,.86) * dif + sp;
    c = mix(c, cream, th * (1. - .12 * h21(floor(uv*uRes*.25))));
    c = mix(c, vec3(1.), smoothstep(.55,.9, L.b) * step(.35, h21(floor(uv*uRes*.3))) * .85);
  }
  c = mix(c, c * vec3(.93,1.03,.62) + vec3(.02,.035,0.), uSour);
  vec2 q = vUv - .5; q.x *= .75; float v = smoothstep(.38, .86, length(q)*1.18);
  c = mix(c, c * uTint, v * uVig);
  float l = dot(c, vec3(.2126,.7152,.0722));
  c = mix(vec3(l), c, uSat);
  c = mix(c, c + vec3(.05,.015,.06) * (1.-c), 1. - smoothstep(0., .24, l));   // 影は紫よりに
  c = mix(c, uFadeCol, uFade);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1./2.4)) - .055, step(.0031308, c));
  c += (h21(vUv*uRes + fract(uTime)) - .5) / 200.;
  gl_FragColor = vec4(c, 1.);
}`;
const BL = `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv+d*1.385).rgb + texture2D(t, vUv-d*1.385).rgb) * .316; c += (texture2D(t, vUv+d*3.23).rgb + texture2D(t, vUv-d*3.23).rgb) * .0703; gl_FragColor = vec4(min(c, 4.), 1.); }`;

export class Post {
    constructor(renderer) {
        this.r = renderer;
        const o = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
        this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, samples: 4 });
        this.b1 = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
        this.b2 = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: false });
        this.u = {
            tScene: { value: this.main.texture }, tBlur: { value: this.b1.texture }, tLens: { value: null }, uRes: { value: new THREE.Vector2() },
            uTime: { value: 0 }, uBlur: { value: 0 }, uLensOn: { value: 0 }, uSour: { value: 0 }, uVig: { value: .38 }, uSat: { value: 1.04 }, uWet: { value: 0 },
            uFade: { value: 1 }, uFadeCol: { value: new THREE.Color('#1b0f18') }, uTint: { value: new THREE.Color(.66, .5, .62) }, uExpo: { value: 1.04 }
        };
        this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.u, depthTest: false, depthWrite: false });
        this.bm = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: BL, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
        this.sc = new THREE.Scene(); this.sc.add(this.quad);
        this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    size(w, h) { this.main.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.b1.setSize(a, b); this.b2.setSize(a, b); this.u.uRes.value.set(w, h); }
    pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
    render(scene, camera) {
        const r = this.r, B = this.bm.uniforms;
        r.setRenderTarget(this.main); r.render(scene, camera);
        const k = this.u.uBlur.value > .02 ? 1.6 : 1;
        B.t.value = this.main.texture; B.d.value.set(k / this.b1.width, 0); this.pass(this.bm, this.b2);
        B.t.value = this.b2.texture; B.d.value.set(0, k / this.b1.height); this.pass(this.bm, this.b1);
        this.pass(this.mat, null);
    }
}

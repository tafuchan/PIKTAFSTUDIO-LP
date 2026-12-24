/* もうひとりの紳士。骨は全部「世界と同じ向き」で作ってあるので、回転はそのまま前後左右になる
   +X = 彼の左、+Y = 上、+Z = 彼の正面 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { LightProbeGenerator } from 'three/examples/jsm/lights/LightProbeGenerator.js';
import { tex } from './materials.js';
const V3 = THREE.Vector3, Qn = THREE.Quaternion, C01 = (x) => Math.max(0, Math.min(1, x)), SS = (a, b, x) => { const t = C01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), wrap = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const light = { uSH: { value: Array.from({ length: 9 }, () => new V3()) }, uKeyD: { value: new V3(0, 1, 0) }, uKeyC: { value: new THREE.Color(0, 0, 0) } };
/* 顔や服のようす: uCr = 紙くずのようなしわ, uSt = (クリーム, 酢, 塩)。どれも 0..1 */
const state = { uCr: { value: 0 }, uSt: { value: new V3() }, uEar: { value: new THREE.Vector2() } };
const KA = 4.0, KB = 4.4; {
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, planes = (n, K, tilt, off, sg) => Array.from({ length: n }, (_, i) => {
        const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + rnd() * .5, r = Math.sqrt(1 - y * y), c = new V3(Math.cos(a) * r, y, Math.sin(a) * r + .45).normalize().multiply(new V3(.135, .135, .130)); c.x += (rnd() - .5) * .02; c.y += (rnd() - .5) * .02;
        const g = new V3(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(tilt * (.5 + .5 * rnd())), o = (rnd() - .5) * off; return new THREE.Vector4(g.x - sg * 2 * K * c.x, g.y - sg * 2 * K * c.y, g.z - sg * 2 * K * c.z, o - g.dot(c) + sg * K * c.lengthSq()); });
    state.uFa = { value: planes(30, KA, .46, .010, 1) }; state.uFb = { value: planes(38, KB, .40, .006, -1) };
}
const FX = `
#define KA ${KA.toFixed(1)}
#define KB ${KB.toFixed(1)}
uniform float uCr; uniform vec3 uSt;
float h1(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 h3(vec3 p){ return vec3(h1(p), h1(p+17.3), h1(p+41.7)); }
vec4 nz(vec3 x){ vec3 i = floor(x), f = x-i, u = f*f*f*(f*(f*6.-15.)+10.), du = 30.*f*f*(f*(f-2.)+1.);   // (傾き, 値)
  float a=h1(i), b=h1(i+vec3(1,0,0)), c=h1(i+vec3(0,1,0)), d=h1(i+vec3(1,1,0)), e=h1(i+vec3(0,0,1)), f1=h1(i+vec3(1,0,1)), g=h1(i+vec3(0,1,1)), h=h1(i+vec3(1,1,1));
  float k1=b-a, k2=c-a, k3=e-a, k4=a-b-c+d, k5=a-c-e+g, k6=a-b-e+f1, k7=-a+b+c-d+e-f1-g+h;
  return vec4(du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z, k2+k5*u.z+k4*u.x+k7*u.z*u.x, k3+k6*u.x+k5*u.y+k7*u.x*u.y), a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z); }
/* 折り目: たくさんの平らな面のうち、いちばん内側の面（山の折り目）といちばん外側の面（谷の折り目）を足す */
uniform vec4 uFa[30], uFb[38];
vec4 crum(vec3 p0, out float v){ vec3 p = p0 - vec3(0.,1.50,.005); float a = 9., a2 = 9., b = -9., b2 = -9.; vec3 ga = vec3(0.), gb = vec3(0.), ga2 = vec3(0.), gb2 = vec3(0.);
  for (int i = 0; i < 30; i++) { float q = dot(p, uFa[i].xyz) + uFa[i].w; if (q < a) { a2 = a; ga2 = ga; a = q; ga = uFa[i].xyz; } else if (q < a2) { a2 = q; ga2 = uFa[i].xyz; } }
  for (int i = 0; i < 38; i++) { float q = dot(p, uFb[i].xyz) + uFb[i].w; if (q > b) { b2 = b; gb2 = gb; b = q; gb = uFb[i].xyz; } else if (q > b2) { b2 = q; gb2 = uFb[i].xyz; } }
  float da = (a2-a)/max(length(ga2-ga), .01), db = (b-b2)/max(length(gb-gb2), .01); v = exp(-db*db*3.0e5) - exp(-da*da*3.0e5);
  return vec4(ga + gb + p*2.*(KA-KB), a + b + dot(p,p)*(KA-KB)); }
/* 生クリーム: ひげそりの泡のように、顔・手・足をなめらかにおおう。目・口・鼻の穴だけあけて、鼻先・ほお・あご・おでこに小さな角（つの）。
   戻り値 = 厚み(m)、d = ふちからの距離(m。0 より内側がクリーム)。uSt.x が増えると、ほお（手がまるくなでる所）から外へ広がる */
uniform vec2 uEar;
float el(vec2 q, vec2 r){ return (length(q/r) - 1.)*min(r.x, r.y); }
float horn(vec2 q, float R, float h){ float s = max(0., 1. - length(q)/R); return h*s*s*(1.6 - .6*s); }
float creamH(vec3 p, float k, out float d){
  float ax = abs(p.x), T, H = 0.;
  if (p.y > 1.3) { float e = el(vec2(p.z+.018, p.y-1.495), vec2(.034,.046)); if (ax > .118 && e < .012) { d = min(mix(-.03, .050, p.x > 0. ? uEar.x : uEar.y) - length(vec2(p.z+.018, p.y-1.495)), .012); T = .0045; if (d < -.002) d = max(d, min(min(-e, 0.), d)); }
    else { d = min(p.z + .030 + .005*sin(p.y*85.+1.), p.y - 1.376 + .32*max(0., .06-p.z) + .0055*sin(p.x*95.+.6) + .004*sin(p.x*170.)); float r = length(vec2(ax-.070, p.y-1.455)), bl; { vec2 w = vec2(p.x*78. + p.z*50.*sign(p.x) + 1.1*sin(p.y*52.+1.), p.y*74. + 1.2*sin(p.x*47.+p.z*30.+.5)); w = sin(w + vec2(.9, 0.)); w = sqrt(w*w + .10); bl = min(1., w.x*w.y*1.05); bl = mix(bl, .7, max(.9*(1.-smoothstep(.034,.062,r)), (1.-smoothstep(.020,.045,ax))*smoothstep(1.425,1.45,p.y))); } d += .0060*(bl-.6); T = (.0056 + .0046*bl)*(1. - .92*smoothstep(1.475, 1.495, p.y)*(1.-smoothstep(.005, .030, p.z))) + .0010*sin(r*380. + atan(p.y-1.455, ax-.070))*(1. - smoothstep(.030, .058, r));
      if (p.z > .02) { d = min(d, min(el(vec2(ax-.0555, p.y-1.5235), vec2(.0235,.0140)), el(vec2(p.x, p.y-1.4405 - 5.*p.x*p.x), vec2(.041,.0115)))); T *= (1. - .85*smoothstep(1.590, 1.618, p.y + .28*max(0., abs(p.x-.04)-.03))) * mix(.10, 1., smoothstep(.75, 1.7, length(vec2(ax-.058, p.y-1.563)/vec2(.038,.012))));
        H = horn(vec2(p.x, p.y-1.493), .026, .020) + horn(vec2(ax-.082, p.y-1.462), .034, .016) + horn(vec2(p.x-.004, p.y-1.408), .030, .017) + horn(vec2(p.x+.004, p.y-1.590), .026, .010); }
      d = min(d, mix(-.03, .235, k) - r + .007*sin(p.x*110.+p.y*60.)*(1.-k)); } }
  else if (p.y > .7) { float s = dot(vec2(ax-.565, p.y-.915), vec2(.7526,-.6585)); d = min(s + .050 + .005*sin(p.z*170. + p.y*60.), s - mix(.18, -.08, min(1., k*2.5))); T = .0026 + .0055*exp(-(s+.028)*(s+.028)*3200.)*(1. + .15*sin(s*420.)); }
  else { d = min(.158 - p.y + .006*sin(p.x*120. + p.z*70.), p.z + mix(-.24, .16, clamp(k*1.6-.6, 0., 1.))); T = .0040 + .0055*exp(-(p.y-.132)*(p.y-.132)*3200.) + .0006*sin(p.y*300.); }
  float u = clamp(d/.011, 0., 1.); u *= 2.-u; return u*(T + H*u); }
vec4 creamF(vec3 p, float k, out float d){ float q; const float e = .0011; float h = creamH(p, k, d); return vec4((vec3(creamH(p+vec3(e,0,0), k, q), creamH(p+vec3(0,e,0), k, q), creamH(p+vec3(0,0,e), k, q)) - h)/e, h); }
/* つぶ（しずく・塩）: マス目に1つずつ */
vec4 grains(vec3 p, float cell, float dens, float r0, float r1, vec3 sq, out float id){ vec3 q = p/cell, b = floor(q-.5); vec4 o = vec4(0.); id = 0.;
  for (int i = 0; i < 8; i++) { vec3 c = b + vec3(i&1, (i>>1)&1, (i>>2)&1), h = h3(c); if (h.x*.999 > dens) continue; vec3 d = (q - c - .5 - (h.yzx-.5)*.6)*sq; float r = mix(r0, r1, fract(h.z*7.7)), l = dot(d,d)/(r*r); if (l < 1.) { float hh = r*sqrt(1.-l); if (hh > o.w) { o = vec4(-d*sq/max(hh, r*.35), hh); id = fract(h.y*13.1+h.z); } } } return o; }
`;
const HEAD = /skin|hair|white|iris|ink|mouth|tongue|lip|tear/, FXM = /skin|hair|shirt/;

async function material(name, d) {
    const m = new THREE.MeshStandardMaterial({ name, color: d.color || '#ffffff', roughness: d.rough, metalness: d.metal || 0, vertexColors: true, envMapIntensity: 1 }); const map = d.tex ? await tex(d.tex) : null;
    const skin = /skin/.test(name), hair = /hair/.test(name), head = HEAD.test(name), fx = FXM.test(name), face = head && !skin && !hair;
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, light, state, { tM: { value: map }, uMS: { value: 1 / (d.size || 1) } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP, vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRN = normal;').replace('#include <color_vertex>', `#include <color_vertex>\n${/shirt|tweed/.test(name) ? '{ float ax = abs(position.x), m = smoothstep(.10,.16,ax)*(1.-smoothstep(.42,.50,ax))*smoothstep(.93,.99,position.y); vColor.rgb = mix(vColor.rgb, vec3(1.) - (vec3(1.)-vColor.rgb)*.16, m); }' : ''}`);
        if (head) s.vertexShader = s.vertexShader.replace('varying vec3 vRP, vRN;', 'varying vec3 vRP, vRN;' + FX).replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
          { float hw = uCr*smoothstep(1.350,1.405,position.y), v; if (hw > .001) { vec3 dd = normalize(transformed-vec3(0.,1.50,.005)); hw *= 1. - .92*step(.05, transformed.z)*(1.-smoothstep(.75, 1.6, length((transformed.xy-vec2(0.,1.425))/vec2(.062,.034)))); transformed += dd*hw*(crum(transformed, v).w - .009 ${face ? '+ .0052' : hair ? '+ .0015' : ''}); }${/lip|mouth|tongue/.test(name) ? ' transformed.z += uCr*' + (/lip/.test(name) ? '.011' : '.009') + ';' : ''}
          ${skin ? 'if (uSt.x > .001) { float d, h = creamH(position, uSt.x, d); transformed += normal*h + vec3(.12,.55,0.)*max(h-.012, 0.); }' : ''} }`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP, vRN; uniform vec3 uSH[9]; uniform vec3 uKeyD, uKeyC; uniform sampler2D tM; uniform float uMS;' + (fx ? FX : ''))
            .replace('#include <map_fragment>', map ? `vec3 tw = pow(abs(normalize(vRN)), vec3(5.)); tw /= tw.x+tw.y+tw.z; vec3 rp = vRP*uMS;
              diffuseColor.rgb *= texture2D(tM, rp.zy).rgb*tw.x + texture2D(tM, rp.xz).rgb*tw.y + texture2D(tM, rp.xy).rgb*tw.z;` : '')
            .replace('#include <color_fragment>', `#include <color_fragment>
              ${fx ? `vec3 fG = vec3(0.); float fR = -1., fK = 0., pap = 0., cre = 0.; vec2 fS = vec2(0., 20.); vec3 fp = vRP;
              ${skin || hair ? `if (uCr > .001) { float hw = uCr*smoothstep(1.350,1.405,fp.y), v; if (hw > .001) { vec4 c = crum(fp, v); fG += c.xyz*hw*${skin ? '1.' : '.7'}; ${skin ? 'pap = hw; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.,.93,.82), diffuseColor.rgb*1.15, .20), hw*.88); cre = -v*hw;' : ''} } }` : ''}
              float aw = length(fwidth(fp)), far = smoothstep(.0012, .0045, aw), cv = 0.;
              ${skin ? `vec3 bare = diffuseColor.rgb; if (uSt.x > .001) { float d; vec4 c = creamF(fp, uSt.x, d); cv = smoothstep(-aw*.5, aw*.8 + .0006, d); pap = max(pap, .75*smoothstep(-.016, -.002, d)); fG = fG*mix(1.,.8,cv) + c.xyz*cv; bare *= mix(vec3(1.), vec3(.90,.84,.84), smoothstep(-.012, 0., d)); diffuseColor.rgb = mix(bare, vec3(1.,.985,.945)*mix(1., vColor.g, .35), cv); fR = mix(${d.rough.toFixed(2)}, .36, cv); fS = vec2(.26*cv, 24.); } diffuseColor.rgb *= 1. + cre*mix(.16, .10, cv);` : ''}
              if (uSt.y > .001) { float w = uSt.y;
                ${hair ? 'diffuseColor.rgb *= mix(1., .50, w); fR = mix(.32, .15, w); fS = vec2(.10*w, 22.);' : skin ? 'diffuseColor.rgb *= mix(vec3(1.), vec3(.93,.88,.82), w*(1.-cv)); fR = mix(fR < 0. ? .62 : fR, .30, w*.8); if (cv < .5) fS = vec2(.14*w, 18.);' : 'float n = nz(fp*vec3(13.,8.,13.)+3.).w + .30*smoothstep(1.0,1.32,fp.y); float ww = smoothstep(1.05-.55*w, 1.15-.55*w, n); diffuseColor.rgb *= mix(vec3(1.), vec3(.93,.91,.80), ww); fR = mix(.9, .50, ww);'}
                ${skin || hair ? `float s1, s2; vec4 a = grains(fp, .0190, w*${skin ? 'mix(.26,.09,cv)' : '.34'}, .16, .30, vec3(1.,.60,1.), s1), b = grains(fp+3.1, .0090, w*${skin ? 'mix(.12,.0,cv)' : '.26'}, .16, .30, vec3(1.,.8,1.), s2); if (b.w*.009 > a.w*.019) a = b; float dr = smoothstep(0.,.10,a.w); if (dr > 0.) { fG = mix(fG, a.xyz*.75, dr); diffuseColor.rgb *= mix(1., 1.08 - .30*clamp(a.y,-.6,.6), dr); fS = mix(fS, vec2(1.6, 70.), dr); ${hair ? 'diffuseColor.rgb += .05*dr;' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95,.84,.46), dr*.55);'} fR = mix(fR, .045, dr); }` : ''} }
              if (uSt.z > .001) { float cl = smoothstep(.30,.72, nz(fp*26.+5.).w) * ${skin ? 'mix(.15,1.,cv)' : '(.10+.75*smoothstep(-.1,.75,normalize(vRN).y))'}; float dn = uSt.z*cl, s1, s2; vec4 a = grains(fp, .0062, dn*.95, .24, .40, vec3(1.), s1), b = grains(fp+1.7, .0110, dn*.42, .20, .34, vec3(1.,.8,1.1), s2); if (b.w*1.77 > a.w) { a = b; s1 = s2; }
                float g = step(.02, a.w)*(1.-far); vec3 rn = normalize(h3(vec3(s1*91.,s1*37.,3.))-.5); fG = mix(fG, a.xyz*.25 + rn*.85, g); vec3 sc = mix(vec3(.80,.82,.86), vec3(1.), fract(s1*5.3)) ; diffuseColor.rgb = mix(diffuseColor.rgb, sc, max(g, far*dn*${hair ? '.10' : '.40'})); fR = mix(fR < 0. ? ${d.rough.toFixed(2)} : fR, .16, g); fK = g*step(.62, fract(s1*9.1));  }` : ''}`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${fx ? 'if (fR >= 0.) roughnessFactor = fR;' : ''}`)
            .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fx ? `if (uCr + uSt.x + uSt.y + uSt.z > .001) { vec3 px = dFdx(vRP), py = dFdy(vRP), sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gg = sign(dt)*(dot(fG,px)*r1 + dot(fG,py)*r2); vec3 n0 = normal; normal = normalize(abs(dt)*normal - gg*.9); float rl = clamp(1. + 1.15*dot(normal-n0, vec3(-.42,.76,.40)), .45, 1.5); diffuseColor.rgb *= pow(vec3(rl), vec3(.75,1.05,1.1)); }` : ''}`)
            .replace('#include <lights_fragment_maps>', `
              vec3 wN = transformDirectionByInverseViewMatrix(geometryNormal, viewMatrix); vec3 sh = max(shGetIrradianceAt(wN, uSH), vec3(0.)); float kd = dot(wN, uKeyD);
              irradiance += sh * 1.45 + uKeyC * (max(kd, 0.) * .75 + ${/skin/.test(name) ? '.35 * pow(max(kd*.5+.5, 0.), 2.)' : '0.'});
              ${/skin/.test(name) ? 'irradiance += vec3(.16,.05,.03) * dot(sh, vec3(.33)) * (1. - abs(dot(geometryNormal, geometryViewDir)));' : ''}
              irradiance += vec3(.22,.15,.19)*(1. - smoothstep(0., .8, dot(sh, vec3(.33))));
              ${skin ? 'float wh = max(cv, pap*.55); if (wh > .001) { float Y = dot(irradiance, vec3(.42,.36,.22)); irradiance = mix(irradiance, mix(vec3(Y)*vec3(1.08,1.,.91), irradiance, .14)*1.22 + vec3(.62,.56,.50), wh); }' : ''}
              ${/tear/.test(name) ? 'irradiance = vec3(dot(irradiance, vec3(.33)))*vec3(.75,1.,1.2) + vec3(.55,.95,1.25);' : ''}
              ${fx ? 'if (fS.x > .001) reflectedLight.indirectSpecular += (dot(sh, vec3(.33))*.9 + dot(uKeyC, vec3(.2))) * fS.x * vColor.r * pow(max(dot(reflect(-geometryViewDir, geometryNormal), vec3(-.42,.66,.62)), 0.), fS.y);' : ''}
              #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
                radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * vColor.r${fx ? ' * (1. + 2.5*fK)' : ''};
              #endif`);
    };
    m.customProgramCacheKey = () => 'gent' + (map ? 't' : '') + (skin ? 's' : hair ? 'h' : fx ? 'c' : /tweed/.test(name) ? 'w' : /tear/.test(name) ? 'd' : /lip/.test(name) ? 'l' : /mouth|tongue/.test(name) ? 'm' : face ? 'f' : ''); return m;
}

const REST = {}, EAR = new V3();
export class Gent {
    static async load() {
        const g = new Gent(); const [f, info] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('a/gent/room.glb'), fetch('a/gent/room.json').then((r) => r.json())]);
        g.root = new THREE.Group(); g.body = f.scene; g.root.add(g.body); g.bone = {}; g.part = {}; g.faces = []; const mats = {};
        f.scene.traverse((o) => { if (o.isBone) g.bone[o.name.replace(/\./g, '')] = o; if (o.isMesh && !mats[o.material.name]) mats[o.material.name] = null; });
        await Promise.all(Object.keys(mats).map(async (n) => { mats[n] = await material(n, info.mats[n]); }));
        f.scene.traverse((o) => { if (!o.isMesh) return; o.material = mats[o.material.name]; o.frustumCulled = false; o.userData.pass = true; o.raycast = () => { }; const k = (o.name + ' ' + (o.parent.name || '')).match(/gent_(\w+?)(?:_\d+)?\b/); (g.part[k ? k[1].replace(/_\d+$/, '') : 'x'] ||= []).push(o); if (o.morphTargetInfluences) g.faces.push(o); });
        for (const [k, b] of Object.entries(g.bone)) { REST[k] = b.position.clone(); g.rot[k] = new THREE.Euler(); }
        // 足もとの影
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(52,22,44,.62)'); q.addColorStop(.45, 'rgba(52,22,44,.30)'); q.addColorStop(1, 'rgba(52,22,44,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
        const t = new THREE.CanvasTexture(c); const sm = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.x = -Math.PI / 2; m.raycast = () => { }; m.renderOrder = 1; return m; };
        g.shadow = sm(); g.shadow.scale.set(1.05, .95, 1); g.shadow.position.y = .006; g.root.add(g.shadow); g.fs = [sm(), sm()]; g.fs.forEach((m) => { m.scale.set(.24, .36, 1); g.root.add(m); });
        g.wear({}); return g;
    }
    constructor() { this.rot = {}; this.x = 0; this.z = 0; this.yaw = 0; this.wantYaw = null; this.path = null; this.sp = 0; this.ph = 0; this.t = Math.random() * 9; this.pose = {}; this.cur = {}; this.expr = { smile: 1 }; this.ex = {}; this.look = null; this.lk = [0, 0]; this.ik = { L: null, R: null }; this.ikw = { L: 0, R: 0 }; this.ikp = { L: new V3(), R: new V3() }; this.hold = null; this.blink = 2; this.speed = .95; this.shiver = 0; this.talk = 0; this.hop = 0; this.onStep = null; this.on = { hat: true, coat: true, boots: true, socks: true, belt: true, tie: true, gun: false }; this.ramps = {}; this.act = null; this.running = false; this.runK = 0; this.sit = 0; }
    /* ---------- 身につける物・ようす ---------- */
    /* g.wear({ coat: false, boots: false }) 書いた物だけ変わる。hat coat boots socks belt tie gun。今の状態を返す */
    wear(o = {}) {
        const w = Object.assign(this.on, o), show = { hat: w.hat, coat: w.coat, hands: w.coat, breech: w.coat, shirt: !w.coat, arms: !w.coat, breech2: !w.coat, tie: w.tie && w.coat, tie2: w.tie && !w.coat, boots: w.boots, socks: !w.boots && w.socks, feet: !w.boots && !w.socks, belt: w.belt && w.coat, belt2: w.belt && !w.coat, gun: w.gun, sling: w.gun && w.coat, sling2: w.gun && !w.coat };
        for (const [k, v] of Object.entries(show)) (this.part[k] || []).forEach((m) => { m.visible = !!v; }); return { ...w };
    }
    /* 0..1。sec を書くと、その秒数でなめらかに変わる（終わると resolve） */
    ramp(name, k, sec, get, set) { const old = this.ramps[name]; delete this.ramps[name]; old && old.r(); if (!sec) { set(k); return Promise.resolve(); } return new Promise((r) => { this.ramps[name] = { a: get(), b: k, t: 0, sec, set, r }; }); }
    cream(k, sec = 0) { const v = state.uSt.value; return this.ramp('cream', k, sec, () => v.x, (q) => { v.x = q; }); }
    /* 耳のクリーム（香水の部屋で塗り忘れに気づく所）。書かなくても、手が耳をこすると自分で塗れる */
    ears(k, sec = 0) { const v = state.uEar.value; return this.ramp('ears', k, sec, () => Math.min(v.x, v.y), (q) => { v.set(q, q); }); }
    wet(k, sec = 0) { const v = state.uSt.value; return this.ramp('wet', k, sec, () => v.y, (q) => { v.y = q; const e = state.uEar.value; if (q > .01) e.set(1, 1); else if (!sec) e.set(0, 0); }); }
    salt(k, sec = 0) { const v = state.uSt.value; return this.ramp('salt', k, sec, () => v.z, (q) => { v.z = q; }); }
    /* ふるえ。sec を書くと、だんだんおさまる */
    tremble(k = 1, sec = 0) { this.ramp('shiver', k, 0, null, (q) => { this.shiver = q; }); return sec ? this.ramp('shiver', 0, sec, () => k * 1.3, (q) => { this.shiver = Math.min(k, q); }) : Promise.resolve(); }
    /* ---------- しぐさ（終わると resolve） ---------- */
    /* 手を世界の点へ。fn = () => Vector3 か Vector3、null で下ろす。opts: { palm, out, down, back, twist } */
    putHand(e, fn, opts = {}) { this.ik[e] = fn ? { at: fn, ...opts } : null; }
    play(sec, fn, end, still = false) { const old = this.act; this.act = null; if (old) { old.end && old.end(); old.r(); } return new Promise((r) => { this.act = { sec, fn, end, still, r, t: 0 }; }); }
    bow(sec = 1.8) {
        return this.play(sec, (add, t) => { const u = t / sec, k = SS(0, .32, u) * (1 - SS(.62, 1, u)); this.bk = -.13 * k; add('hips', .34 * k); add('thighL', -.34 * k); add('thighR', -.34 * k); add('spine', .24 * k); add('chest', .26 * k); add('neck', .10 * k); add('head', .22 * k); add('armL', -.62 * k, 0, .10 * k); add('armR', -.62 * k, 0, -.10 * k); add('foreL', -.12 * k); add('foreR', -.12 * k); }, () => { this.bk = 0; });
    }
    /* 顔を手でこする。hand: 'R' 'L' 'LR' */
    wipe(sec = 1.6, { hand = 'R', rate = 9 } = {}) {
        const was = { L: this.ik.L, R: this.ik.R }, mine = {}; let u = 0;
        for (const e of hand) { const sg = e === 'L' ? 1 : -1, ph = e === 'L' ? 1.3 : 0; mine[e] = this.ik[e] = { at: () => this.bone.head.localToWorld(new V3(sg * (hand.length > 1 ? .080 : .050) + Math.sin(u * rate + ph) * .036, .072 + Math.cos(u * rate + ph) * .036, .172)), palm: .080, out: 1, down: -.75, back: .1, twist: [0, sg * -1.35, 0] }; }
        return this.play(sec, (add, t) => { u = t; const k = SS(0, .3, t) * (1 - SS(sec - .3, sec, t)); if (t > sec - .32) for (const e of hand) if (this.ik[e] === mine[e]) this.ik[e] = was[e]; add('head', .10 * k + Math.cos(t * rate) * .035 * k, Math.sin(t * rate) * .09 * k, Math.sin(t * rate) * .05 * k); add('chest', .05 * k); }, () => { for (const e of hand) if (this.ik[e] === mine[e]) this.ik[e] = was[e]; });
    }
    /* 腰をぬかして、しりもち。sec は立ちあがるまでの全部の長さ（1.9 より長く） */
    fall(sec = 2.8) {
        sec = Math.max(1.9, sec); const dn = .46, up = sec - .95; let hit = false;
        return this.play(sec, (add, t) => {
            const k = t < dn ? (t / dn) ** 2 : 1 - SS(up, sec - .08, t), q = Math.max(0, t - dn), b = t > dn ? Math.exp(-q * 6) : 0; if (t >= dn && !hit) { hit = true; this.onStep && this.onStep(); }
            this.sit = C01(k - Math.abs(Math.sin(q * 13)) * b * .10); const rise = Math.sin(SS(up, sec, t) * Math.PI), fl = SS(0, .12, t) * (1 - SS(dn, dn + .35, t)); this.bk = -.30 * k;
            const l = SS(.10, dn, t) * (1 - SS(up, sec - .12, t)), kick = b * Math.sin(q * 16) * .5;
            add('hips', -.16 * l + .30 * rise); add('spine', .02 * l + .26 * rise); add('chest', .10 * l + .22 * rise - .18 * fl); add('head', .12 * l - .22 * fl + .1 * b);
            add('thighL', -1.36 * l - .38 * b - .3 * rise, .10 * l, .24 * l); add('thighR', -1.30 * l - .30 * b + kick * .3 - .1 * rise, -.10 * l, -.24 * l); add('shinL', .10 * l + .55 * rise + b * .5); add('shinR', .22 * l + .75 * rise + b * .35 + kick * .4); add('footL', -.30 * l + kick * .4); add('footR', -.22 * l - kick * .4);
            add('armL', .70 * l * (1 - fl) - 1.5 * fl + .1 * rise, 0, .55 * fl + .16 * l + Math.sin(t * 24) * .35 * fl); add('armR', .70 * l * (1 - fl) - 1.7 * fl + .1 * rise, 0, -.55 * fl - .16 * l + Math.sin(t * 24 + 1) * .35 * fl); add('foreL', .12 * l - .5 * fl); add('foreR', .12 * l - .5 * fl);
        }, () => { this.sit = 0; this.bk = 0; }, true);
    }
    /* あわてて走る（ひざが高く、うでがばたばた）。v: m/秒 */
    runTo(x, y, face = null, v = 2.2) { const p = this.walkTo(x, y, face); this.runV = v; this.running = true; return p; }
    place(x, y, yawDeg) { this.x = x; this.z = -y; this.yaw = Math.PI - yawDeg * Math.PI / 180; this.wantYaw = null; this.path = null; }
    /* 部屋の座標 (x, 奥行き y) へ歩く */
    walkTo(x, y, face = null) { this.running = false; return new Promise((r) => { this.path = { x, z: -y, r, face }; }); }
    faceTo(x, z, wait = true) { this.wantYaw = Math.atan2(x - this.x, z - this.z); return new Promise((r) => { this.turnDone = r; }); }
    /* 光: 部屋の数か所で明るさを測っておき、立っている所の値を使う */
    async probes(renderer, scene, pts, key) {
        this.pr = []; const rt = new THREE.WebGLCubeRenderTarget(24, { type: THREE.HalfFloatType }); const c = new THREE.CubeCamera(.05, 40, rt); scene.add(c); const vis = this.root.visible; this.root.visible = false;
        for (const [x, y] of pts) { c.position.set(x, 1.15, -y); c.update(renderer, scene); const p = await LightProbeGenerator.fromCubeRenderTarget(renderer, rt); this.pr.push({ x, z: -y, sh: p.sh.coefficients.map((v) => v.clone()) }); }
        scene.remove(c); rt.dispose(); this.root.visible = vis; this.key = key;
    }
    lit(sun, lamp) {
        if (!this.pr) return; if (this.prWas !== this.pr) { if (this.prWas) this.mixL = { t: this.t, sh: light.uSH.value.map((v) => v.clone()), d: light.uKeyD.value.clone(), c: light.uKeyC.value.clone() }; this.prWas = this.pr; } let W = 0; const o = light.uSH.value; o.forEach((v) => v.set(0, 0, 0)); for (const p of this.pr) { const w = 1 / (.12 + (p.x - this.x) ** 2 + (p.z - this.z) ** 2) ** 2; W += w; p.sh.forEach((v, i) => o[i].addScaledVector(v, w)); } o.forEach((v) => v.multiplyScalar((.55 * sun + .45 * lamp) / W));
        const k = this.key; const d = light.uKeyD.value.set(k.x - this.x, k.h - 1.1, -k.y - this.z); const L = d.length(); d.divideScalar(L); light.uKeyC.value.set(k.c).multiplyScalar(k.i * sun / (1 + (L / 1.8) ** 2)); const M = this.mixL; if (M) { const q = 1 - SS(0, .9, this.t - M.t); if (q <= 0) this.mixL = null; else { o.forEach((v, i) => v.lerp(M.sh[i], q)); d.lerp(M.d, q).normalize(); light.uKeyC.value.lerp(M.c, q); } }
    }
    set(pose) { this.pose = pose; }                    // {骨: [x,y,z]} 目標。書かない骨は 0 に戻る
    emote(e) { this.expr = e; }
    world(b, out = new V3()) { return this.bone[b].getWorldPosition(out); }
    update(dt, cam) {
        if (this.lx !== undefined && Math.hypot(this.x - this.lx, this.z - this.lz) > 1) for (const e of ['L', 'R']) { this.ikp[e].x += this.x - this.lx; this.ikp[e].z += this.z - this.lz; }    // 部屋の原点が変わったとき、手もいっしょに
        for (const [k, a] of Object.entries(this.ramps)) { a.t += dt; const q = C01(a.t / a.sec); a.set(a.a + (a.b - a.a) * q); if (q >= 1) { if (this.ramps[k] === a) delete this.ramps[k]; a.r(); } }
        this.t += dt; if (this.jv) { this.jt += dt / .32; this.hop = this.jt >= 1 ? 0 : Math.sin(this.jt * Math.PI) * this.jv; if (this.jt >= 1) this.jv = 0; } const t = this.t, R = this.rot, S = Math.sin; const T = {}; for (const k in R) { const p = this.pose[k]; T[k] = p ? [...p] : [0, 0, 0]; }
        // 歩く
        let want = 0; const still = this.act && this.act.still; if (this.path && !still) { const dx = this.path.x - this.x, dz = this.path.z - this.z, d = Math.hypot(dx, dz); if (d < .05) { const p = this.path; this.path = null; this.running = false; if (p.face !== null) this.wantYaw = p.face; p.r(); } else { const y = Math.atan2(dx, dz), da = wrap(y - this.yaw); this.wantYaw = y; want = (this.running ? this.runV : this.speed) * C01(1.25 - Math.abs(da) * 1.1) * Math.min(1, d / .30 + .25); const m = Math.min(d, this.sp * dt); this.x += dx / d * m; this.z += dz / d * m; } }
        this.sp = damp(this.sp, want, 6, dt); let turn = 0; if (still) this.sp = 0; if (this.wantYaw !== null && !still) { const da = wrap(this.wantYaw - this.yaw); turn = Math.sign(da) * Math.min(Math.abs(da) * 4.2, 3.0); this.yaw += turn * dt; if (Math.abs(da) < .03 && !this.path) { this.wantYaw = null; const r = this.turnDone; this.turnDone = null; r && r(); } }
        const step = Math.max(this.sp, Math.min(.5, Math.abs(turn) * .22)), g = C01(step / .5), old = Math.floor(this.ph / Math.PI); this.ph += step * dt * 6.6; if (Math.floor(this.ph / Math.PI) !== old && g > .3 && this.onStep) this.onStep();
        const s = S(this.ph), c = Math.cos(this.ph), rk = this.runK = damp(this.runK, this.running && this.path ? 1 : 0, 7, dt), a = THREE.MathUtils.lerp(this.sp / .95, Math.min(1.3, this.sp / .95), rk); const add = (b, x, y = 0, z = 0) => { T[b][0] += x; T[b][1] += y; T[b][2] += z; };
        add('thighL', -s * .42 * a, .06, 0); add('thighR', s * .42 * a, -.06, 0); add('shinL', Math.max(0, c) * .78 * g + .03, 0, 0); add('shinR', Math.max(0, -c) * .78 * g + .03, 0, 0); add('footL', s * .16 * a - Math.max(0, c) * .20 * g, 0, 0); add('footR', -s * .16 * a - Math.max(0, -c) * .20 * g, 0, 0); add('toeL', Math.max(0, S(this.ph + 2.6)) * -.35 * a); add('toeR', Math.max(0, S(this.ph + 2.6 + Math.PI)) * -.35 * a);
        add('hips', .02 * a, s * .07 * a, -c * .050 * g); add('spine', -.03 - .02 * a, -s * .06 * a, c * .045 * g); add('chest', S(t * 1.55) * .012, -s * .08 * a, c * .02 * g); add('armL', s * .34 * a, 0, -.47 + S(t * 1.55) * .012); add('armR', -s * .34 * a, 0, .47 - S(t * 1.55) * .012); add('foreL', 0, 0, -.16); add('foreR', 0, 0, .16); add('foreL', -.16 - .14 * a - Math.max(0, -s) * .18 * a); add('foreR', -.16 - .14 * a - Math.max(0, s) * .18 * a); this.gr ||= { L: 0, R: 0 }; for (const [e, sg] of [['L', -1], ['R', 1]]) { const k = this.gr[e] = damp(this.gr[e], (this.grip && this.grip[e]) || 0, 9, dt); add('fing' + e, 0, 0, sg * (.25 + 1.25 * k)); add('thumb' + e, 0, sg * -.5 * k, sg * .25 * k); }
        add('head', S(t * .83) * .014, S(t * .47) * .03, S(t * .61) * .014 - c * .02 * g);
        if (this.shiver > .01) { const q = this.shiver; for (const b of ['head', 'chest', 'armL', 'armR', 'thighL', 'thighR']) add(b, S(t * 61 + b.length) * .022 * q, S(t * 53) * .016 * q, S(t * 67 + b.length) * .022 * q); }
        if (rk > .01) { add('thighL', -Math.max(0, -Math.cos(this.ph + .6)) * .0 - Math.max(0, s) * .55 * rk); add('thighR', -Math.max(0, -s) * .55 * rk); add('shinL', Math.max(0, S(this.ph + 1.1)) * .75 * rk); add('shinR', Math.max(0, -S(this.ph + 1.1)) * .75 * rk); add('spine', .10 * rk, 0, s * .07 * rk); add('chest', .08 * rk, -s * .10 * rk, 0); add('head', -.16 * rk, 0, s * .10 * rk); add('armL', (-1.0 + s * .55) * rk, .1 * rk, (.62 + c * .22) * rk); add('armR', (-1.0 - s * .55) * rk, -.1 * rk, (-.62 + c * .22) * rk); add('foreL', (-1.0 - c * .35) * rk, .35 * rk, 0); add('foreR', (-1.0 + c * .35) * rk, -.35 * rk, 0); }
        const X = this.ex; if (X.fear > .05) { const q = X.fear; add('head', S(t * 47) * .010 * q, S(t * 39) * .014 * q); } if (X.cry > .05) { const q = X.cry, b = Math.max(0, S(t * 5.2)) ** 2 * S(t * 26); add('chest', (.06 + b * .03) * q); add('head', (.12 + b * .035) * q); }
        if (this.act) { const A = this.act; A.t += dt; A.fn(add, Math.min(A.t, A.sec)); if (A.t >= A.sec) { if (this.act === A) this.act = null; A.end && A.end(); A.r(); } }
        if (this.extra) this.extra(add, t);
        // 見る
        let ly = 0, lx = 0; if (this.look) { const p = typeof this.look === 'function' ? this.look() : this.look; const h = this.world('head'); ly = wrap(Math.atan2(p.x - h.x, p.z - h.z) - this.yaw); lx = -Math.atan2(p.y - h.y - .12, Math.hypot(p.x - h.x, p.z - h.z)); if (Math.abs(ly) > 2.1) ly = lx = 0; ly = THREE.MathUtils.clamp(ly, -1.25, 1.25); lx = THREE.MathUtils.clamp(lx, -.5, .5); }
        this.lk[0] = damp(this.lk[0], lx, 5, dt); this.lk[1] = damp(this.lk[1], ly, 5, dt); add('head', this.lk[0] * .7, this.lk[1] * .62); add('neck', this.lk[0] * .3, this.lk[1] * .22); add('chest', 0, this.lk[1] * .16);
        // 骨へ
        for (const k in R) { const q = R[k], w = T[k], sp = this.pose.fast || 9; const u = (this.cur[k] ||= [0, 0, 0]); for (let i = 0; i < 3; i++) u[i] = damp(u[i], w[i], sp, dt); q.set(u[0], u[1], u[2], 'YXZ'); this.bone[k].quaternion.setFromEuler(q); }
        const br = 1 + S(t * 1.55) * .010, jig = S(this.ph * 2 + .8) * .012 * g; this.bone.spine.scale.set(br, 1, br + jig);
        const bob = this.hop + Math.abs(S(this.ph + .4)) * .050 * this.runK; this.bz = damp(this.bz || 0, this.bk || 0, 16, dt); this.lx = this.x; this.lz = this.z; this.root.position.set(this.x, bob, this.z); this.body.position.z = this.bz; this.shadow.position.z = this.bz; this.root.rotation.y = this.yaw; this.body.position.y = 0; this.root.updateMatrixWorld(true);
        const fy = Math.min(this.world('footL').y, this.world('footR').y) - bob; this.body.position.y = .095 - fy; if (this.sit > .001) this.body.position.y = Math.max(.070 - fy, THREE.MathUtils.lerp(.095 - fy, -.655, this.sit)); this.root.updateMatrixWorld(true);
        if (this.after) this.after();
        for (const e of ['L', 'R']) this.reach(e, dt);
        // 手で耳をこすると、耳にもクリーム
        this.rubP ||= {}; for (const [e, sg, c] of [['L', 1, 'x'], ['R', -1, 'y']]) { const E = state.uEar.value; if (state.uSt.value.x < .9 || E[c] >= 1 || this.ikw[e] < .6) { this.rubP[e] = null; continue; } const p = this.bone.head.worldToLocal(this.ikp[e].clone()), o = this.rubP[e]; if (p.distanceTo(EAR.set(sg * .172, .055, -.01)) < .075) { if (o) E[c] = C01(E[c] + p.distanceTo(o) * 3.2); this.rubP[e] = p; } else this.rubP[e] = null; }
        // 帽子: 頭の上か、手の中か
        this.hatK = damp(this.hatK || 0, this.hatOff ? 1 : 0, 7, dt); if (this.hatK > .004) { const h = this.bone.hat, hand = this.bone[this.hatOff || this.hatWas]; if (this.hatOff) this.hatWas = this.hatOff; const k = this.hatK, hm = this.bone.head.matrixWorld.clone().invert().multiply(hand.matrixWorld); const p = new V3(.10, -.09, .02).applyMatrix4(hm), q = new Qn().setFromRotationMatrix(hm.extractRotation(hm)).multiply(new Qn().setFromEuler(new THREE.Euler(.15, 0, 1.35))); h.position.lerpVectors(REST.hat, p, k); h.position.y += Math.sin(k * Math.PI) * .10; h.quaternion.slerp(q, k); h.updateMatrixWorld(true); }
        this.fs.forEach((m, i) => { const p = this.root.worldToLocal(this.world(i ? 'footR' : 'footL')); m.position.set(p.x, .007, p.z + .04); m.material.opacity = C01(1.15 - (p.y - .09) * 7); });
        // 表情
        this.blink -= dt; if (this.blink < -.14) this.blink = 1.6 + Math.random() * 3.2; const E = { ...this.expr }; if (this.blink < 0 && !(E.joy > .4)) E.blink = Math.max(E.blink || 0, 1 - Math.abs(this.blink + .07) / .07); if (this.talk > 0) { this.talk -= dt; const v = .5 + .5 * S(t * 17) * S(t * 7.3 + 1); E.talk = Math.max(E.talk || 0, v); if (E.joy) E.joy *= .55 + .45 * v; }
        E.tear = Math.max(E.tear || 0, E.cry || 0); if (E.crumple) for (const n in E) if (n !== 'crumple' && n !== 'tear') E[n] *= 1 - .8 * E.crumple;
        if (E.fear) E.talk = Math.max(E.talk || 0, E.fear * (.10 + .10 * S(t * 43) * S(t * 11))); if (E.cry) E.talk = Math.max(E.talk || 0, E.cry * (.14 + .14 * S(t * 23) * S(t * 5))); if (E.crumple > .3) E.blink = (E.blink || 0) * .5;
        if (this.look && !(E.joy > .5)) { const o = this.lk[1] * .2; if (o > .02) E.left = C01(o * 3); if (o < -.02) E.right = C01(-o * 3); }
        for (const f of this.faces) for (const [n, i] of Object.entries(f.morphTargetDictionary)) { const v = (E[n] || 0) * (n === 'crumple' && /lip|mouth|tongue/.test(f.material.name) ? .12 : 1); f.morphTargetInfluences[i] = damp(f.morphTargetInfluences[i], v, n === 'blink' ? 60 : n === 'talk' ? 30 : n === 'crumple' ? 7 : 11, dt); if (!/lip|mouth|tongue/.test(f.material.name)) this.ex[n] = f.morphTargetInfluences[i]; } state.uCr.value = this.ex.crumple || 0;
    }
    /* 手を世界の点へ伸ばす（ひじの曲がりを計算） */
    reach(e, dt) {
        const goal = this.ik[e]; this.ikw[e] = damp(this.ikw[e], goal ? 1 : 0, goal ? 6 : 5, dt); if (goal) { const p = typeof goal.at === 'function' ? goal.at() : goal.at; if (this.ikw[e] < .08) this.ikp[e].copy(p); this.ikp[e].lerp(p, 1 - Math.exp(-14 * dt)); this.ikl ||= {}; this.ikl[e] = goal; } const w = this.ikw[e], G = goal || (this.ikl && this.ikl[e]); if (w < .01 || !G) return;
        const A = this.bone['arm' + e], F = this.bone['fore' + e], H = this.bone['hand' + e], pa = this.world('arm' + e), l1 = F.position.length(), l2 = H.position.length(); const d = this.ikp[e].clone().sub(pa); if (G.palm) { const hd = this.world('fing' + e).sub(this.world('hand' + e)).normalize(); d.addScaledVector(hd, -G.palm); } const L = Math.min(l1 + l2 - .004, Math.max(.12, d.length())); d.normalize(); const q0 = A.getWorldQuaternion(new Qn());
        const sgn = e === 'L' ? 1 : -1, pole = new V3(sgn * (G.out ?? .8), G.down ?? -.7, G.back ?? -.35).applyQuaternion(this.root.quaternion); pole.addScaledVector(d, -pole.dot(d)).normalize(); const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); const elbow = d.clone().multiplyScalar(ca * l1).addScaledVector(pole, sa * l1), hand = d.clone().multiplyScalar(L).sub(elbow).normalize(); elbow.normalize();
        const pq = A.parent.getWorldQuaternion(new Qn()), toW = (rest, dir) => { const r = rest.clone().normalize().applyQuaternion(pq); return new Qn().setFromUnitVectors(r, dir).multiply(pq); };
        const wa = toW(F.position, elbow), la = pq.clone().invert().multiply(wa); A.quaternion.slerp(la, w); A.updateMatrixWorld(true); const pf = A.getWorldQuaternion(new Qn()); const r2 = H.position.clone().normalize().applyQuaternion(pf), wf = new Qn().setFromUnitVectors(r2, hand).multiply(pf); F.quaternion.slerp(pf.clone().invert().multiply(wf), w); if (G.twist) H.quaternion.slerp(new Qn().setFromEuler(new THREE.Euler(...G.twist)), w); A.updateMatrixWorld(true);
    }
    jump(h) { this.jv = h; this.jt = 0; }
    say(sec) { this.talk = sec; }
    /* 物を手（骨）に持たせる／もどす */
    grab(o, bone, pos, rot) { this.root.updateMatrixWorld(true); const b = this.bone[bone]; b.attach(o); const p0 = o.position.clone(), q0 = o.quaternion.clone(), q1 = new Qn().setFromEuler(new THREE.Euler(...rot)), p1 = new V3(...pos); return (k) => { o.position.lerpVectors(p0, p1, k); o.quaternion.slerpQuaternions(q0, q1, k); }; }
}

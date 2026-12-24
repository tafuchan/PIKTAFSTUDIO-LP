/* 部屋の質感。色は塗りの絵、明るさは焼き込んだ光（昼 A + ランプ B）から */
import * as THREE from 'three';
const loader = new THREE.TextureLoader();
export const retry = async (fn) => { for (let i = 0; ; i++) try { return await fn(); } catch (e) { if (i > 3) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** Math.min(i, 2))); } };
const cache = new Map(), used = new Map();      // file -> 使っている部屋
export function tex(file, { repeat = true, srgb = true, flip = false } = {}) {
    const key = file + repeat;
    if (!cache.has(key)) { const p = retry(() => new Promise((res, rej) => loader.load('a/tex/' + file, (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.anisotropy = 8;
        t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; res(t);
    }, undefined, rej))); cache.set(key, p); p.catch(() => cache.delete(key)); }
    return cache.get(key);
}
export function lightTexture(url) {
    return retry(() => new Promise((res, rej) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.channel = 1; t.anisotropy = 4; t.generateMipmaps = true; res(t); }, undefined, rej)));
}
/* 部屋を片づける: ほかの部屋が使っていない絵だけ、画像処理装置から下ろす（また使うときは自動で戻る） */
export function freeTex(room) { for (const [f, set] of used) if (set.delete(room.id) && !set.size) cache.get(f).then((t) => t.dispose()); }
const keep = (f, room, o) => { const k = f + (o.repeat ?? true); (used.get(k) || used.set(k, new Set()).get(k)).add(room.id); return tex(f, o); };
export const roomTextures = (room) => Promise.all([...used].filter(([, s]) => s.has(room.id)).map(([k]) => cache.get(k)));
/* となりの部屋は、開いた戸口ごしに見える所だけを描く。uP = (左, 右, 高さ, 戸口の面の z), uPO = 1:奥の部屋 -1:うしろの部屋 0:切らない */
export function portal(s, room) {
    Object.assign(s.uniforms, { uP: room.portal, uPO: room.portalOn, uM: room.melt, uMB: room.meltBox, uMK: room.meltKeep });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWP = (modelMatrix * wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform vec4 uP; uniform float uPO; uniform vec2 uM; uniform vec4 uMB, uMK; float mEdge = 0.;
          float mh(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float mn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if (mEdge > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.02,.90,.84), mEdge*.85);')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (uPO != 0.) { if ((uP.w - vWP.z) * uPO < -.02) discard; float cz = (cameraPosition.z - uP.w) * uPO; if (cz > 0.) { vec3 q = mix(cameraPosition, vWP, (uP.w - cameraPosition.z) / (vWP.z - cameraPosition.z)); if (q.x < uP.x || q.x > uP.y || q.y > uP.z || q.y < -.02) discard; } }
          // 煙になって消える: uM.x = 1 上から消えていく部屋 / -1 その下からあらわれる景色。uM.y = 境目の高さ
          if (uM.x != 0.) { float mv = vWP.y + (mn(vWP*2.3) - .5) * 1.1 + (mn(vWP*8.) - .5) * .35 - uM.y; bool inb = vWP.x > uMB.x && vWP.x < uMB.y && vWP.z > uMB.z && vWP.z < uMB.w, kp = vWP.x > uMK.x && vWP.x < uMK.y && vWP.z > uMK.z && vWP.z < uMK.w && vWP.y < 2.75;
            if (uM.x > 0.) { if (!kp) { if (mv > 0.) discard; mEdge = smoothstep(-.28, 0., mv); } } else if (inb && mv < 0.) discard; }`);
}
/* 部屋ごとの、消え方の値 */
export const meltU = () => ({ melt: { value: new THREE.Vector2(0, 9) }, meltBox: { value: new THREE.Vector4() }, meltKeep: { value: new THREE.Vector4(9, 9, 9, 9) }, windX: { value: 1 } });
export const wind = { time: { value: 0 }, gust: { value: 0 } };

/* room: {A,B,rangeA,rangeB,sun:{value},lamp:{value}} */
export async function makeMaterial(name, d, room) {
    if (d.unlit) {
        const b = new THREE.MeshBasicMaterial({ map: await keep(d.tex, room, { repeat: !!d.repeat }), toneMapped: false, color: new THREE.Color().setScalar(d.unlit), name }); if (d.cut) { b.alphaTest = .35; b.alphaToCoverage = true; } else if (d.alpha) { b.transparent = true; b.depthWrite = false; } if (d.two) b.side = THREE.DoubleSide;
        const grass = name === 'grass'; b.onBeforeCompile = (s) => { portal(s, room); if (!grass) return; Object.assign(s.uniforms, { uT: wind.time, uG: wind.gust });
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uG;').replace('#include <begin_vertex>', `#include <begin_vertex>
              #ifdef USE_INSTANCING
              { vec3 r = instanceMatrix[3].xyz; mat3 im = mat3(instanceMatrix); float sc = dot(im[1], im[1]), hh = position.y*position.y; float w = sin(uT*1.15 - r.x*.55 + r.z*.32) * .5 + .5; float a = (.05 + .16*w*w + .03*sin(uT*3.1 + r.x*4. + r.z*3.) + uG*.6) * hh; transformed += (vec3(a, -a*a*.4, a*.25) * im) / sc; }
              #endif`); }; b.customProgramCacheKey = () => 'unlit' + (grass ? 'g' : ''); return b;
    }
    const m = new THREE.MeshStandardMaterial({ name, color: d.tex ? '#ffffff' : d.color, roughness: d.rough, metalness: d.metal || 0, side: d.two ? THREE.DoubleSide : THREE.FrontSide });
    if (d.tex) m.map = await keep(d.tex, room, { repeat: d.repeat !== false });
    if (d.alpha) { m.transparent = true; m.depthWrite = !!d.cut; m.alphaTest = d.cut ? .5 : .01; }
    if (d.emit) { m.emissive = new THREE.Color(d.emit); m.emissiveIntensity = d.emitStrength; m.userData.glow = d.emitStrength; }
    m.lightMap = room.A; m.lightMapIntensity = 1;
    m.envMapIntensity = d.env ?? 1;
    const cloth = !!d.cloth; if (cloth) m.color.set('#e2dace'); if (/brass|gold/.test(name)) m.color.set('#f1ddbd');
    m.onBeforeCompile = (s) => {
        portal(s, room);
        Object.assign(s.uniforms, { tLB: { value: room.B }, uA: room.sun, uB: room.lamp, uKA: { value: room.rangeA * Math.PI }, uKB: { value: room.rangeB * Math.PI }, uT: wind.time, uG: wind.gust, uWX: room.windX });
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLB; uniform float uA,uB,uKA,uKB; float lmLum = 1.;')
            .replace('#include <lights_fragment_maps>', `
              vec3 lmI = texture2D(lightMap, vLightMapUv).rgb * uKA * uA + texture2D(tLB, vLightMapUv).rgb * uKB * uB;
              irradiance += lmI; lmLum = clamp(dot(lmI, vec3(.2126,.7152,.0722)) * .55, 0., 1.3);
              #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
                radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(.22, 1., lmLum);
              #endif`)
            ;
        if (cloth) {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHang; uniform float uT,uG,uWX;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                  float hg = aHang*aHang; float ph = position.z*3.1 + position.y*1.7;
                  transformed.x -= uWX * hg*(.022*sin(uT*1.1+ph) + .012*sin(uT*2.3+ph*2.)) + uWX*uG*hg*(1.0 + .16*sin(uT*17.+ph*3.));
                  transformed.y += uG*hg*(.62 + .10*sin(uT*13.+ph*4.));
                  transformed.z += uG*hg*.12*sin(uT*9.+position.y*6.);`);
        }
    };
    m.customProgramCacheKey = () => 'room' + (cloth ? 'c' : '');
    return m;
}

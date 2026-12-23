/* 部屋の質感。色は塗りの絵、明るさは焼き込んだ光（昼 A + ランプ B）から */
import * as THREE from 'three';
const loader = new THREE.TextureLoader();
const cache = new Map();
export function tex(file, { repeat = true, srgb = true, flip = false } = {}) {
    const key = file + repeat;
    if (!cache.has(key)) cache.set(key, new Promise((res, rej) => loader.load('a/tex/' + file, (t) => {
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flip; t.anisotropy = 8;
        t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; res(t);
    }, undefined, rej)));
    return cache.get(key);
}
export function lightTexture(url) {
    return new Promise((res, rej) => loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.channel = 1; t.anisotropy = 4; t.generateMipmaps = true; res(t); }, undefined, rej));
}
export const wind = { time: { value: 0 }, gust: { value: 0 } };

/* room: {A,B,rangeA,rangeB,sun:{value},lamp:{value}} */
export async function makeMaterial(name, d, room) {
    if (d.unlit) return new THREE.MeshBasicMaterial({ map: await tex(d.tex, { repeat: false }), toneMapped: false, color: new THREE.Color().setScalar(d.unlit), name });
    const m = new THREE.MeshStandardMaterial({ name, color: d.tex ? '#ffffff' : d.color, roughness: d.rough, metalness: d.metal || 0, side: d.two ? THREE.DoubleSide : THREE.FrontSide });
    if (d.tex) m.map = await tex(d.tex, { repeat: d.repeat !== false });
    if (d.alpha) { m.transparent = true; m.depthWrite = !!d.cut; m.alphaTest = d.cut ? .5 : .01; }
    if (d.emit) { m.emissive = new THREE.Color(d.emit); m.emissiveIntensity = d.emitStrength; m.userData.glow = d.emitStrength; }
    m.lightMap = room.A; m.lightMapIntensity = 1;
    m.envMapIntensity = d.env ?? 1;
    const cloth = !!d.cloth; if (cloth) m.color.set('#e2dace'); if (/brass|gold/.test(name)) m.color.set('#f1ddbd');
    m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { tLB: { value: room.B }, uA: room.sun, uB: room.lamp, uKA: { value: room.rangeA * Math.PI }, uKB: { value: room.rangeB * Math.PI }, uT: wind.time, uG: wind.gust });
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLB; uniform float uA,uB,uKA,uKB; float lmLum = 1.;')
            .replace('#include <lights_fragment_maps>', `
              vec3 lmI = texture2D(lightMap, vLightMapUv).rgb * uKA * uA + texture2D(tLB, vLightMapUv).rgb * uKB * uB;
              irradiance += lmI; lmLum = clamp(dot(lmI, vec3(.2126,.7152,.0722)) * .55, 0., 1.3);
              #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
                radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(.22, 1., lmLum);
              #endif`)
            ;
        if (cloth) {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHang; uniform float uT,uG;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                  float hg = aHang*aHang; float ph = position.z*3.1 + position.y*1.7;
                  transformed.x -= hg*(.022*sin(uT*1.1+ph) + .012*sin(uT*2.3+ph*2.)) + uG*hg*(1.0 + .16*sin(uT*17.+ph*3.));
                  transformed.y += uG*hg*(.62 + .10*sin(uT*13.+ph*4.));
                  transformed.z += uG*hg*.12*sin(uT*9.+position.y*6.);`);
        }
    };
    m.customProgramCacheKey = () => 'room' + (cloth ? 'c' : '');
    return m;
}

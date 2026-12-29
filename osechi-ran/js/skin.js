// What makes a dish look edible: grain, blotches, light soaking in, dark damp crevices and the long soft
// highlight of a photographer's lamp. Worked out in the shader from the point on the dish itself:
// no image files, no seams, and every dish shares one shader program.
import * as THREE from 'three';

// f: how fine the grain is along x, y, z (uneven numbers make fibres) / tint, mix: second colour and how much
// bump: depth of the grain / cell: 0 cloudy to 1 beady, like roe / rough: shine varies with the grain
// blot: large soft patches / glow: light soaking through / wet: 1 = the gloss follows the grain, 0 = a smooth glaze
// gloss: strength of the lamp's reflection / deep: how much richer the colour gets in the crevices
const PLAIN = { f: [6, 6, 6], tint: '#ffffff', mix: 0, bump: 0, cell: 0, rough: 0.2, blot: 0.12, glow: 0.04, wet: 0.5, gloss: 0.5, deep: 0.8 };

const HEAD = `
varying vec3 vDish; varying float vAo;
uniform vec3 skF, skTint; uniform vec4 skA, skB; uniform vec2 skC;  // A: mix bump cell rough, B: blot glow wet, C: gloss deep
float skHash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float skNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(skHash(i), skHash(i + vec3(1,0,0)), f.x), mix(skHash(i + vec3(0,1,0)), skHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(skHash(i + vec3(0,0,1)), skHash(i + vec3(1,0,1)), f.x), mix(skHash(i + vec3(0,1,1)), skHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float skBeads(vec3 p) {
  p = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * p;  // turned, so the beads never line up in rows
  vec3 i = floor(p), f = fract(p); float d = 1.;
  for (int n = 0; n < 8; n++) {
    vec3 o = vec3(float(n & 1), float((n >> 1) & 1), float((n >> 2) & 1));
    vec3 c = i + o, r = o - f + (vec3(skHash(c), skHash(c + 7.1), skHash(c + 13.7)) - .5) * .85;
    d = min(d, dot(r, r));
  }
  return 1. - sqrt(d);
}
// a rectangular lamp seen in the reflection; the rougher the food, the softer its edge
float skLamp(vec3 r, vec3 at, vec2 size, float soft) {
  vec3 u = normalize(cross(vec3(0., 1., 0.), at)), v = cross(at, u);
  float d = dot(r, at); if (d <= 0.) return 0.;
  vec2 q = abs(vec2(dot(r, u), dot(r, v)) / d) - size;
  return (1. - smoothstep(-soft, soft, q.x)) * (1. - smoothstep(-soft, soft, q.y));
}
`;
const COLOUR = `
vec3 skP = vDish * skF;
float skSeen = 1. - smoothstep(.35, 1.1, length(fwidth(skP)));  // too fine to draw at this distance: leave it out
float skH = .5;
if (skA.x + skA.y > 0.) {
  skH = mix(.5, skNoise(skP) * .62 + skNoise(skP * 2.13 + 5.) * .38, skSeen);
  if (skA.z > 0.) skH = mix(skH, mix(.5, skBeads(skP), skSeen), skA.z);
}
diffuseColor.rgb = mix(diffuseColor.rgb, skTint, smoothstep(.28, .82, skH) * skA.x);
if (skB.x > 0.) diffuseColor.rgb *= 1. + (skNoise(vDish * 3.1 + 9.) - .5) * 2. * skB.x;
// shade inside food is warm and saturated, never grey
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * diffuseColor.rgb * .85, (1. - vAo) * skC.y);
`;
const RELIEF = `
if (skA.y > 0.) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1), high = skH * skA.y;
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * r1 + dFdy(high) * r2));
}
`;
const SOAK = `
totalEmissiveRadiance += diffuseColor.rgb * skB.y * vAo * (.4 + 1.2 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.));
`;
const SHADE = `
{
  reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo;
  reflectedLight.directDiffuse *= mix(1., vAo, .55); reflectedLight.directSpecular *= vAo;
  #ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= vAo * vAo; clearcoatSpecularDirect *= vAo;
  vec3 shineN = clearcoatNormal;
  #else
  vec3 shineN = normal;
  #endif
  if (skC.x > 0.) {
    vec3 eye = normalize(vViewPosition);
    vec3 back = inverseTransformDirection(reflect(-eye, shineN), viewMatrix);
    float soft = mix(.05, .5, roughnessFactor), rimmed = pow(1. - saturate(dot(shineN, eye)), 3.);
    float lamp = skLamp(back, normalize(vec3(-.5, .8, .25)), vec2(.3, .2), soft) * (.3 + rimmed);
    lamp += skLamp(back, normalize(vec3(.35, .5, -1.)), vec2(.75, .16), soft) * (.14 + rimmed * .9);  // from behind: the wet edge
    reflectedLight.directSpecular += vec3(1., .94, .84) * lamp * skC.x * vAo * vAo;
  }
}
`;
function patch(shader) {
  Object.assign(shader.uniforms, this.skin);
  const after = (code, chunk, extra) => code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${extra}`);
  shader.vertexShader = after(after(shader.vertexShader, 'common', 'attribute float ao; varying vec3 vDish; varying float vAo;'), 'begin_vertex', 'vDish = position; vAo = ao;');
  let f = after(shader.fragmentShader, 'common', HEAD);
  f = after(f, 'color_fragment', COLOUR);
  f = after(f, 'roughnessmap_fragment', 'roughnessFactor = clamp(roughnessFactor + (skH - .5) * skA.w, .05, 1.);');
  f = after(f, 'normal_fragment_maps', RELIEF);
  f = after(f, 'clearcoat_normal_fragment_begin', '#ifdef USE_CLEARCOAT\nclearcoatNormal = normalize(mix(clearcoatNormal, normal, skB.z));\n#endif');
  f = after(f, 'emissivemap_fragment', SOAK);
  shader.fragmentShader = after(f, 'aomap_fragment', SHADE);
}

export function dress(material, look = {}) {
  const k = { ...PLAIN, ...look };
  material.userData.look = k;  // plain data, so a cloned (gilded) material can be dressed again
  material.skin = {
    skF: { value: new THREE.Vector3(...k.f) }, skTint: { value: new THREE.Color(k.tint) },
    skA: { value: new THREE.Vector4(k.mix, k.bump, k.cell, k.rough) }, skB: { value: new THREE.Vector4(k.blot, k.glow, k.wet, 0) },
    skC: { value: new THREE.Vector2(k.gloss, k.deep) },
  };
  material.onBeforeCompile = patch;
  return material;
}

// Where pieces touch or sit deep in a heap, less light gets in. Marks the space the dish fills on a coarse
// grid, then lets every corner look around: the more it sees of its neighbours, the darker it is.
const CELL = 0.055, SIDE = 64, FLOOR = 6, at = (x, y, z) => ((x / CELL + SIDE / 2) | 0) + SIDE * (((y / CELL + FLOOR) | 0) + SIDE * ((z / CELL + SIDE / 2) | 0));
const inside = (x, y, z) => Math.abs(x) < 1.7 && Math.abs(z) < 1.7 && y > -0.3 && y < 3.1;
const LOOK = [];
for (let i = 0; i < 20; i++) { const y = 1 - (i + 0.5) / 10, r = Math.sqrt(1 - y * y), a = i * 2.39996; LOOK.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
export function shade(geometries) {
  const full = new Uint8Array(SIDE ** 3), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (const g of geometries) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
      const n = Math.min(24, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / CELL));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const s = u / n, t = v / n, w = 1 - s - t, x = A.x * w + B.x * s + C.x * t, y = A.y * w + B.y * s + C.y * t, z = A.z * w + B.z * s + C.z * t;
        if (inside(x, y, z)) full[at(x, y, z)] = 1;
      }
    }
  }
  for (const g of geometries) {
    const p = g.attributes.position, nor = g.attributes.normal, out = new Float32Array(p.count), seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
      const key = `${x * 500 | 0},${y * 500 | 0},${z * 500 | 0},${nx * 4 | 0},${ny * 4 | 0},${nz * 4 | 0}`;
      let v = seen.get(key);
      if (v === undefined) {
        let hit = 0, sum = 0;
        for (const [dx, dy, dz] of LOOK) {
          const facing = dx * nx + dy * ny + dz * nz;
          if (facing < 0.15) continue;
          sum += facing;
          for (const far of [0.1, 0.19, 0.3]) {
            const X = x + nx * 0.06 + dx * far, Y = y + ny * 0.06 + dy * far, Z = z + nz * 0.06 + dz * far;
            if (Y < 0 ? true : inside(X, Y, Z) && full[at(X, Y, Z)]) { hit += facing * (1.15 - far * 1.8); break; }
          }
        }
        v = Math.max(0.16, 1 - (sum ? hit / sum : 0) * 1.15); seen.set(key, v);
      }
      out[i] = v;
    }
    g.setAttribute('ao', new THREE.BufferAttribute(out, 1));
  }
}

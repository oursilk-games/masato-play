// The relatives around the table: sculpted faces, combed hair, patterned kimono. Everything is worked out in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dress, shade } from './skin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const canvas = (w, h, draw, colour = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const stuff = (color, look, extra = {}) => dress(new THREE.MeshPhysicalMaterial({ color, roughness: 0.7, envMapIntensity: 0.4, ...extra }), { gloss: 0, deep: 0.6, ...look });
const add = (parent, geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
const ball = (parent, material, r, x, y, z, sx = 1, sy = 1, sz = 1, fine = 20) => { const m = add(parent, new THREE.SphereGeometry(r, fine, Math.round(fine * 0.7)), material, x, y, z); m.scale.set(sx, sy, sz); return m; };
function limb(parent, material, a, b, ra, rb) {
  const d = V().subVectors(b, a), m = add(parent, new THREE.CylinderGeometry(rb, ra, d.length(), 10, 1, true), material);
  m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
  ball(parent, material, ra, a.x, a.y, a.z, 1, 1, 1, 10); ball(parent, material, rb, b.x, b.y, b.z, 1, 1, 1, 10);
}
const tube = (parent, material, pts, r, n = 12, sides = 6) => add(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, sides), material);
// a flat band of cloth lying on the body: wide across, thin towards you
function band(parent, material, pts, wide, thick) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n = 20, k = 8, geo = new THREE.TubeGeometry(curve, n, 1, k), p = geo.attributes.position, c = V(), out = V(), side = V();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, c); out.set(c.x * 0.5, 0, 1).normalize(); side.crossVectors(curve.getTangentAt(i / n), out).normalize();
    for (let j = 0; j <= k; j++) { const a = j / k * Math.PI * 2; p.setXYZ(i * (k + 1) + j, c.x + side.x * Math.cos(a) * wide + out.x * Math.sin(a) * thick, c.y + side.y * Math.cos(a) * wide + out.y * Math.sin(a) * thick, c.z + side.z * Math.cos(a) * wide + out.z * Math.sin(a) * thick); }
  }
  geo.computeVertexNormals(); return add(parent, geo, material);
}
// join everything that shares a material, then darken folds and corners
function weld(group, scale, lift) {
  const by = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh || m.userData.moves) continue;
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    if (!by.has(m.material)) by.set(m.material, []);
    by.get(m.material).push(g); group.remove(m);
  }
  const parts = [...by].map(([material, list]) => ({ material, geo: mergeGeometries(list) }));
  for (const { geo } of parts) geo.translate(0, lift, 0).scale(scale, scale, scale);
  shade(parts.map(p => p.geo));
  for (const { material, geo } of parts) { geo.scale(1 / scale, 1 / scale, 1 / scale).translate(0, -lift, 0); add(group, geo, material); }
}

// ---- the head ----
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
function sculpt(d, { man, old, child }) {
  const y0 = d.y, low = Math.max(0, -y0), jaw = 1 + Math.sin(Math.min(1, low * 1.25) * Math.PI) * (man ? 0.03 : child ? 0.04 : -0.03) - (man ? 0.16 : 0.26) * low ** 1.7;
  let x = d.x * 0.515 * jaw * (child ? 1.05 : 1), y = y0 * (child ? 0.63 : 0.69), z = d.z * 0.59;
  if (d.z < 0) z *= 1.04;
  const f = smooth(0.12, 0.6, d.z), a = Math.abs(x);
  if (!f) return V(x, y, z);
  const k = child ? 0.7 : 1, two = (cx, cy, sx, sy) => bump(a, y, cx, cy, sx, sy);
  z += f * (
    two(0.2, 0.185, 0.13, 0.055) * (man ? 0.05 : 0.026)                     // brow
    - two(0.2, 0.06, 0.12, 0.08) * 0.075                                    // eye sockets
    + bump(x, y, 0, 0.03, 0.05, 0.13) * 0.075 * k + bump(x, y, 0, -0.1, 0.062, 0.075) * 0.15 * k   // bridge and tip
    + two(0.07, -0.135, 0.036, 0.036) * 0.075 * k - bump(x, y, 0, -0.205, 0.05, 0.022) * 0.02       // nostrils
    + two(0.27, -0.12, 0.13, 0.11) * (child ? 0.06 : 0.034) - two(0.32, -0.3, 0.09, 0.1) * (old ? 0.05 : 0.015)
    + bump(x, y, 0, -0.3, 0.19, 0.1) * 0.05
    + bump(x, y, 0, -0.268, 0.105, 0.024) * (man ? 0.024 : 0.034) + bump(x, y, 0, -0.338, 0.085, 0.028) * (man ? 0.03 : 0.04)
    - bump(x, y, 0, -0.301, 0.13, 0.011) * 0.04 - bump(x, y, 0, -0.395, 0.09, 0.025) * 0.022
    + bump(x, y, 0, -0.49, 0.1, 0.07) * (man ? 0.07 : 0.045));
  if (old) {  // folds from the nose to the mouth, pouches under the eyes, furrows
    const t = (-0.12 - y) / 0.24, fold = 0.115 + t * 0.09;
    if (t > 0 && t < 1) z -= f * 0.028 * Math.exp(-(((a - fold) / 0.022) ** 2)) * Math.sin(t * Math.PI);
    z += f * two(0.2, -0.045, 0.09, 0.024) * 0.02;
    if (y > 0.25 && y < 0.5) z += f * Math.sin((y + x * x * 0.3) * 95) * 0.006 * Math.exp(-((x / 0.3) ** 2));
  }
  return V(x, y, z);
}
// more corners at the front, where the features are
function headGeometry(who, wide = 68, tall = 58) {
  const geo = new THREE.SphereGeometry(1, wide, tall), p = geo.attributes.position, uv = geo.attributes.uv, d = V();
  for (let i = 0; i < p.count; i++) {
    let a = uv.getX(i) * Math.PI * 2 - Math.PI, b = (0.5 - uv.getY(i)) * Math.PI;
    a -= 0.62 * Math.sin(a); b -= 0.28 * Math.sin(b * 2 + 0.3) - 0.28 * Math.sin(0.3) * Math.cos(b);
    d.set(Math.sin(a) * Math.cos(b), -Math.sin(b), Math.cos(a) * Math.cos(b));
    const q = sculpt(d, who); p.setXYZ(i, q.x, q.y, q.z); uv.setXY(i, q.x / 1.2 + 0.5, q.y / 1.5 + 0.5);
  }
  geo.computeVertexNormals(); return geo;
}
// painted straight on from the front: lips, blush, brows, pores, wrinkles
function complexion({ man, old, child, tone, hair, lips }) {
  const X = x => (x / 1.2 + 0.5) * 512, Y = y => (0.5 - y / 1.5) * 640;
  return canvas(512, 640, (c, w, h) => {
    c.fillStyle = tone; c.fillRect(0, 0, w, h);
    const soft = (x, y, rx, ry, color) => { c.save(); c.translate(X(x), Y(y)); c.scale(rx / 1.2 * 512, ry / 1.5 * 640); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${color})`); g.addColorStop(1, `rgba(${color.replace(/[^,]+$/, '0')})`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
    for (let i = 0; i < 160; i++) soft((rnd() - 0.5) * 1.1, (rnd() - 0.5) * 1.3, 0.03 + rnd() * 0.08, 0.03 + rnd() * 0.08, rnd() < 0.5 ? '190,80,55,.07' : '255,226,190,.08');
    for (const s of [-1, 1]) {
      soft(s * 0.29, -0.13, 0.17, 0.14, child ? '240,80,70,.42' : man ? '200,80,50,.2' : '225,80,75,.3');
      soft(s * 0.2, 0.06, 0.16, 0.1, man || old ? '110,50,40,.3' : '150,60,60,.24');
    }
    soft(0, -0.12, 0.09, 0.08, '215,80,60,.26'); soft(0, -0.5, 0.14, 0.09, '210,95,70,.15');
    for (const s of [-1, 1]) soft(s * 0.036, -0.178, 0.024, 0.014, '60,16,10,.85');  // nostrils
    if (man && !old) for (let i = 0; i < 2600; i++) { const a = rnd() * 7, r = Math.sqrt(rnd()), x = Math.cos(a) * r * 0.33, y = -0.38 + Math.sin(a) * r * 0.2; if (Math.abs(x) < 0.12 && y > -0.36 && y < -0.24) continue; c.fillStyle = `rgba(40,34,36,${0.1 + rnd() * 0.2})`; c.fillRect(X(x), Y(y), 1.4, 1.8); }
    // lips
    c.fillStyle = lips; c.beginPath(); c.moveTo(X(-0.135), Y(-0.302));
    c.bezierCurveTo(X(-0.08), Y(-0.262), X(-0.04), Y(-0.236), X(0), Y(-0.254)); c.bezierCurveTo(X(0.04), Y(-0.236), X(0.08), Y(-0.262), X(0.135), Y(-0.302));
    c.bezierCurveTo(X(0.07), Y(-0.38), X(-0.07), Y(-0.38), X(-0.135), Y(-0.302)); c.fill();
    c.strokeStyle = 'rgba(70,14,14,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(-0.14), Y(-0.3)); c.quadraticCurveTo(X(0), Y(-0.31), X(0.14), Y(-0.3)); c.stroke();
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 0.2; c.strokeStyle = 'rgba(255,205,195,.18)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(x), Y(-0.315)); c.lineTo(X(x * 1.03), Y(-0.35)); c.stroke(); }
    // brows, hair by hair
    c.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < (man ? 170 : 105); i++) {
      const t = rnd(), x = 0.085 + t * 0.25, y = 0.165 + Math.sin(t * 2.4) * 0.05 + (rnd() - 0.5) * (man ? 0.05 : 0.026) * (1.15 - t);
      c.strokeStyle = hair; c.globalAlpha = 0.45 + rnd() * 0.4; c.lineWidth = 1.7; c.beginPath(); c.moveTo(X(s * x), Y(y)); c.lineTo(X(s * (x + 0.035)), Y(y + 0.018 - t * 0.024)); c.stroke();
    }
    c.globalAlpha = 1;
    if (old) {
      c.strokeStyle = 'rgba(105,48,32,.42)'; c.lineWidth = 2.2;
      const line = (...q) => { c.beginPath(); c.moveTo(X(q[0]), Y(q[1])); c.quadraticCurveTo(X(q[2]), Y(q[3]), X(q[4]), Y(q[5])); c.stroke(); };
      for (const y of [0.3, 0.36, 0.42]) line(-0.27, y - 0.015, 0, y + 0.02 + rnd() * 0.01, 0.27, y - 0.015);
      for (const s of [-1, 1]) {
        for (const q of [0.05, 0.005, -0.04]) line(s * 0.34, 0.03 + q * 0.4, s * 0.38, 0.02 + q, s * 0.43, 0.02 + q * 1.7);
        line(s * 0.11, -0.13, s * 0.18, -0.2, s * 0.2, -0.34); line(s * 0.1, -0.035, s * 0.2, -0.085, s * 0.31, -0.03);
        for (let i = 0; i < 9; i++) soft(s * (0.25 + rnd() * 0.2), -0.05 + (rnd() - 0.5) * 0.5, 0.014 + rnd() * 0.016, 0.014 + rnd() * 0.014, '130,74,40,.4');
      }
    }
  });
}
let irises;
const iris = () => irises ||= canvas(256, 256, (c, w) => {  // the front of the eyeball is a quarter of the way round
  c.fillStyle = '#f3ede6'; c.fillRect(0, 0, w, w);
  for (let i = 0; i < 26; i++) { const a = rnd() * 7, r = 30 + rnd() * 20; c.strokeStyle = 'rgba(200,60,50,.22)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(64 + Math.cos(a) * r, 128 + Math.sin(a) * r * 1.7); c.lineTo(64 + Math.cos(a) * 60, 128 + Math.sin(a) * 100); c.stroke(); }
  c.save(); c.translate(64, 128); c.scale(0.5, 1);
  c.fillStyle = '#1c0e08'; c.beginPath(); c.arc(0, 0, 45, 0, 7); c.fill();
  for (let i = 0; i < 90; i++) { const a = rnd() * 7; c.strokeStyle = `rgba(${120 + rnd() * 50},${62 + rnd() * 26},24,.5)`; c.lineWidth = 2; c.beginPath(); c.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); c.lineTo(Math.cos(a) * 39, Math.sin(a) * 39); c.stroke(); }
  c.fillStyle = '#050304'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(-14, -17, 8, 0, 7); c.fill();
  c.restore();
});

function hairdo(head, who, locks) {
  const { man, old, child, balding, bun, tails } = who, geo = new THREE.SphereGeometry(1, 76, 42), p = geo.attributes.position, d = V();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i);
    const a = Math.atan2(d.x, d.z), side = Math.abs(a) / Math.PI;  // 0 at the forehead, 1 at the back
    const front = balding ? 1.2 : man ? 0.6 : child ? 0.44 : 0.62;
    let line = side < 0.42 ? front - smooth(0.12, 0.42, side) * (front - (man ? 0.02 : -0.02)) : (man ? 0.02 : -0.02) - smooth(0.42, 0.75, side) * (man ? 0.62 : 0.72);
    if (balding && side >= 0.3) line = 0.22 - smooth(0.42, 0.75, side) * 0.8;
    const top = balding ? smooth(0.62, 0.4, d.y) : 1, on = smooth(-0.05, 0.07, d.y - line) * top;
    const comb = man ? Math.sin(d.x * 38 + d.z * 5) : Math.sin(a * 30 + d.y * 4);
    const q = sculpt(d.clone().setZ(Math.min(d.z, 0.8)), { ...who, old: false });
    const flat = V(d.x * 0.515, d.y * (child ? 0.63 : 0.69), d.z * 0.6), k = 0.93 + on * (0.16 + (man ? 0.02 : 0.035) * smooth(0, 0.8, d.y) + comb * 0.009);
    (on > 0.02 ? flat : q.multiplyScalar(0.97)).multiplyScalar(k); const r = on > 0.02 ? flat : q; p.setXYZ(i, r.x, r.y, r.z);
  }
  geo.computeVertexNormals(); add(head, geo, locks);
  // loose locks on top of the mass
  if (!man) {
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
      const t = i / 10, w = (rnd() - 0.5) * 0.03;
      if (child) tube(head, locks, [[s * (0.02 + t * 0.4), 0.6 - t * 0.12, 0.24], [s * (0.03 + t * 0.44), 0.43 - t * 0.06, 0.52 - t * 0.17], [s * (0.03 + t * 0.44) + w, 0.24 - t * 0.02, 0.6 - t * 0.21]], 0.03, 9, 5);
      else tube(head, locks, [[s * 0.03, 0.66, 0.3 - t * 0.6], [s * (0.3 + t * 0.06), 0.56 - t * 0.02, 0.36 - t * 0.6], [s * 0.555, 0.18 + w, 0.17 - t * 0.5], [s * (0.46 - t * 0.2), 0.05 + t * 0.2, -0.34 - t * 0.14]], 0.028, 12, 5);
    }
  } else if (!balding) for (let i = 0; i < 60; i++) {
    const x = -0.3 + rnd() * 0.6, z = 0.36 - rnd() * 0.5, y = 0.775 * Math.sqrt(Math.max(0.05, 1 - (x / 0.58) ** 2 - (z / 0.7) ** 2)) - 0.02;
    tube(head, locks, [[x - 0.1, y - 0.04 + x * 0.12, z - 0.08], [x, y + 0.012, z + 0.02], [x + 0.1, y - 0.05 - x * 0.14, z + 0.08]], 0.016 + rnd() * 0.008, 5, 4);
  }
  if (balding) for (let i = 0; i < 70; i++) {  // a white beard on the chin
    const x = (rnd() - 0.5) * 0.26, z = 0.5 - Math.abs(x) * 0.5 - rnd() * 0.08;
    tube(head, locks, [[x, -0.42 - rnd() * 0.08, z], [x * 0.85, -0.6, z + 0.06], [x * 0.4, -0.76 - rnd() * 0.12 + Math.abs(x) * 0.6, z + 0.02]], 0.011, 6, 4);
  }
  if (bun) {
    ball(head, locks, 0.29, 0, 0.4, -0.55, 1.1, 0.95, 0.9, 28);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; tube(head, locks, [[Math.cos(a) * 0.1, 0.4 + Math.sin(a) * 0.1, -0.83], [Math.cos(a + 0.7) * 0.29, 0.4 + Math.sin(a + 0.7) * 0.26, -0.66], [Math.cos(a + 1.3) * 0.28, 0.4 + Math.sin(a + 1.3) * 0.25, -0.45]], 0.04, 10, 6); }
    const gold = stuff('#d6a94f', { gloss: 1, blot: 0 }, { metalness: 0.9, roughness: 0.25 });
    tube(head, gold, [[-0.45, 0.5, -0.55], [0.5, 0.66, -0.52]], 0.02); ball(head, stuff(old ? '#3f8a6a' : '#c8202a', { gloss: 1.4, glow: 0.15 }, { roughness: 0.15 }), 0.065, 0.52, 0.665, -0.52);
  }
  if (tails) for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1; tube(head, locks, [[s * 0.52, 0.3, -0.12], [s * 0.7 + x, 0.26 + z * 0.3, -0.13 + z], [s * 0.76 + x * 1.3, 0, -0.12 + z * 1.4], [s * 0.7 + x * 0.3, -0.28, -0.08 + z * 0.4]], 0.05, 10, 6); }
    const bow = stuff('#e8323c', { f: [30, 30, 30], tint: '#ff8a80', mix: 0.3, glow: 0.12, gloss: 0.4 });
    for (const t of [-1, 1]) ball(head, bow, 0.1, s * 0.57 + t * 0.075, 0.35 + t * s * 0.03, -0.05, 1, 0.65, 0.4); ball(head, bow, 0.045, s * 0.57, 0.35, -0.01);
  }
}

// ---- cloth ----
const flower = (c, x, y, r, petals, core, n = 5) => {
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + x; c.fillStyle = petals; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.4, a, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.stroke(); }
  c.fillStyle = core; c.beginPath(); c.arc(x, y, r * 0.24, 0, 7); c.fill();
};
const PATTERNS = {
  stripe: (c, w) => { for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(150,170,215,.22)'; c.fillRect(x, 0, 2, w); c.fillStyle = 'rgba(0,0,10,.25)'; c.fillRect(x + 6, 0, 5, w); } },
  camellia: (c, w) => { for (const [x, y, r] of [[60, 60, 34], [180, 120, 40], [90, 200, 30], [220, 230, 24], [230, 30, 20]]) { c.fillStyle = 'rgba(60,110,60,.8)'; for (const a of [0.4, 2.5]) { c.beginPath(); c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.55, r * 0.22, a, 0, 7); c.fill(); } flower(c, x, y, r, '#e9a7a0', '#f0c448'); } },
  komon: (c, w) => { c.strokeStyle = 'rgba(222,205,225,.42)'; c.lineWidth = 1.6; for (let y = 0; y < w; y += 32) for (let x = (y / 32 % 2) * 16; x < w + 16; x += 32) for (const r of [15, 10, 5]) { c.beginPath(); c.arc(x, y + 16, r, Math.PI, 0); c.stroke(); } },
  tsumugi: (c, w) => { for (let i = 0; i < 900; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(170,180,140,.16)' : 'rgba(0,0,0,.2)'; c.fillRect(rnd() * w, rnd() * w, 3 + rnd() * 14, 1.4); } },
  blossom: (c, w) => { for (let i = 0; i < 13; i++) flower(c, rnd() * w, rnd() * w, 13 + rnd() * 20, ['#fff0e6', '#ffd27a', '#ffb0bc'][i % 3], '#d8442a'); },
};
const weave = (base, pattern) => canvas(256, 256, (c, w) => {
  c.fillStyle = base; c.fillRect(0, 0, w, w); PATTERNS[pattern](c, w);
  for (let i = 0; i < w; i += 2) { c.fillStyle = i % 4 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; c.fillRect(0, i, w, 1); c.fillRect(i, 0, 1, w); }
});
const brocade = base => canvas(256, 256, (c, w) => {
  c.fillStyle = base; c.fillRect(0, 0, w, w); c.lineWidth = 3;
  for (let y = 0; y <= w; y += 64) for (let x = 0; x <= w; x += 64) { c.strokeStyle = 'rgba(120,30,20,.5)'; c.beginPath(); c.moveTo(x, y - 32); c.lineTo(x + 32, y); c.lineTo(x, y + 32); c.lineTo(x - 32, y); c.closePath(); c.stroke(); flower(c, x, y, 13, 'rgba(255,238,190,.75)', 'rgba(150,50,30,.8)'); }
});

export function relative({ kimono, obi, hair, at: [x, z], size, man, glasses, bun, tails, balding, old, child, pattern, tone = '#e0a37e' }) {
  const who = { man, old, child, balding, bun, tails, tone, hair, lips: man ? '#b0685a' : old ? '#b85a52' : child ? '#dc6c68' : '#c02c30' };
  const g = new THREE.Group(); g.position.set(x, -1.75, z); g.scale.setScalar(size);
  g.rotation.y = Math.atan2(-x, -z);  // facing the box
  const flesh = { f: [34, 34, 34], tint: '#c97a58', mix: 0.12, bump: 0.0025, blot: 0.05, glow: 0.13, gloss: 0.32, wet: 1, deep: 0.9 }, waxy = { roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.4 };
  const skin = stuff(tone, flesh, waxy), face = stuff('#ffffff', flesh, { ...waxy, map: complexion(who) });
  const cloth = stuff('#ffffff', { blot: 0.1, glow: 0.02 }, { map: weave(kimono, pattern), roughness: 0.82, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(kimono).lerp(new THREE.Color('#ffffff'), 0.4) });
  const sash = stuff('#ffffff', { blot: 0.05, glow: 0.03, gloss: 0.25 }, { map: brocade(obi), roughness: 0.5 }), white = stuff('#f1eadc', { f: [40, 40, 40], bump: 0.002, glow: 0.06 }, { roughness: 0.85 });
  const locks = stuff(hair, { f: [46, 5, 46], tint: old ? '#ffffff' : '#5a3a28', mix: 0.35, bump: 0.012, blot: 0.15, glow: 0.02, gloss: 0.55, wet: 0.6 }, { roughness: 0.42, clearcoat: 0.3 });
  const wide = man ? 1.1 : 0.94;

  const torso = new THREE.Group(); g.add(torso);
  const outline = new THREE.SplineCurve([[0.92, 0.1], [0.9, 0.5], [0.86, 0.95], [0.72, 1.6], [0.68, 1.95], [0.74, 2.45], [0.88, 2.9], [0.86, 3.18], [0.62, 3.4], [0.3, 3.5], [0.02, 3.52]].map(p => new THREE.Vector2(...p)));
  const robe = new THREE.LatheGeometry(outline.getPoints(38), 52), p = robe.attributes.position, uv = robe.attributes.uv;
  for (let i = 0; i < p.count; i++) {  // creases gather at the sash and fan out from it
    const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(X, Z), near = Math.exp(-(((Y - 1.95) / 0.7) ** 2)), r = Math.hypot(X, Z);
    const k = 1 + (Math.sin(a * 13 + Math.sin(Y * 3) * 1.6) * 0.022 + Math.sin(a * 29 + Y * 2) * 0.008) * (0.25 + near) + (Y > 2.3 ? Math.sin((Y * 1.6 + Math.abs(a) * 1.3) * 9) * 0.013 * smooth(0.25, 0.7, Math.abs(a)) : 0);
    if (r > 0.1) { p.setX(i, X * k); p.setZ(i, Z * k); }
    uv.setXY(i, uv.getX(i) * 5, Y * 0.85);
  }
  robe.computeVertexNormals(); add(torso, robe, cloth).scale.set(wide, 1, 0.62);
  const tall = man ? 0.3 : 0.62, waist = man ? 1.8 : 2.1, belt = new THREE.CylinderGeometry(0.76, 0.75, tall, 56, 6, true), bp = belt.attributes.position, bu = belt.attributes.uv;
  for (let i = 0; i < bp.count; i++) { const k = 1 + Math.sin(bp.getY(i) * 34) * 0.006; bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k); bu.setXY(i, bu.getX(i) * 7, bu.getY(i) * tall * 1.6); }
  belt.computeVertexNormals(); add(torso, belt, sash, 0, waist, 0).scale.set(wide, 1, 0.66);
  if (!man) {  // the cord and its knot, the scarf tucked in along the top
    const cord = stuff(child ? '#3fa07a' : '#f0e2c0', { f: [30, 60, 30], tint: '#c84030', mix: 0.35, glow: 0.05 }), scarf = stuff(child ? '#ffd0d0' : '#e8b8a8', { f: [14, 14, 14], bump: 0.01, glow: 0.08 });
    const round = (material, y, r, grow) => { const t = add(torso, new THREE.TorusGeometry(0.76 * grow, r, 8, 56), material, 0, y, 0); t.rotation.x = Math.PI / 2; t.scale.set(wide, 0.67, 1); };
    round(cord, 2.1, 0.035, 1.015); round(scarf, 2.42, 0.05, 0.99); ball(torso, cord, 0.075, 0, 2.1, 0.545, 1.2, 0.9, 0.7);
  }
  // crossed collar, white under-collar showing
  for (const s of [1, -1]) {
    const lift = s > 0 ? 0 : 0.03;  // left front lies over the right
    band(torso, white, [[s * 0.25, 3.58, 0.12], [s * 0.21, 3.3, 0.46 + lift], [s * 0.04, 2.95, 0.6 + lift], ...(s < 0 ? [[-s * 0.2, 2.55, 0.5 + lift], [-s * 0.34, 2.15, 0.33]] : [[-s * 0.1, 2.75, 0.5]])], 0.08, 0.035);
    band(torso, cloth, [[s * 0.38, 3.52, 0.12], [s * 0.33, 3.22, 0.48 + lift], [s * 0.13, 2.84, 0.63 + lift], ...(s < 0 ? [[-s * 0.13, 2.5, 0.5 + lift], [-s * 0.3, 2.0, 0.32]] : [[0.02, 2.66, 0.5]])], 0.105, 0.045);
  }
  // arms reach forward and rest their hands on the table edge
  const past = Math.max((Math.abs(x) - 7.25) * Math.hypot(x, z) / (Math.abs(x) || 1), (Math.abs(z) - 7.25) * Math.hypot(x, z) / (Math.abs(z) || 1));
  const reach = Math.min(1.7, Math.max(0.95, past / size + 0.35)), top = 1.05 / size + 0.16;  // table top is at -0.7
  const right = new THREE.Group(); g.add(right);
  const nail = stuff('#f2b8a4', { glow: 0.12, gloss: 1.2, blot: 0 }, { roughness: 0.2, clearcoat: 1 });
  for (const s of [-1, 1]) {
    const part = s < 0 ? right : torso;
    const shoulder = V(s * 0.76 * wide, 3.06, 0), elbow = V(s * 1.1 * wide, 2.0, 0.3), cuff = V(s * 0.72, top + 0.16, reach * 0.66), wrist = V(s * 0.5, top + 0.05, reach - 0.2);
    // one sleeve from shoulder to cuff, wide at the mouth and creased at the elbow
    const line = new THREE.CatmullRomCurve3([shoulder.clone().add(V(-s * 0.12, 0.08, 0)), shoulder, V().lerpVectors(shoulder, elbow, 0.55).add(V(s * 0.05, 0, 0)), elbow, V().lerpVectors(elbow, cuff, 0.55), cuff]);
    const sleeve = new THREE.TubeGeometry(line, 40, 0.27, 16), sp = sleeve.attributes.position, su = sleeve.attributes.uv, c = V();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40; line.getPointAt(t, c);
      for (let j = 0; j <= 16; j++) {
        const n = i * 17 + j, dx = sp.getX(n) - c.x, dy = sp.getY(n) - c.y, dz = sp.getZ(n) - c.z, a = j / 16 * Math.PI * 2, bend = Math.exp(-(((t - 0.52) / 0.16) ** 2));
        const k = 1 + Math.sin(t * 74 + Math.sin(a) * 1.8) * (0.02 + bend * 0.05) + Math.sin(a * 5 + t * 6) * 0.03, hang = dy < 0 ? 1 + smooth(0.55, 1, t) * 0.75 : 1;
        sp.setXYZ(n, c.x + dx * k, c.y + dy * k * hang, c.z + dz * k); su.setXY(n, j / 16 * 1.4, t * 2);
      }
    }
    sleeve.computeVertexNormals(); add(part, sleeve, cloth);
    ball(part, stuff('#1a0c08', { blot: 0 }), 0.235, cuff.x, cuff.y, cuff.z, 0.98, 0.98, 0.5);  // the dark inside of the sleeve
    limb(part, skin, cuff, wrist, 0.125, 0.092);
    ball(part, skin, 0.15, s * 0.46, top + 0.01, reach - 0.07, 0.95, 0.46, 1.15, 24);
    for (let i = 0; i < 4; i++) {
      const fx = s * (0.35 + i * 0.072), far = 0.24 - Math.abs(i - 1.4) * 0.035, a = V(fx, top + 0.02, reach + 0.02), m = V(fx - s * 0.012, top + 0.035, reach + 0.02 + far * 0.45), e = V(fx - s * 0.02, top - 0.035, reach + far);
      limb(part, skin, a, m, 0.04, 0.036); limb(part, skin, m, e, 0.036, 0.028); ball(part, nail, 0.024, e.x, e.y + 0.021, e.z + 0.012, 0.85, 0.4, 1.15, 10);
    }
    limb(part, skin, V(s * 0.37, top, reach - 0.12), V(s * 0.28, top - 0.01, reach - 0.02), 0.05, 0.042); limb(part, skin, V(s * 0.28, top - 0.01, reach - 0.02), V(s * 0.23, top - 0.035, reach + 0.08), 0.042, 0.033);
  }
  limb(torso, skin, V(0, 3.35, 0.0), V(0, 3.86, 0.04), man ? 0.23 : 0.19, man ? 0.22 : 0.18);
  weld(torso, 0.6, 0); weld(right, 0.6, 0);

  const head = new THREE.Group(); head.position.set(0, 4.22, 0.12); g.add(head);
  const skull = headGeometry(who); add(head, skull, face);
  const on = (X, Y) => { const q = skull.attributes.position; let best = 9, zz = 0; for (let i = 0; i < q.count; i++) { if (q.getZ(i) < 0.1) continue; const e = Math.hypot(q.getX(i) - X, q.getY(i) - Y); if (e < best) { best = e; zz = q.getZ(i); } } return zz; };
  const wet = stuff('#ffffff', { blot: 0, glow: 0.14, gloss: 1.2, deep: 0.2 }, { map: iris(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), lash = stuff('#160b08', { blot: 0 }, { roughness: 0.5 });
  const R = child ? 0.115 : 0.1, back = on(0.2, 0.06) - R * 0.6, open = old ? 0.29 : child ? 0.2 : 0.24;
  for (const s of [-1, 1]) {
    ball(head, wet, R, s * 0.2, 0.055, back, 1.12, 1, 1, 26);
    const lid = (from, to, tilt, r) => { const m = add(head, new THREE.SphereGeometry(r, 26, 10, 0, Math.PI * 2, Math.PI * from, Math.PI * to), skin, s * 0.2, 0.055, back); m.scale.set(1.15, 1, 1); m.rotation.set(tilt, 0, -s * 0.07); return m; };
    lid(0, open + 0.06, 0.18, R * 1.1); lid(0.67, 0.33, 0.1, R * 1.08);
    const edge = add(head, new THREE.TorusGeometry(R * 1.1 * Math.sin(Math.PI * (open + 0.06)), man ? 0.007 : 0.011, 6, 26, Math.PI), lash, s * 0.2, 0.055, back);
    edge.geometry.rotateX(Math.PI / 2).translate(0, R * 1.1 * Math.cos(Math.PI * (open + 0.06)), 0); edge.scale.set(1.15, 1, 1); edge.rotation.set(0.18, 0, -s * 0.07);
    // ears: a rim, a lobe and a hollow
    const ear = [[s * 0.5, 0.1, 0.03], [s * 0.58, 0.14, -0.03], [s * 0.61, 0.04, -0.07], [s * 0.57, -0.08, -0.03], [s * 0.51, -0.14, 0.02]];
    ball(head, skin, 0.12, s * 0.53, 0, -0.01, 0.35, 1.05, 0.7); tube(head, skin, ear, 0.026, 14, 8); ball(head, skin, 0.042, s * 0.525, -0.12, 0.02, 0.7, 1, 0.8);
  }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.301, on(0, -0.301) - 0.012); head.add(mouth);
  const gape = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: '#3a0a0a', roughness: 0.4 })); gape.scale.set(0.085, 0.011, 0.03); mouth.add(gape);
  hairdo(head, who, locks);
  if (glasses) {
    const rim = stuff('#b08a4a', { gloss: 1, blot: 0 }, { roughness: 0.25, metalness: 0.7 });
    for (const s of [-1, 1]) { add(head, new THREE.TorusGeometry(0.155, 0.013, 8, 36), rim, s * 0.2, 0.045, 0.6).scale.y = 0.86; tube(head, rim, [[s * 0.355, 0.07, 0.59], [s * 0.53, 0.08, 0.34], [s * 0.575, 0.05, -0.02]], 0.011); }
    tube(head, rim, [[-0.05, 0.07, 0.6], [0, 0.095, 0.625], [0.05, 0.07, 0.6]], 0.012);
  }
  weld(head, 1, 0.95);
  // the reaching arm in scene.js is built from plain rods: it takes these colours without the grain
  const plain = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, envMapIntensity: 0.3, ...extra });
  g.userData = { head, pupils: [], mouth, phase: rnd() * 9, right, wide, skin: plain(tone, { emissive: '#3a1c10' }), cloth: plain('#ffffff', { map: cloth.map, roughness: 0.85 }) };
  return g;
}

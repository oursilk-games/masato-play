// The player's own hands, seen from their own eyes: skin wrapped smoothly round a skeleton of tapered capsules.
import * as THREE from 'three';

const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ff9a7a'), sheenRoughness: 0.5 });
const nail = new THREE.MeshPhysicalMaterial({ color: '#e7a596', roughness: 0.25, clearcoat: 1 });
let cloth;
const fabric = () => {
  if (cloth) return cloth;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1e2748'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 6); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 2);
  return (cloth = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }));
};

// distance to a capsule whose radius runs from ra to rb
function capsule(px, py, pz, [ax, ay, az, bx, by, bz, ra, rb]) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t, pz - az - dz * t) - (ra + (rb - ra) * t);
}

// "surface nets": one vertex in every cell the surface passes through, joined into quads
function wrap(bones, k, cell) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of bones) for (let a = 0; a < 3; a++) { const r = Math.max(b[6], b[7]) + cell * 2; lo[a] = Math.min(lo[a], b[a] - r, b[a + 3] - r); hi[a] = Math.max(hi[a], b[a] + r, b[a + 3] + r); }
  const n = lo.map((v, a) => Math.ceil((hi[a] - v) / cell) + 1);
  const field = (x, y, z) => {
    let d = 1e9;
    for (const b of bones) { const e = capsule(x, y, z, b), h = Math.max(0, k - Math.abs(d - e)) / k; d = Math.min(d, e) - h * h * k * 0.25; }
    return d;
  };
  const at = (i, j, m) => i + n[0] * (j + n[1] * m);
  const val = new Float32Array(n[0] * n[1] * n[2]);
  for (let m = 0; m < n[2]; m++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[at(i, j, m)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + m * cell);
  const id = new Int32Array(val.length).fill(-1), pos = [], nor = [], col = [], index = [];
  const base = new THREE.Color('#d59a7e'), warm = new THREE.Color('#c97764'), c = new THREE.Color();
  for (let m = 0; m < n[2] - 1; m++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let x = 0, y = 0, z = 0, hits = 0;
    for (let e = 0; e < 8; e++) for (const bit of [1, 2, 4]) {
      if (e & bit) continue;
      const a = [i + (e & 1), j + (e >> 1 & 1), m + (e >> 2 & 1)], f = e | bit, b = [i + (f & 1), j + (f >> 1 & 1), m + (f >> 2 & 1)];
      const va = val[at(...a)], vb = val[at(...b)];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb); x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; hits++;
    }
    if (!hits) continue;
    const p = [lo[0] + x / hits * cell, lo[1] + y / hits * cell, lo[2] + z / hits * cell], h = cell * 0.5;
    const g = new THREE.Vector3(field(p[0] + h, p[1], p[2]) - field(p[0] - h, p[1], p[2]), field(p[0], p[1] + h, p[2]) - field(p[0], p[1] - h, p[2]), field(p[0], p[1], p[2] + h) - field(p[0], p[1], p[2] - h)).normalize();
    id[at(i, j, m)] = pos.length / 3;
    pos.push(...p); nor.push(g.x, g.y, g.z);
    // fingertips and knuckles are a little redder, with a fine mottle
    const red = Math.min(1, Math.max(0, (p[1] - 1.25) * 0.9)) * 0.7 + Math.random() * 0.12;
    c.copy(base).lerp(warm, red); col.push(c.r, c.g, c.b);
  }
  const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let m = 1; m < n[2] - 1; m++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let a = 0; a < 3; a++) {
    const p = [i, j, m], q = [i + step[a][0], j + step[a][1], m + step[a][2]], va = val[at(...p)];
    if (va < 0 === val[at(...q)] < 0) continue;
    const u = step[(a + 1) % 3], w = step[(a + 2) % 3];
    const v = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => id[at(i - u[0] * (1 - s) - w[0] * (1 - t), j - u[1] * (1 - s) - w[1] * (1 - t), m - u[2] * (1 - s) - w[2] * (1 - t))]);
    if (va < 0) index.push(v[0], v[1], v[2], v[0], v[2], v[3]); else index.push(v[0], v[2], v[1], v[0], v[3], v[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  return geo;
}

// curl: how far each finger bends (radians per joint), thumb: how far the thumb comes across the palm.
// side 1 is the right hand. Local axes: fingers point +y, the palm faces +z.
export function hand(side, { curl = [0.3, 0.3, 0.35, 0.4], thumb = 0.3 } = {}) {
  const bones = [], tips = [];
  const xs = [0.3, 0.09, -0.12, -0.31], len = [[0.44, 0.3, 0.25], [0.5, 0.33, 0.27], [0.46, 0.31, 0.26], [0.36, 0.24, 0.23]];
  xs.forEach((x, f) => {
    bones.push([x * 0.55, 0.05, 0, x, 0.95, 0, 0.19, 0.15]);
    let p = [x, 0.95, 0], a = 0;
    len[f].forEach((l, s) => {
      a += curl[f] * (s ? 1 : 0.8);
      const q = [p[0] + x * 0.05, p[1] + Math.cos(a) * l, p[2] + Math.sin(a) * l];
      const r = (0.122 - s * 0.012) * (f === 3 ? 0.88 : 1);
      bones.push([...p, ...q, r, r - 0.014]);
      if (s === 2) tips.push([p, q, r - 0.014]);
      p = q;
    });
  });
  // the thumb, from the heel of the hand
  const t0 = [0.26, 0.2, 0.03], t1 = [0.62 - thumb * 0.2, 0.62, 0.12 + thumb * 0.25], t2 = [0.7 - thumb * 0.45, 0.98, 0.16 + thumb * 0.42], t3 = [0.7 - thumb * 0.68, 1.22, 0.18 + thumb * 0.55];
  bones.push([...t0, ...t1, 0.24, 0.16], [...t1, ...t2, 0.155, 0.135], [...t2, ...t3, 0.135, 0.105]);
  tips.push([t2, t3, 0.105]);
  bones.push([0, 0.15, 0, 0, -0.9, -0.02, 0.34, 0.3]);  // wrist and forearm

  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const flesh = new THREE.Mesh(wrap(bones, 0.11, 0.036), skin); flesh.castShadow = flesh.receiveShadow = true; inner.add(flesh);
  for (const [p, q, r] of tips) {
    const dir = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    const back = new THREE.Vector3(0, 0, -1).addScaledVector(dir, dir.z).normalize();  // nails sit on the back of the finger
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), nail);
    m.scale.set(r * 0.72, r * 1.15, r * 0.3);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, back), dir, back));
    m.position.set(q[0], q[1], q[2]).addScaledVector(dir, -r * 0.35).addScaledVector(back, r * 0.84);
    inner.add(m);
  }
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.85, 3.6, 40, 1, true), fabric()); sleeve.position.y = -2.5; sleeve.scale.z = 0.8; sleeve.castShadow = true; inner.add(sleeve);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 10, 48), new THREE.MeshStandardMaterial({ color: '#e9e1d0', roughness: 0.9 })); hem.rotation.x = Math.PI / 2; hem.scale.y = 0.8; hem.position.y = -0.7; inner.add(hem);
  inner.scale.x = side;
  return g;
}
// put a hand somewhere: wrist position, where the fingers point, where the palm faces
export function place(h, [x, y, z], fingers, palm) {
  const f = new THREE.Vector3(...fingers).normalize(), p = new THREE.Vector3(...palm);
  p.addScaledVector(f, -p.dot(f)).normalize();
  h.position.set(x, y, z);
  h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f, p), f, p));
  return h;
}

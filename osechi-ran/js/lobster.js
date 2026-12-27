// An Ise lobster modelled after a real one: grainy red-brown shell, ridged tail with a fan,
// thick spiny antennae and jointed orange legs. Head toward +z, standing on y = 0.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = c => new THREE.Color(c);

// small repeatable randomness, so the lobster looks the same every time
function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), mix = THREE.MathUtils.lerp;
  const p = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(p(0, 0, 0), p(1, 0, 0), u), mix(p(0, 1, 0), p(1, 1, 0), u), v),
             mix(mix(p(0, 0, 1), p(1, 0, 1), u), mix(p(0, 1, 1), p(1, 1, 1), u), v), w);
}

// pitted skin of the shell, used as a bump map
function grainTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), rand = seeded(3);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rand() < 0.55 ? '#b4b4b4' : '#4a4a4a';
    g.beginPath(); g.arc(rand() * S, rand() * S, 0.6 + rand() * 2, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2);
  return t;
}

export function makeLobster({ plated = false } = {}) {
  const rand = seeded(7);
  const body = new THREE.Group(), feelers = [], legs = [];
  const shell = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.48, clearcoat: 0.7, clearcoatRoughness: 0.2, bumpMap: grainTexture(), bumpScale: 1.1 });
  const gloss = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const add = (geo, mat, parent = body) => { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // a surface given by point(u, v) and colour(u, v, point)
  function surface(nu, nv, point, colour, parent = body, mat = shell) {
    const pos = [], cols = [], uvs = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = point(i / nu, j / nv), c = colour(i / nu, j / nv, p);
      pos.push(p.x, p.y, p.z); cols.push(c.r, c.g, c.b); uvs.push(j / nv, i / nu);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return add(g, mat, parent);
  }

  // mottled shell colour: dark patches, rusty grain and a few pale freckles
  const mottle = (base, p) => {
    const c = col(base);
    c.lerp(col('#1d0504'), Math.max(0, noise(p.x * 5, p.y * 5, p.z * 5) - 0.38) * 1.6);
    c.lerp(col('#9a2a14'), Math.max(0, noise(p.x * 17, p.y * 17, p.z * 17) - 0.6) * 1.8);
    if (noise(p.x * 34, p.y * 34, p.z * 34) > 0.86) c.lerp(col('#d99a74'), 0.55);
    return c;
  };
  // a barrel along z with a flatter belly
  const barrel = (z0, z1, halfW, halfH, midY, lift, colour, grain) => surface(20, 56, (u, v) => {
    const a = v * Math.PI * 2, z = THREE.MathUtils.lerp(z0, z1, u);
    const x = Math.cos(a) * halfW(u), s = Math.sin(a), y = midY(u) + s * halfH(u) * (s < 0 ? 0.55 : 1);
    const bump = 1 + (noise(x * 13, y * 13, z * 13) - 0.5) * grain + lift(u);
    return V(x * bump, midY(u) + (y - midY(u)) * bump, z);
  }, colour);

  // carapace
  const cw = u => 0.3 + 0.33 * Math.sin(Math.PI * (0.12 + u * 0.72)), ch = u => cw(u) * 0.92, cy = u => 0.66 + u * 0.06;
  barrel(-0.18, 1.22, cw, ch, cy, u => (u < 0.08 ? 0.07 : 0) - (Math.abs(u - 0.5) < 0.03 ? 0.035 : 0),
    (u, v, p) => mottle(u < 0.07 ? '#2a0907' : '#5c140d', p), 0.12);
  // its grain of small warts and sharper spines
  const wart = new THREE.ConeGeometry(1, 1.6, 7); wart.translate(0, 0.5, 0);
  const warts = new THREE.InstancedMesh(wart, new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.7 }), 420);
  const dummy = new THREE.Object3D(), up = V(0, 1, 0);
  for (let i = 0; i < warts.count; i++) {
    const u = 0.06 + rand() * 0.92, a = Math.PI * (-0.02 + rand() * 1.04), big = i < 22;
    dummy.position.set(Math.cos(a) * cw(u), cy(u) + Math.sin(a) * ch(u), -0.18 + u * 1.4);
    const n = V(Math.cos(a) / cw(u), Math.sin(a) / ch(u), big ? 1.6 : 0.3).normalize();
    dummy.quaternion.setFromUnitVectors(up, n);
    const r = big ? 0.035 + rand() * 0.015 : 0.01 + rand() * 0.016;
    dummy.scale.set(r, r * (big ? 2.6 : 0.8), r); dummy.updateMatrix(); warts.setMatrixAt(i, dummy.matrix);
    warts.setColorAt(i, col(big ? '#8f3416' : ['#2c0807', '#5c150d', '#7c2a14', '#b9825c'][rand() * 4 | 0]));
  }
  warts.castShadow = true; body.add(warts);

  // six overlapping tail plates, each with a red lip
  for (let i = 0; i < 6; i++) {
    const k = 1 - i * 0.06, z1 = -0.12 - i * 0.33, z0 = z1 - 0.42;
    const w = u => 0.56 * k * (1.06 - u * 0.12), h = u => 0.45 * k * (1.06 - u * 0.14), y = () => 0.63 - i * 0.045;
    barrel(z0, z1, w, h, y, u => (u < 0.14 ? 0.05 : u < 0.24 ? -0.035 : 0), (u, v, p) => {
      const c = mottle('#3c0e0d', p);
      if (u < 0.08) c.lerp(col('#8e2414'), 0.7);
      if (Math.abs(u - 0.2) < 0.05) c.lerp(col('#1c0505'), 0.7);
      return c;
    }, 0.035);
    for (const s of [-1, 1]) {  // the pointed skirt on each side, with its pale spot
      const tip = add(new THREE.ConeGeometry(0.075 * k, 0.3 * k, 8), gloss('#551209'));
      tip.position.set(s * w(0.5) * 0.96, y() - 0.14, z0 + 0.17); tip.rotation.set(-0.5, 0, s * 2.55);
      const dot = add(new THREE.SphereGeometry(0.026, 8, 6), gloss('#ecd9c4')); dot.position.set(s * w(0.4) * 0.97, y() + 0.02, z0 + 0.19);
    }
  }
  // tail fan: five broad blades, dark in the middle and red at the edge
  for (const [a, len, wide, lift] of [[-1.0, 0.95, 0.3, 0], [-0.5, 1.06, 0.31, 0.04], [0, 1.0, 0.33, 0.085], [0.5, 1.06, 0.31, 0.035], [1.0, 0.95, 0.3, -0.005]]) {
    surface(18, 14, (u, v) => {
      const s = v * 2 - 1, w = wide * Math.sin(Math.PI * (0.16 + u * 0.66)) * (u > 0.9 ? 1 - (u - 0.9) * 2.5 : 1);
      const l = len * u * (1 - Math.max(0, u - 0.8) * s * s * 0.5), x = s * w;
      return V(x * Math.cos(a) - Math.sin(a) * l, 0.37 + lift + u * 0.06 + s * s * 0.07 + Math.sin(s * 14) * 0.006 * u, -2.1 - x * Math.sin(a) - Math.cos(a) * l);
    }, (u, v, p) => {
      const c = mottle('#34100e', p), edge = Math.max(Math.abs(v * 2 - 1), (u - 0.45) * 2);
      if (edge > 0.68) c.lerp(col('#a82c1c'), Math.min(1, (edge - 0.68) * 3.5));
      return c;
    }, body, Object.assign(shell.clone(), { side: THREE.DoubleSide }));
  }

  // a tapering rod through points, with rings of colour
  function rod(parent, pts, r0, r1, base, seg = 40) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), frames = curve.computeFrenetFrames(seg, false);
    surface(seg, 10, (u, v) => {
      const i = Math.round(u * seg), a = v * Math.PI * 2, r = THREE.MathUtils.lerp(r0, r1, u);
      return curve.getPointAt(u).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
    }, (u, v, p) => mottle(base, p), parent);
    return curve;
  }
  const ball = (parent, p, r, color) => { const o = add(new THREE.SphereGeometry(r, 16, 12), gloss(color), parent); o.position.set(...p); return o; };
  function thorns(parent, curve, r0, r1, n) {
    const geo = new THREE.ConeGeometry(1, 1, 6); geo.translate(0, 0.5, 0);
    const m = new THREE.InstancedMesh(geo, gloss('#7c3418'), n);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, t = curve.getTangentAt(u), r = THREE.MathUtils.lerp(r0, r1, u);
      const side = V(rand() - 0.5, rand() - 0.2, rand() - 0.5).projectOnPlane(t).normalize();
      dummy.position.copy(curve.getPointAt(u)).addScaledVector(side, r * 0.8);
      dummy.quaternion.setFromUnitVectors(up, side.addScaledVector(t, 0.8).normalize());
      dummy.scale.set(r * 0.28, r * 1.1, r * 0.28); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix);
    }
    m.castShadow = true; parent.add(m);
  }

  // the front of the head: a ridged face plate with mouthparts, so it never looks hollow
  surface(10, 40, (u, v) => {
    const a = v * Math.PI * 2, r = Math.cos(u * Math.PI / 2), y = Math.sin(a) * ch(1) * r;
    return V(Math.cos(a) * cw(1) * r, cy(1) + y * (y < 0 ? 0.55 : 1), 1.215 + Math.sin(u * Math.PI / 2) * 0.17);
  }, (u, v, p) => {
    const c = mottle('#8a2a16', p);
    if (Math.abs(p.x) < 0.035) c.lerp(col('#e0713a'), 0.8);
    if (p.y < cy(1) - 0.05) c.lerp(col('#d9602c'), 0.45);
    return c;
  });
  for (const s of [-1, 1]) {
    rod(body, [[s * 0.07, 0.66, 1.36], [s * 0.2, 0.55, 1.46], [s * 0.1, 0.42, 1.42]], 0.055, 0.02, '#d9602c', 10);
    rod(body, [[s * 0.18, 0.68, 1.33], [s * 0.34, 0.55, 1.42], [s * 0.26, 0.4, 1.4]], 0.045, 0.015, '#b5421e', 10);
    rod(body, [[s * 0.06, 0.88, 1.36], [s * 0.2, 0.82, 1.42], [s * 0.36, 0.86, 1.3]], 0.028, 0.01, '#e8884a', 10);
  }

  // face: eyes on short red stalks under two horns
  for (const s of [-1, 1]) {
    rod(body, [[s * 0.17, 0.92, 1.1], [s * 0.3, 1.03, 1.28]], 0.09, 0.08, '#a62c17', 8);
    ball(body, [s * 0.33, 1.06, 1.34], 0.105, '#0b0404'); ball(body, [s * 0.355, 1.1, 1.42], 0.017, '#ffffff');
    const horn = rod(body, [[s * 0.1, 1.12, 0.95], [s * 0.18, 1.3, 1.2], [s * 0.2, 1.38, 1.5]], 0.085, 0.006, '#6a1a0e', 16);
    thorns(body, horn, 0.085, 0.03, 5);
    ball(body, [s * 0.16, 0.66, 1.22], 0.13, '#45100c');
    // the two thin red whiskers out in front
    rod(body, [[s * 0.1, 0.62, 1.2], [s * 0.3, 0.5, 1.75], [s * 0.52, 0.16, 2.3], [s * 0.68, 0.05, 2.8]], 0.045, 0.012, '#8e1d0e', 24);
  }

  // antennae: a thick spiny stem, then a long whip
  for (const s of [-1, 1]) {
    const root = V(s * 0.3, 0.82, 1.15), f = new THREE.Group(); f.position.copy(root); body.add(f); feelers.push(f);
    const rel = pts => pts.map(([x, y, z]) => [x - root.x, y - root.y, z - root.z]);
    const bend = plated && s > 0 ? [s * 0.66, 0.6, 1.74] : [s * 0.68, 1.12, 1.72];
    const stem = rod(f, rel([[s * 0.3, 0.82, 1.15], [s * 0.48, (0.82 + bend[1]) / 2 + 0.05, 1.45], bend]), 0.15, 0.1, '#4e110c', 20);
    thorns(f, stem, 0.15, 0.1, 40);
    ball(f, rel([bend])[0], 0.11, '#8c2413');
    const tail = !plated ? [[s * 1.3, 1.5, 1.6], [s * 2.1, 1.5, 0.6], [s * 2.5, 1.0, -0.9]]
      : s < 0 ? [[-1.35, 1.25, 1.25], [-1.55, 0.95, -0.3], [-0.95, 0.45, -2.1]]
      : [[1.3, 0.22, 1.25], [1.28, 0.1, -0.3], [1.55, 0.08, -1.6]];
    const whip = rod(f, rel([bend, ...tail]), 0.085, 0.022, '#541410', 90);
    thorns(f, whip, 0.085, 0.022, 90);
  }

  // five jointed legs a side, striped, pivoting at the body so they can scuttle
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = 0.95 - i * 0.24, reach = 1 - Math.abs(i - 1.5) * 0.07;
    const leg = new THREE.Group(); leg.position.set(s * 0.4, 0.5, z); body.add(leg); legs.push(leg);
    const fwd = 0.34 - i * 0.14;
    // hip, knee, shin, ankle, toe: folded close like a lobster at rest, toes turned forward
    const pts = [[0, 0, 0], [s * 0.42 * reach, 0.26, fwd * 0.3], [s * 0.72 * reach, 0.16, fwd * 0.9],
      [s * 0.8 * reach, -0.24, fwd * 1.3 + 0.12], [s * 0.74 * reach, -0.45, fwd * 1.5 + 0.34]];
    const radii = [0.11, 0.1, 0.082, 0.05, 0.012];
    for (let j = 0; j < 4; j++) {
      const mid = pts[j].map((c, n) => (c + pts[j + 1][n]) / 2);
      rod(leg, [pts[j], mid, pts[j + 1]], radii[j], radii[j + 1] * 0.82, j % 2 ? '#a83412' : '#7c1d0d', 10);
      if (j) ball(leg, pts[j], radii[j] * 0.95, '#4c1007');
    }
  }
  // underside, so nothing looks hollow
  const belly = add(new THREE.SphereGeometry(0.5, 20, 14), gloss('#5e160e')); belly.position.set(0, 0.54, 0.45); belly.scale.set(0.9, 0.5, 1.4);

  return { body, feelers, legs };
}

// The dim New Year parlour: lacquer box, lanterns, shoji, onlookers, fighters.
import * as THREE from 'three';
import { makeLobster } from './lobster.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HALF } from './sim.js';

export const FONT = '"Shippori Mincho B1", "Hiragino Mincho ProN", "Noto Serif JP", serif';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

const wood = (base, repeat) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = `rgba(${rnd() < 0.5 ? '20,8,2' : '255,190,120'},${0.03 + rnd() * 0.1})`;
    g.lineWidth = 0.5 + rnd() * 3;
    const y = rnd() * h, a = rnd() * 14;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + a, w * 0.6, y - a, w, y); g.stroke();
  }
  g.fillStyle = 'rgba(10,3,0,.55)';
  for (let x = 0; x < w; x += 128) g.fillRect(x, 0, 2, h);
}, repeat);

// Gold maki-e waves and plum blossoms on black lacquer.
const makie = () => canvasTex(1024, 128, (g, w, h) => {
  g.fillStyle = '#0c0706'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c99b4a'; g.lineWidth = 3;
  for (let x = 0; x <= w; x += 64)
    for (let r = 14; r <= 42; r += 9) { g.beginPath(); g.arc(x, h + 8, r, Math.PI, 0); g.stroke(); }
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 115 + rnd() * 30, y = 28 + rnd() * 30, s = 7 + rnd() * 6;
    g.fillStyle = '#e0b866';
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * Math.PI * 2;
      g.beginPath(); g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.7, 0, 7); g.fill();
    }
    g.fillStyle = '#7c1f16'; g.beginPath(); g.arc(x, y, s * 0.45, 0, 7); g.fill();
  }
  g.fillStyle = '#c99b4a'; g.fillRect(0, 4, w, 4);
});

const lacquer = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.55, ...extra,
});
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, envMapIntensity: 0.25, ...extra });

function mesh(geo, material, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent?.add(m);
  return m;
}

function buildBox(scene) {
  const floorTex = canvasTex(1024, 1024, (g, w) => {
    g.fillStyle = '#7a140e'; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(232,184,96,.55)'; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, w / 2, 330, 0, 7); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(w / 2, w / 2, 310, 0, 7); g.stroke();
    g.fillStyle = 'rgba(232,184,96,.28)'; g.font = `800 400px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('寿', w / 2, w / 2 + 14);
  });
  mesh(new THREE.BoxGeometry(HALF * 2, 0.4, HALF * 2), lacquer('#ffffff', { map: floorTex, roughness: 0.4 }), 0, -0.2, 0, scene, false);

  const side = lacquer('#ffffff', { map: makie() });
  const black = lacquer('#0b0706'), gold = mat('#d6a94f', { metalness: 1, roughness: 0.3, envMapIntensity: 1 });
  const len = HALF * 2 + 0.7;
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2; scene.add(g);
    const h = i === 0 ? 0.42 : 0.7;  // lower front wall so the fight stays visible
    mesh(new THREE.BoxGeometry(len, h + 0.7, 0.35), [black, black, black, black, side, side], 0, (h - 0.7) / 2, HALF + 0.175, g);
    mesh(new THREE.BoxGeometry(len, 0.07, 0.42), gold, 0, h + 0.02, HALF + 0.175, g);
  }
}

function lantern(text) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 256, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#8d1409'); grd.addColorStop(0.5, '#ff5126'); grd.addColorStop(1, '#8d1409');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(60,0,0,.3)';
    for (let y = 8; y < h; y += 18) c.fillRect(0, y, w, 3);
    c.fillStyle = '#140402'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${text.length > 1 ? 82 : 130}px ${FONT}`;
    for (const x of [w * 0.25, w * 0.75])  // two sides of the paper
      [...text].forEach((ch, i) => c.fillText(ch, x, h / 2 + (i - (text.length - 1) / 2) * 88));
  });
  const body = mesh(new THREE.SphereGeometry(0.85, 32, 24), new THREE.MeshBasicMaterial({ map: tex, color: '#d8c8c0' }), 0, 0, 0, g, false);
  body.scale.set(1, 1.3, 1);
  body.rotation.y = -Math.PI;
  const cap = mat('#120a06');
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 24), cap, 0, s * 1.08, 0, g, false);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 6), cap, 0, 4, 0, g, false);
  return g;
}

function scroll(text) {
  const tex = canvasTex(160, 640, (g, w, h) => {
    g.fillStyle = '#d8c7a0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c0f08'; g.font = `800 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...text].forEach((ch, i) => g.fillText(ch, w / 2, h / 2 + (i - (text.length - 1) / 2) * 130));
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(1.25, 5), mat('#ffffff', { map: tex }));
}

// The family round the table: kimono, shoulders, elbows, hands on the edge, and real faces.
const UP = V(0, 1, 0);
function limb(parent, material, a, b, ra, rb) {
  const d = V().subVectors(b, a), m = mesh(new THREE.CylinderGeometry(rb, ra, d.length(), 14, 1, true), material, 0, 0, 0, parent, false);
  m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.normalize());
  mesh(new THREE.SphereGeometry(ra, 14, 10), material, a.x, a.y, a.z, parent, false);
  mesh(new THREE.SphereGeometry(rb, 14, 10), material, b.x, b.y, b.z, parent, false);
}
const ball = (parent, material, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 24, 18), material, x, y, z, parent, false);
  m.scale.set(sx, sy, sz); return m;
};
const tube = (parent, material, pts, r) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 20, r, 8), material, 0, 0, 0, parent, false);
// one draw call per material, however many pieces a person is built from
function weld(group) {
  const by = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh || m.userData.moves) continue;
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    if (!by.has(m.material)) by.set(m.material, []);
    by.get(m.material).push(g); group.remove(m);
  }
  for (const [material, list] of by) mesh(mergeGeometries(list), material, 0, 0, 0, group, false);
}

function family({ kimono, obi, hair, at: [x, z], size, man, glasses, bun, tails, balding }) {
  const g = onlooker({ kimono, obi, hair, x, z, size, man, bun, tails, balding });
  const head = g.userData.head;
  if (glasses) {
    const rim = mat('#b08a4a', { roughness: 0.3, metalness: 0.6 });
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 28), rim, s * 0.2, 0.04, 0.585, head, false);
    tube(head, rim, [[-0.05, 0.07, 0.59], [0, 0.1, 0.61], [0.05, 0.07, 0.59]], 0.014);
    for (const s of [-1, 1]) tube(head, rim, [[s * 0.36, 0.05, 0.57], [s * 0.52, 0.06, 0.3], [s * 0.53, 0.02, -0.02]], 0.014);
  }
  weld(head);
  return g;
}

// Silent relatives around the table, watching a little too closely.
function onlooker({ kimono, obi, hair, x, z, size, man, bun, tails, balding }) {
  const g = new THREE.Group(); g.position.set(x, -1.75, z); g.scale.setScalar(size);
  g.rotation.y = Math.atan2(-x, -z);  // facing the box
  const cloth = mat(kimono, { roughness: 0.9 }), sash = mat(obi, { roughness: 0.6 }), white = mat('#ece4d4', { roughness: 0.85 });
  const skin = mat('#eab896', { roughness: 0.6, emissive: '#4a2618' }), locks = mat(hair, { roughness: 0.8 }), lip = mat(man ? '#9a5a4c' : '#a8342e', { roughness: 0.4 });
  const eye = mat('#ffffff', { roughness: 0.25, emissive: '#b8b2aa' }), dark = mat('#140a06', { roughness: 0.2 });
  const wide = man ? 1.1 : 0.94;

  const torso = new THREE.Group(); g.add(torso);
  const profile = [[0.001, 0.1], [0.92, 0.1], [0.86, 0.9], [0.68, 1.95], [0.74, 2.45], [0.9, 2.95], [0.9, 3.2], [0.66, 3.4], [0.3, 3.5], [0.001, 3.52]];
  mesh(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 28), cloth, 0, 0, 0, torso, false).scale.set(wide, 1, 0.62);
  mesh(new THREE.CylinderGeometry(0.74, 0.74, man ? 0.3 : 0.55, 28), sash, 0, man ? 1.8 : 2.1, 0, torso, false).scale.set(wide, 1, 0.66);
  // crossed collar, white under-collar showing
  for (const s of [1, -1]) {
    const lift = s > 0 ? 0 : 0.025;  // left front lies over the right
    tube(torso, white, [[s * 0.25, 3.56, 0.22], [s * 0.19, 3.2, 0.57 + lift], [0, 2.85, 0.6 + lift], [-s * 0.3, 2.4, 0.52 + lift]], 0.055);
    tube(torso, sash, [[s * 0.37, 3.5, 0.24], [s * 0.3, 3.15, 0.57 + lift], [s * 0.08, 2.8, 0.62 + lift], [-s * 0.2, 2.4, 0.55 + lift]], 0.045);
  }
  // arms reach forward and rest their hands on the table edge
  const past = Math.max((Math.abs(x) - 7.25) * Math.hypot(x, z) / (Math.abs(x) || 1), (Math.abs(z) - 7.25) * Math.hypot(x, z) / (Math.abs(z) || 1));
  const reach = Math.min(1.7, Math.max(0.95, past / size + 0.35)), top = 1.05 / size + 0.16;  // table top is at -0.7
  const right = new THREE.Group(); g.add(right);
  for (const s of [-1, 1]) {
    const part = s < 0 ? right : torso;
    const shoulder = V(s * 0.78 * wide, 3.08, 0), elbow = V(s * 1.12 * wide, 2.0, 0.3), cuff = V(s * 0.72, top + 0.14, reach * 0.66), wrist = V(s * 0.48, top + 0.04, reach - 0.2);
    limb(part, cloth, shoulder, elbow, 0.27, 0.25);
    limb(part, cloth, elbow, cuff, 0.25, 0.22);
    limb(part, skin, cuff, wrist, 0.13, 0.1);
    ball(part, skin, 0.15, s * 0.46, top, reach - 0.06, 1, 0.5, 1.15);
    for (let i = 0; i < 4; i++) {
      const fx = s * (0.36 + i * 0.07);
      limb(part, skin, V(fx, top, reach), V(fx - s * 0.03, top - 0.03, reach + 0.21 - Math.abs(i - 1.5) * 0.03), 0.038, 0.031);
    }
    limb(part, skin, V(s * 0.36, top, reach - 0.1), V(s * 0.24, top - 0.03, reach + 0.04), 0.045, 0.035);
  }
  limb(torso, skin, V(0, 3.35, 0.02), V(0, 3.85, 0.08), 0.22, 0.2);
  weld(torso); weld(right);

  const head = new THREE.Group(); head.position.set(0, 4.22, 0.12); g.add(head);
  ball(head, skin, 0.6, 0, 0.04, 0, 0.91, 1.05, 0.95);
  ball(head, skin, 0.42, 0, -0.23, 0.1, man ? 1.05 : 0.94, 0.88, 1);  // jaw and chin
  for (const s of [-1, 1]) ball(head, skin, 0.13, s * 0.55, -0.02, -0.03, 0.45, 1.1, 0.8);  // ears
  limb(head, skin, V(0, 0.08, 0.55), V(0, -0.13, 0.65), 0.035, 0.065);
  for (const s of [-1, 1]) ball(head, skin, 0.045, s * 0.055, -0.14, 0.6);
  const pupils = [];
  for (const s of [-1, 1]) {
    ball(head, eye, 0.12, s * 0.2, 0.05, 0.5, 1.15, 0.8, 0.7);  // blank white eyes
    tube(head, dark, [[s * 0.07, 0.09, 0.565], [s * 0.2, 0.16, 0.595], [s * 0.34, 0.09, 0.525]], 0.014);  // upper lid
    tube(head, locks, [[s * 0.07, 0.19, 0.57], [s * 0.2, 0.235, 0.57], [s * 0.34, 0.19, 0.5]], man ? 0.028 : 0.017);
  }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.3, 0.5); head.add(mouth);
  tube(mouth, lip, [[-0.14, 0, 0], [-0.05, 0.025, 0.045], [0, 0.012, 0.05], [0.05, 0.025, 0.045], [0.14, 0, 0]], 0.022);
  tube(mouth, lip, [[-0.13, -0.005, 0.005], [0, -0.055, 0.045], [0.13, -0.005, 0.005]], 0.028);

  // hair: a cap over the crown and down the back, then each person's own shape
  const cap = (r, from, tilt, y = 0.08) => {
    const m = mesh(new THREE.SphereGeometry(r, 32, 20, 0, Math.PI * 2, 0, Math.PI * from), locks, 0, y, -0.03, head, false);
    m.scale.set(0.95, 1.06, 1); m.rotation.x = tilt; return m;
  };
  if (balding) { cap(0.6, 0.62, -1.35, 0.02); ball(head, locks, 0.2, 0, -0.45, 0.4, 1.1, 0.5, 0.7); }
  else cap(0.635, man ? 0.46 : 0.52, man ? -0.42 : -0.62);
  if (man && !balding) tube(head, locks, [[-0.42, 0.4, 0.34], [-0.15, 0.53, 0.47], [0.2, 0.5, 0.48], [0.44, 0.34, 0.33]], 0.085);
  if (!man) {
    for (const s of [-1, 1]) tube(head, locks, [[0.02, 0.62, 0.3], [s * 0.32, 0.46, 0.45], [s * 0.53, 0.14, 0.27], [s * 0.53, -0.22, 0.02]], 0.085);
  }
  if (bun) { ball(head, locks, 0.3, 0, 0.42, -0.52); tube(head, mat('#d6a94f', { metalness: 0.9, roughness: 0.3 }), [[-0.45, 0.5, -0.52], [0.45, 0.62, -0.52]], 0.025); }
  if (tails) for (const s of [-1, 1]) {
    ball(head, locks, 0.23, s * 0.66, 0.12, -0.14, 0.9, 1.25, 0.9);
    ball(head, sash, 0.09, s * 0.57, 0.3, -0.08);
  }
  g.userData = { head, pupils, mouth, phase: rnd() * 9, right, cloth, skin, wide };
  return g;
}

// a lacquer bowl filled to near the brim, shared by the soups
function bowl(g, outside, inside) {
  const skin = lacquer(outside, { roughness: 0.2, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.68, 0.4, 0.5, 40, 1, true), skin, 0, 0.35, 0, g);
  mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 32), skin, 0, 0.1, 0, g);
  mesh(new THREE.TorusGeometry(0.68, 0.035, 10, 48), lacquer('#e2b866', { metalness: 0.8 }), 0, 0.6, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 40), food(inside, ['rgba(255,255,255,.4)', 'rgba(255,215,120,.3)'], { roughness: 0.05, envMapIntensity: 0.9 }, { n: 45, lo: 2, hi: 9 }), 0, 0.53, 0, g);
}

// a golden look: the same dish, every surface gilded (patterns stay)
function gild(object) {
  object.traverse(o => {
    if (!o.isMesh) return;
    const gilt = material => {
      const m = material.clone();
      m.color.set('#ffcc33'); m.emissive?.set('#5c3a00'); m.metalness = 0.6; m.roughness = 0.2; m.envMapIntensity = 1.5;
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(gilt) : gilt(o.material);
  });
  return object;
}
// a dish is built from up to ~100 small pieces: join those sharing a material, one draw call each
function bake(dish) {
  dish.updateMatrixWorld(true);
  const by = new Map(), out = new THREE.Group();
  dish.traverse(m => {
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) {  // several materials on one piece: leave it whole
      const kept = m.clone(false); m.matrixWorld.decompose(kept.position, kept.quaternion, kept.scale); out.add(kept); return;
    }
    const key = m.material.uuid + m.castShadow;
    if (!by.has(key)) by.set(key, { material: m.material, shadow: m.castShadow, list: [] });
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    by.get(key).list.push(g.applyMatrix4(m.matrixWorld));
  });
  for (const { material, shadow, list } of by.values()) mesh(mergeGeometries(list), material, 0, 0, 0, out, shadow);
  return out;
}
const build = (kind, gold) => { const dish = bake(models[kind]()); return gold ? gild(dish) : dish; };

// small pictures for the picture book, drawn once on their own canvas
let studio;
const pictures = {};
export function portrait(kind, gold) {
  const key = kind + (gold ? '*' : '');
  if (pictures[key]) return pictures[key];
  if (!studio) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setSize(192, 192); r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene();
    sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    sc.add(new THREE.HemisphereLight('#ffe8c8', '#3a1c10', 1.2));
    const sun = new THREE.DirectionalLight('#ffd9a0', 1.6); sun.position.set(2, 4, 3); sc.add(sun);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    studio = { r, sc, cam };
  }
  const { r, sc, cam } = studio, food = build(kind, gold);
  sc.add(food);
  const box = new THREE.Box3().setFromObject(food), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
  cam.position.set(mid.x + size * 0.5, mid.y + size * 0.85, mid.z + size * 1.45); cam.lookAt(mid);
  r.render(sc, cam);
  sc.remove(food);
  return (pictures[key] = r.domElement.toDataURL());
}

// food surfaces: flecks of colour, and a matching roughness you can see in the highlights
const blots = (c, w, colors, n, lo, hi) => {
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[rnd() * colors.length | 0];
    c.beginPath(); c.arc(rnd() * w, rnd() * w, lo + rnd() * (hi - lo), 0, 7); c.fill();
  }
};
const bumps = (n, lo, hi, repeat) => {
  const t = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, w);
    blots(c, w, ['rgba(255,255,255,.55)', 'rgba(0,0,0,.45)'], n, lo, hi);
  }, repeat);
  t.colorSpace = THREE.NoColorSpace;
  return t;
};
const food = (base, colors, extra = {}, { n = 700, lo = 0.6, hi = 3, paint, repeat } = {}) => lacquer('#ffffff', {
  map: canvasTex(256, 256, (c, w) => { c.fillStyle = base; c.fillRect(0, 0, w, w); blots(c, w, colors, n, lo, hi); paint?.(c, w); }, repeat),
  clearcoatRoughness: 0.08, ...extra,
});
// grill marks: soft dark-brown patches
const toast = (c, w, n, color = '150,80,20') => {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * w, r = 10 + rnd() * 26, q = c.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${color},.65)`); q.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
};

const models = {
  ebi() {
    const g = new THREE.Group();
    const skin = canvasTex(512, 64, (c, w, h) => {
      c.fillStyle = '#ff6a26'; c.fillRect(0, 0, w, h);
      for (let x = 20; x < w; x += 56) { c.fillStyle = '#ffd9b0'; c.fillRect(x, 0, 11, h); c.fillStyle = '#c92f10'; c.fillRect(x + 11, 0, 9, h); }
    });
    const curve = new THREE.CatmullRomCurve3([V(0.12, 0.3, 0.42), V(0.42, 0.45, 0.1), V(0.3, 0.55, -0.32), V(-0.14, 0.55, -0.45), V(-0.48, 0.42, -0.1), V(-0.45, 0.28, 0.3)]);
    const geo = new THREE.TubeGeometry(curve, 60, 0.26, 18);
    const p = geo.attributes.position, c = V();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, k = 1.08 - t * 0.62 + Math.sin(t * 34) * 0.035;
      curve.getPointAt(t, c);
      for (let j = 0; j <= 18; j++) {
        const n = i * 19 + j;
        p.setXYZ(n, c.x + (p.getX(n) - c.x) * k, c.y + (p.getY(n) - c.y) * k, c.z + (p.getZ(n) - c.z) * k);
      }
    }
    geo.computeVertexNormals();
    const m = lacquer('#ffffff', { map: skin, roughness: 0.4, clearcoat: 0.6 });
    mesh(geo, m, 0, 0, 0, g);
    mesh(new THREE.SphereGeometry(0.29, 24, 18), m, 0.12, 0.32, 0.42, g);
    for (const a of [-0.55, 0, 0.55]) {
      const fin = mesh(new THREE.ConeGeometry(0.15, 0.5, 4), lacquer('#d83812'), -0.42 + a * 0.2, 0.25, 0.52, g);
      fin.rotation.set(Math.PI / 2 - 0.1, 0, -a); fin.scale.z = 0.25;
    }
    for (const s of [-1, 1]) {
      const feel = new THREE.CatmullRomCurve3([V(0.12 + s * 0.1, 0.5, 0.55), V(0.12 + s * 0.4, 1.05, 0.45), V(0.12 + s * 0.7, 0.95, -0.1)]);
      mesh(new THREE.TubeGeometry(feel, 16, 0.014, 5), mat('#b9300f'), 0, 0, 0, g);
    }
    return g;
  },
  kuromame() {
    const g = new THREE.Group();
    const bean = lacquer('#1a0a10', { roughness: 0.16, envMapIntensity: 1.4 });
    for (const [x, y, z, s] of [[0, 0.46, 0.05, 1.15], [-0.34, 0.3, -0.22, 0.8], [0.35, 0.28, -0.2, 0.75]])
      mesh(new THREE.SphereGeometry(0.38, 32, 24), bean, x, y, z, g).scale.set(s, s * 0.95, s);
    const leafGold = mat('#ffd36a', { metalness: 1, roughness: 0.25, emissive: '#5a3a00' });
    for (let i = 0; i < 14; i++) { const a = rnd() * 7, u = rnd() * 0.9; mesh(new THREE.OctahedronGeometry(0.035), leafGold, Math.cos(a) * u * 0.3, 0.86 - u * u * 0.16, 0.05 + Math.sin(a) * u * 0.3, g, false).scale.y = 0.25; }
    mesh(new THREE.OctahedronGeometry(0.1), mat('#ffd36a', { metalness: 1, roughness: 0.2, emissive: '#5a3a00' }), 0, 0.9, 0, g);
    return g;
  },
  kamaboko() {
    const g = new THREE.Group();
    const grain = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#fff6e8'; c.fillRect(0, 0, w, w);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = rnd() < 0.5 ? `rgba(200,165,125,${0.1 + rnd() * 0.2})` : `rgba(255,255,255,${0.5 + rnd() * 0.5})`;
        c.beginPath(); c.arc(rnd() * w, rnd() * w, 0.5 + rnd() * 2, 0, 7); c.fill();
      }
    });
    const R = 0.54, soft = { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 };
    grain.repeat.set(1 / (2 * R), 1 / R); grain.offset.set(0.5, 0);  // cap UVs are the shape's own x/y
    const half = (r, depth, round, material) => {
      const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI, false); s.lineTo(r, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 6, curveSegments: 48 });
      geo.translate(0, 0, -depth / 2);
      return mesh(geo, material, 0, 0.1, 0, g);
    };
    half(0.66, 0.7, 0.07, lacquer('#e0255a', soft));
    half(R, 0.86, 0.03, [lacquer('#ffffff', { map: grain, ...soft }), lacquer('#ff9db4', soft)]);
    g.scale.setScalar(1.05);
    return g;
  },
  datemaki() {
    const g = new THREE.Group();
    const swirl = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#f7c445'; c.fillRect(0, 0, w, w);
      c.strokeStyle = '#a85a10'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath();
      for (let a = 0; a < Math.PI * 6.4; a += 0.08) {
        const r = 6 + a * 5.4;
        c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
      }
      c.stroke();
      blots(c, w, ['rgba(255,240,170,.6)', 'rgba(190,110,20,.35)'], 700, 0.8, 3);
    });
    const geo = new THREE.CylinderGeometry(0.66, 0.66, 0.62, 96, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      if (r < 0.1) continue;
      const k = 1 + Math.sin(Math.atan2(z, x) * 20) * 0.045;  // the rolling-mat ridges
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    const rim = food('#b4600f', ['rgba(90,40,0,.5)', 'rgba(235,160,50,.5)'], { roughness: 0.3 }, { n: 500, lo: 2, hi: 9 }),
      cut = lacquer('#ffffff', { map: swirl, bumpMap: bumps(600, 1, 3), bumpScale: 2, roughness: 0.42, clearcoat: 0.6 });
    mesh(geo, [rim, cut, cut], 0, 0.42, 0, g);
    return g;
  },
  gomame() {
    const g = new THREE.Group();
    const skin = food('#6b3310', ['rgba(30,10,0,.5)', 'rgba(215,135,45,.55)'], { roughness: 0.12, envMapIntensity: 1.3 }, { n: 500 }), eye = mat('#f1d9a0');
    for (let i = 0; i < 6; i++) {
      const fish = new THREE.Group(), a = i / 6 * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([V(-0.5, 0, 0.1), V(-0.15, 0.05, -0.05), V(0.2, 0.02, 0.05), V(0.45, 0, -0.08)]);
      mesh(new THREE.TubeGeometry(curve, 20, 0.11, 10), skin, 0, 0, 0, fish);
      mesh(new THREE.SphereGeometry(0.135, 14, 10), skin, -0.5, 0, 0.1, fish);
      mesh(new THREE.ConeGeometry(0.14, 0.26, 4), skin, 0.55, 0, -0.1, fish).rotation.z = Math.PI / 2;
      fish.position.set(Math.cos(a) * 0.16, 0.2 + i * 0.09, Math.sin(a) * 0.16); fish.rotation.y = a * 1.7;
      g.add(fish);
    }
    for (let i = 0; i < 24; i++)
      mesh(new THREE.SphereGeometry(0.028, 6, 5), eye, (rnd() - 0.5) * 0.7, 0.5 + rnd() * 0.32, (rnd() - 0.5) * 0.7, g, false);
    return g;
  },
  kinton() {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.68, 48, 32), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + Math.sin(x * 11) * Math.sin(y * 9 + 1) * Math.sin(z * 10 + 2) * 0.14;
      p.setXYZ(i, x * k, Math.max(-0.2, y * k * 0.72), z * k);
    }
    geo.computeVertexNormals();
    mesh(geo, food('#f2a900', ['rgba(255,225,90,.6)', 'rgba(200,120,0,.35)'], { roughness: 0.18, bumpMap: bumps(900, 1, 4), bumpScale: 2 }, { lo: 2, hi: 8 }), 0, 0.22, 0, g);
    const whole = food('#ffc21f', ['rgba(255,235,140,.6)', 'rgba(170,95,0,.4)'], { roughness: 0.14 }, { n: 300, lo: 2, hi: 7 });
    for (const [x, z, a] of [[-0.42, 0.22, 0.6], [0.4, 0.3, -0.5]]) { const c = mesh(new THREE.SphereGeometry(0.21, 24, 18), whole, x, 0.5, z, g); c.scale.set(1.15, 0.8, 0.95); c.rotation.y = a; }
    const chestnut = lacquer('#ffd04a', { roughness: 0.2, emissive: '#3a2400' });
    mesh(new THREE.SphereGeometry(0.3, 24, 18), chestnut, 0.05, 0.72, 0, g).scale.set(1.1, 0.85, 1);
    mesh(new THREE.ConeGeometry(0.14, 0.2, 20), chestnut, 0.05, 0.98, 0, g);
    return g;
  },
  kazunoko() {
    const g = new THREE.Group();
    const grain = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#f0b92c'; c.fillRect(0, 0, w, w);
      for (let i = 0; i < 1100; i++) {
        c.fillStyle = `rgba(${rnd() < 0.5 ? '255,238,150' : '176,112,8'},.75)`;
        c.beginPath(); c.arc(rnd() * w, rnd() * w, 2 + rnd() * 3, 0, 7); c.fill();
      }
    });
    const m = lacquer('#ffffff', { map: grain, roughness: 0.16, bumpMap: bumps(2600, 2, 4), bumpScale: 4 });
    for (const [x, y, a] of [[-0.18, 0.3, 0.45], [0.2, 0.42, -0.35]]) {
      const b = mesh(new THREE.SphereGeometry(0.4, 32, 20), m, x, y, 0, g);
      b.scale.set(0.72, 0.6, 1.75); b.rotation.y = a;
    }
    mesh(new THREE.BoxGeometry(0.5, 0.03, 0.32), mat('#d9b98a'), 0, 0.68, 0.05, g).rotation.y = 0.6;
    return g;
  },
  konbu() {
    const g = new THREE.Group();
    const weed = food('#0f3a26', ['rgba(0,15,5,.6)', 'rgba(60,110,60,.45)'], { roughness: 0.16, bumpMap: bumps(400, 3, 10), bumpScale: 3 }, { lo: 2, hi: 9 }), tie = mat('#e3c488', { roughness: 0.6 });
    const roll = new THREE.Group(); roll.position.y = 0.45; roll.rotation.z = Math.PI / 2; g.add(roll);
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 40), weed, 0, 0, 0, roll);
    const face = food('#123f28', [], { roughness: 0.25 }, { n: 0, paint: (c, w) => {
      c.strokeStyle = '#4f9a62'; c.lineWidth = 7; c.beginPath();
      for (let a = 0; a < Math.PI * 8; a += 0.1) c.lineTo(w / 2 + Math.cos(a) * (34 + a * 3.6), w / 2 + Math.sin(a) * (34 + a * 3.6));
      c.stroke();
      c.fillStyle = '#c9793f'; c.beginPath(); c.arc(w / 2, w / 2, 34, 0, 7); c.fill();
      blots(c, 100, ['rgba(255,190,130,.6)', 'rgba(110,50,20,.5)'], 0, 1, 2);
    } });
    for (const s of [-1, 1]) mesh(new THREE.CircleGeometry(0.39, 40), face, 0, s * 0.556, 0, roll, false).rotation.x = -s * Math.PI / 2;
    mesh(new THREE.TorusGeometry(0.42, 0.07, 10, 40), tie, 0, 0, 0, roll).rotation.x = Math.PI / 2;
    mesh(new THREE.TorusKnotGeometry(0.09, 0.035, 48, 8), tie, 0, 0.9, 0, g);
    return g;
  },
  tai() {
    const g = new THREE.Group();
    const skin = food('#e0443a', ['rgba(255,255,255,.7)'], { roughness: 0.22 }, { n: 90, lo: 0.5, hi: 1.4, paint: (c, w) => {
      c.strokeStyle = 'rgba(140,20,15,.45)'; c.lineWidth = 2;
      for (let y = 0; y < w; y += 13) for (let x = (y / 13 % 2) * 9; x < w; x += 18) { c.beginPath(); c.arc(x, y, 10, 0.2, Math.PI - 0.2); c.stroke(); }
      toast(c, w, 9, '120,20,0');
    } }), pale = lacquer('#ffd9c4', { roughness: 0.35 });
    const fish = new THREE.Group(); fish.position.y = 0.55; fish.rotation.z = 0.12; g.add(fish);
    mesh(new THREE.SphereGeometry(0.55, 32, 20), skin, 0, 0, 0, fish).scale.set(1.2, 0.78, 0.45);
    mesh(new THREE.SphereGeometry(0.5, 32, 20), pale, -0.03, -0.14, 0, fish).scale.set(1.18, 0.55, 0.47);
    const tail = mesh(new THREE.ConeGeometry(0.36, 0.5, 4), skin, 0.82, 0.05, 0, fish);
    tail.rotation.z = Math.PI / 2; tail.scale.z = 0.25;
    mesh(new THREE.ConeGeometry(0.34, 0.35, 4), skin, 0.05, 0.48, 0, fish).scale.z = 0.2;
    for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 20, Math.PI), pale, -0.1 + i * 0.2, 0.05, 0.25, fish, false).rotation.z = -Math.PI / 2;
    return g;
  },
  renkon() {
    const g = new THREE.Group();
    const shape = new THREE.Shape(); shape.absarc(0, 0, 0.66, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, h = new THREE.Path();
      h.absarc(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.13, 0, Math.PI * 2, true); shape.holes.push(h);
    }
    const c = new THREE.Path(); c.absarc(0, 0, 0.09, 0, Math.PI * 2, true); shape.holes.push(c);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelSize: 0.035, bevelThickness: 0.035, curveSegments: 24 });
    const m = food('#ecd6aa', ['rgba(150,100,50,.35)', 'rgba(255,248,225,.7)'], { roughness: 0.22 }, { n: 260, lo: 0.01, hi: 0.035, repeat: [1, 1], paint: null });
    m.map.repeat.set(0.72, 0.72); m.map.offset.set(0.5, 0.5); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
    mesh(geo, m, 0, 0.55, 0, g).rotation.x = Math.PI / 2;
    mesh(geo, m, 0.08, 0.86, 0.05, g).rotation.set(Math.PI / 2 + 0.18, 0.1, 0.6);
    return g;
  },
  yatsu() {
    const g = new THREE.Group();
    const skin = food('#c99a68', ['rgba(120,70,30,.4)', 'rgba(250,220,170,.55)'], { roughness: 0.3, bumpMap: bumps(500, 2, 6), bumpScale: 1.5 }, { paint: (c, w) => { c.fillStyle = 'rgba(130,75,30,.22)'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 9, w); } }), band = mat('#8a5a34');
    const bulb = (x, y, z, r) => {
      mesh(new THREE.SphereGeometry(r, 24, 18), skin, x, y, z, g).scale.y = 0.88;
      for (const h of [-0.3, 0.25]) mesh(new THREE.TorusGeometry(r * Math.sqrt(1 - h * h), 0.012, 6, 32), band, x, y + h * r * 0.88, z, g, false).rotation.x = Math.PI / 2;
    };
    bulb(0, 0.42, 0, 0.5);
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4; bulb(Math.cos(a) * 0.36, 0.36, Math.sin(a) * 0.36, 0.28); }
    bulb(0, 0.85, 0, 0.24);
    return g;
  },
  namasu() {
    const g = new THREE.Group();
    const white = lacquer('#f4efe4', { roughness: 0.3 }), red = lacquer('#f0621e', { roughness: 0.3 });
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2, y = 0.1 + i / 34 * 0.65, r = (1 - y) * 0.45;
      const s = mesh(new THREE.BoxGeometry(0.75 - y * 0.35, 0.06, 0.07), i % 4 === 0 ? red : white, Math.cos(a) * r * 0.5, y, Math.sin(a) * r * 0.5, g);
      s.rotation.set((rnd() - 0.5) * 0.5, rnd() * Math.PI, (rnd() - 0.5) * 0.5);
    }
    const yuzu = lacquer('#ffd83a', { roughness: 0.4 });
    for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.19, 0.03, 0.035), yuzu, (rnd() - 0.5) * 0.3, 0.74 + rnd() * 0.08, (rnd() - 0.5) * 0.3, g).rotation.set(rnd() - 0.5, rnd() * 3, rnd() - 0.5);
    mesh(new THREE.SphereGeometry(0.1, 12, 10), lacquer('#ffd23a'), 0, 0.85, 0, g);
    for (const c of g.children) { c.position.multiplyScalar(1.3); c.scale.multiplyScalar(1.3); }
    return g;
  },
  kagami() {
    const g = new THREE.Group(), rice = food('#fbf6ea', ['rgba(255,255,255,.9)', 'rgba(210,195,165,.35)'], { roughness: 0.42, clearcoat: 0.5 }, { n: 900, lo: 0.4, hi: 2 });
    mesh(new THREE.BoxGeometry(1.05, 0.1, 1.05), lacquer('#b98a52'), 0, 0.05, 0, g);
    mesh(new THREE.SphereGeometry(0.62, 32, 20), rice, 0, 0.3, 0, g).scale.y = 0.45;
    mesh(new THREE.SphereGeometry(0.45, 32, 20), rice, 0, 0.66, 0, g).scale.y = 0.48;
    mesh(new THREE.SphereGeometry(0.22, 24, 16), lacquer('#ff8a12', { roughness: 0.3, bumpMap: bumps(1400, 1, 2.5), bumpScale: 2 }), 0, 1.02, 0, g).scale.y = 0.85;
    const leaf = mesh(new THREE.SphereGeometry(0.13, 16, 10), lacquer('#2f6b25'), 0.13, 1.2, 0, g); leaf.scale.set(1.4, 0.25, 0.7); leaf.rotation.z = 0.35;
    for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.13, 0.42, 3), lacquer('#d6200f'), s * 0.42, 0.45, 0.42, g).rotation.z = s * 2.3;
    return g;
  },
  shiruko() {
    const g = new THREE.Group(), red = lacquer('#8e140c', { roughness: 0.2 }), gold = lacquer('#e2b866', { metalness: 0.8 });
    mesh(new THREE.CylinderGeometry(0.68, 0.4, 0.5, 40, 1, true), red, 0, 0.35, 0, g).material.side = THREE.DoubleSide;
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 32), red, 0, 0.1, 0, g);
    mesh(new THREE.TorusGeometry(0.68, 0.035, 10, 48), gold, 0, 0.6, 0, g).rotation.x = Math.PI / 2;
    const beans = lacquer('#4a1612', { roughness: 0.3 });
    mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.04, 40), beans, 0, 0.53, 0, g);
    for (let i = 0; i < 40; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 0.55; mesh(new THREE.SphereGeometry(0.05, 8, 6), beans, Math.cos(a) * d, 0.56, Math.sin(a) * d, g, false); }
    const rice = food('#fbf6ea', ['rgba(255,255,255,.8)'], { roughness: 0.35 }, { n: 200, paint: (c, w) => toast(c, w, 14) });
    for (const [x, z] of [[-0.2, 0.08], [0.22, -0.1]]) mesh(new THREE.SphereGeometry(0.23, 24, 16), rice, x, 0.64, z, g).scale.y = 0.7;
    return g;
  },
  sakura() {  // 花びら餅: a folded white mochi with pink showing through and a stick of burdock
    const g = new THREE.Group(), white = food('#fff0f2', ['rgba(255,255,255,.95)', 'rgba(255,170,190,.25)'], { roughness: 0.4, clearcoat: 0.5 }, { n: 800, lo: 0.4, hi: 2.4 });
    mesh(new THREE.SphereGeometry(0.6, 32, 22), white, 0, 0.3, 0, g).scale.set(1.1, 0.42, 1);
    mesh(new THREE.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lacquer('#ffc9da', { roughness: 0.55 }), 0, 0.36, -0.1, g).scale.set(1.05, 0.6, 0.75);
    mesh(new THREE.SphereGeometry(0.24, 20, 12), lacquer('#ff5f8f'), 0, 0.5, 0.05, g).scale.set(1.3, 0.35, 0.8);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 10), lacquer('#9a6a35'), 0, 0.42, 0.12, g).rotation.z = Math.PI / 2;
    return g;
  },
  oden() {
    const g = new THREE.Group(), stick = lacquer('#d9b98a');
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8), stick, 0, 0.75, 0, g);
    mesh(new THREE.SphereGeometry(0.26, 24, 16), food('#f3e4bb', ['rgba(190,130,50,.3)', 'rgba(255,250,230,.6)'], { roughness: 0.12 }, { n: 200, lo: 3, hi: 12 }), 0, 1.22, 0, g);
    mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.34, 24), food('#e2b465', ['rgba(255,235,180,.5)', 'rgba(150,85,20,.35)'], { roughness: 0.12 }, { n: 400, lo: 1, hi: 5, paint: (c, w) => {
      c.strokeStyle = 'rgba(130,75,15,.55)'; c.lineWidth = 6;
      for (const [a, b, d, e] of [[0.2, 0.2, 0.8, 0.8], [0.8, 0.2, 0.2, 0.8]]) { c.beginPath(); c.moveTo(a * w, b * w); c.lineTo(d * w, e * w); c.stroke(); }
    } }), 0, 0.75, 0, g);
    mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.22, 3), food('#8d8a80', ['rgba(30,28,25,.8)', 'rgba(215,210,195,.4)'], { roughness: 0.2 }, { n: 800, lo: 0.8, hi: 2.6 }), 0, 0.3, 0, g).rotation.y = Math.PI;
    return g;
  },
  tsukimi() {  // 金柑
    const g = new THREE.Group(), skin = food('#ffa012', ['rgba(255,205,60,.55)', 'rgba(220,100,0,.4)'], { roughness: 0.16, bumpMap: bumps(1500, 1, 2.6), bumpScale: 2 }, { n: 900 }), leaf = lacquer('#2f6b25');
    for (const [x, y, z] of [[-0.3, 0.35, 0.15], [0.32, 0.35, 0.12], [0, 0.68, -0.14]]) {
      mesh(new THREE.SphereGeometry(0.34, 24, 18), skin, x, y, z, g).scale.y = 1.12;
      mesh(new THREE.SphereGeometry(0.05, 8, 6), leaf, x, y + 0.39, z, g);
    }
    const l = mesh(new THREE.SphereGeometry(0.22, 16, 10), leaf, 0.22, 1.08, -0.14, g); l.scale.set(1.4, 0.2, 0.7); l.rotation.z = 0.4;
    return g;
  },
  ozoni() {
    const g = new THREE.Group(); bowl(g, '#1a0c0a', '#e9cf86');
    mesh(new THREE.BoxGeometry(0.46, 0.2, 0.38), food('#fbf6ea', ['rgba(255,255,255,.8)'], { roughness: 0.3 }, { n: 200, paint: (c, w) => toast(c, w, 9) }), -0.15, 0.62, 0.05, g).rotation.y = 0.5;
    mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 5), lacquer('#e8501c'), 0.28, 0.6, -0.1, g);
    mesh(new THREE.SphereGeometry(0.2, 12, 8), lacquer('#2f7a2a'), 0.1, 0.6, 0.3, g).scale.set(1.3, 0.3, 0.6);
    return g;
  },
  soba() {
    const g = new THREE.Group(); bowl(g, '#22304f', '#5a3514');
    const noodle = lacquer('#c7a578', { roughness: 0.4 });
    for (let i = 0; i < 9; i++) {
      const t = mesh(new THREE.TorusGeometry(0.14 + rnd() * 0.3, 0.03, 6, 32, 3 + rnd() * 3), noodle, (rnd() - 0.5) * 0.2, 0.57 + i * 0.008, (rnd() - 0.5) * 0.2, g);
      t.rotation.set(Math.PI / 2, 0, rnd() * 7);
    }
    const tail = lacquer('#e2461c');
    const shrimp = mesh(new THREE.CapsuleGeometry(0.11, 0.6, 6, 12), food('#e0a03c', ['rgba(255,220,130,.8)', 'rgba(165,90,10,.6)'], { roughness: 0.25, bumpMap: bumps(900, 2, 5), bumpScale: 4 }, { n: 600, lo: 2, hi: 5 }), 0.05, 0.72, 0.05, g); shrimp.rotation.set(0, 0.6, Math.PI / 2);
    mesh(new THREE.ConeGeometry(0.13, 0.2, 4), tail, -0.34, 0.74, 0.32, g).rotation.z = Math.PI / 2;
    return g;
  },
  nanakusa() {
    const g = new THREE.Group(); bowl(g, '#e9e2d0', '#f7f4e6');
    const herb = [lacquer('#3f8f2c'), lacquer('#7fc24a')];
    for (let i = 0; i < 28; i++) {
      const a = rnd() * 7, d = Math.sqrt(rnd()) * 0.52, l = mesh(new THREE.SphereGeometry(0.08, 8, 6), herb[i % 2], Math.cos(a) * d, 0.57, Math.sin(a) * d, g, false);
      l.scale.set(1.4, 0.3, 0.6); l.rotation.y = rnd() * 7;
    }
    mesh(new THREE.SphereGeometry(0.13, 16, 10), lacquer('#b81c24'), 0, 0.64, 0, g);
    return g;
  },
  mikan() {
    const g = new THREE.Group();
    mesh(new THREE.SphereGeometry(0.62, 40, 28), food('#ff8608', ['rgba(255,175,40,.55)', 'rgba(210,75,0,.4)'], { roughness: 0.25, bumpMap: bumps(2200, 1, 2.6), bumpScale: 3 }, { n: 1200, lo: 0.8, hi: 2 }), 0, 0.5, 0, g).scale.y = 0.8;
    mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.1, 6), lacquer('#4c6b1c'), 0, 1.02, 0, g);
    const l = mesh(new THREE.SphereGeometry(0.28, 16, 10), lacquer('#2f6b25'), 0.25, 1.04, 0, g); l.scale.set(1.3, 0.14, 0.65); l.rotation.z = 0.25;
    return g;
  },
  kuwai() {
    const g = new THREE.Group(), skin = food('#7f9db4', ['rgba(60,80,100,.4)', 'rgba(220,235,240,.5)'], { roughness: 0.22 }, { n: 500, paint: (c, w) => { c.fillStyle = 'rgba(230,215,165,.45)'; c.fillRect(0, 0, w, w * 0.18); } });
    mesh(new THREE.SphereGeometry(0.55, 32, 22), skin, 0, 0.45, 0, g).scale.y = 0.85;
    for (const y of [0.3, 0.55]) mesh(new THREE.TorusGeometry(0.54 - (y - 0.3) * 0.2, 0.02, 6, 40), lacquer('#4c6478'), 0, y, 0, g).rotation.x = Math.PI / 2;
    const bud = new THREE.CatmullRomCurve3([V(0, 0.9, 0), V(0.05, 1.2, 0), V(0.3, 1.45, 0)]);
    mesh(new THREE.TubeGeometry(bud, 16, 0.08, 10), lacquer('#e8d9a8'), 0, 0, 0, g);
    mesh(new THREE.ConeGeometry(0.09, 0.2, 10), lacquer('#e8d9a8'), 0.37, 1.51, 0, g).rotation.z = -0.9;
    return g;
  },
  chorogi() {
    const g = new THREE.Group(), red = food('#e8324c', ['rgba(150,0,30,.45)', 'rgba(255,140,150,.5)'], { roughness: 0.1 }, { n: 500 });
    for (const [x, z, tilt] of [[-0.3, 0.1, 0.35], [0.3, 0.05, -0.35], [0, -0.25, 0]]) {
      const one = new THREE.Group(); one.position.set(x, 0, z); one.rotation.z = tilt; g.add(one);
      [0.2, 0.26, 0.24, 0.19, 0.13, 0.08].forEach((r, i) => mesh(new THREE.SphereGeometry(r, 18, 12), red, 0, 0.18 + i * 0.17, 0, one).scale.y = 0.62);
    }
    return g;
  },
  nishiki() {
    const g = new THREE.Group(), yolk = lacquer('#ffd21f', { roughness: 0.6, clearcoat: 0.2 }), whites = food('#fbf6e6', ['rgba(255,255,255,.95)', 'rgba(215,200,160,.45)'], { roughness: 0.45, clearcoat: 0.3, bumpMap: bumps(1200, 1, 3), bumpScale: 2 }, { n: 900 });
    mesh(new THREE.BoxGeometry(1.0, 0.3, 0.85), whites, 0, 0.2, 0, g);
    mesh(new THREE.BoxGeometry(1.0, 0.3, 0.85), yolk, 0, 0.5, 0, g);
    for (let i = 0; i < 260; i++) mesh(new THREE.IcosahedronGeometry(0.028, 0), yolk, (rnd() - 0.5) * 0.95, 0.67, (rnd() - 0.5) * 0.8, g, false);
    return g;
  },
  hamaguri() {
    const g = new THREE.Group();
    const grain = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#d8bea6'; c.fillRect(0, 0, w, w);
      for (let y = 0; y < w; y += 14) { c.fillStyle = `rgba(110,70,50,${0.2 + rnd() * 0.5})`; c.fillRect(0, y, w, 3 + rnd() * 6); }
    });
    const shell = lacquer('#ffffff', { map: grain, roughness: 0.14, bumpMap: bumps(700, 1, 3), bumpScale: 1.5 });
    mesh(new THREE.SphereGeometry(0.66, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0, 0.34, 0, g).scale.set(1.1, 0.65, 0.95);
    mesh(new THREE.SphereGeometry(0.66, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), shell, 0, 0.24, 0, g).scale.set(1.1, 0.4, 0.95);
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 32), lacquer('#f2a58a'), 0, 0.29, 0, g).scale.set(1.08, 1, 0.93);
    return g;
  },
  buri() {  // a thick teriyaki fillet, silver skin along one side
    const g = new THREE.Group(), glaze = food('#b45a14', ['rgba(255,170,60,.45)', 'rgba(90,35,0,.4)'], { roughness: 0.08, envMapIntensity: 0.9, bumpMap: bumps(300, 4, 12), bumpScale: 2 }, { n: 300, lo: 2, hi: 8, paint: (c, w) => toast(c, w, 16, '70,25,0') }), grill = lacquer('#4a1e04');
    const fillet = mesh(new THREE.CapsuleGeometry(0.34, 0.75, 10, 28), glaze, 0, 0.3, 0, g); fillet.rotation.z = Math.PI / 2; fillet.scale.set(0.72, 1, 1.15);
    const silver = mesh(new THREE.CapsuleGeometry(0.1, 0.9, 6, 14), lacquer('#8c9ab8', { metalness: 0.7, roughness: 0.25 }), 0, 0.34, -0.33, g); silver.rotation.z = Math.PI / 2;
    for (const x of [-0.32, 0, 0.32]) mesh(new THREE.BoxGeometry(0.08, 0.03, 0.55), grill, x, 0.55, 0.04, g).rotation.y = 0.5;
    mesh(new THREE.SphereGeometry(0.24, 16, 10), lacquer('#2f7a2a'), -0.6, 0.12, 0.35, g).scale.set(1.5, 0.15, 0.7);
    return g;
  },
  awabi() {
    const g = new THREE.Group();
    mesh(new THREE.SphereGeometry(0.72, 32, 20), lacquer('#4a6a66', { metalness: 0.5, roughness: 0.2 }), 0, 0.2, 0, g).scale.set(1.1, 0.35, 0.85);
    mesh(new THREE.SphereGeometry(0.55, 32, 20), food('#dcb678', ['rgba(120,70,20,.35)', 'rgba(255,235,190,.55)'], { roughness: 0.1, bumpMap: bumps(400, 3, 9), bumpScale: 2 }, { n: 500, paint: (c, w) => toast(c, w, 10) }), 0, 0.38, 0, g).scale.set(1.1, 0.45, 0.8);
    for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.05, 0.06, 0.62), lacquer('#9a6a35'), -0.36 + i * 0.18, 0.63 - Math.abs(i - 2) * 0.04, 0, g).rotation.y = 0.35;
    return g;
  },
  ehou() {
    const g = new THREE.Group(), roll = new THREE.Group(); roll.position.y = 0.42; roll.rotation.y = 0.5; g.add(roll);
    const across = m => { m.rotation.z = Math.PI / 2; return m; };
    across(mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.25, 36), food('#14271c', ['rgba(0,0,0,.6)', 'rgba(70,110,70,.45)'], { roughness: 0.3, bumpMap: bumps(1800, 1, 3), bumpScale: 3 }, { n: 1200, lo: 0.8, hi: 2.5 }), 0, 0, 0, roll));
    for (const s of [-1, 1]) {
      across(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 36), food('#f6f1e2', [], { roughness: 0.25, bumpMap: bumps(900, 3, 6), bumpScale: 3 }, { n: 0, paint: (c, w) => { for (let i = 0; i < 420; i++) { c.fillStyle = rnd() < 0.3 ? '#e2d9c0' : '#fffdf6'; c.beginPath(); c.ellipse(rnd() * w, rnd() * w, 9, 5, rnd() * 3, 0, 7); c.fill(); } } }), s * 0.63, 0, 0, roll));
      for (const [c, y, z] of [['#ffd23a', 0.1, 0], ['#3a9a3a', -0.08, 0.12], ['#e8402a', -0.08, -0.12], ['#8a4a1e', 0.03, 0.02]])
        mesh(new THREE.BoxGeometry(0.05, 0.14, 0.14), lacquer(c), s * 0.66, y, z, roll);
    }
    return g;
  },
};

export function makeFighter(kind, isPlayer, gold) {
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = build(kind, gold);
  tilt.add(spin); root.add(tilt);
  const trail = canvasTex(256, 256, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 90; i++) {
      const a = rnd() * 7, r = 78 + rnd() * 44;
      g.strokeStyle = `rgba(255,${180 + rnd() * 60},${90 + rnd() * 80},${rnd() * 0.8})`; g.lineWidth = 1 + rnd() * 3;
      g.beginPath(); g.arc(0, 0, r, a, a + 0.4 + rnd() * 1.4); g.stroke();
    }
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({ map: trail, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; root.add(ring);
  if (isPlayer) {
    // unmissable: a name tag and a big arrow over you, a red ring under you
    const over = (material, order) => { material.depthTest = false; material.transparent = true; material.toneMapped = false; material.fog = false; return order; };
    const mark = new THREE.Group(); mark.position.y = 2; root.add(mark);
    for (const [color, k, order] of [['#ffffff', 1.3, 10], ['#ff0d00', 1, 11]]) {
      const m = new THREE.MeshBasicMaterial({ color });
      over(m);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42 * k, 0.7 * k, 24), m);
      cone.rotation.x = Math.PI; cone.renderOrder = order; mark.add(cone);
    }
    const tag = canvasTex(256, 112, (g, w, h) => {
      g.fillStyle = '#e00f00'; g.strokeStyle = '#fff'; g.lineWidth = 9;
      g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 28); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `800 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('あなた', w / 2, h / 2 + 4);
    });
    const sm = new THREE.SpriteMaterial({ map: tag }); over(sm);
    const label = new THREE.Sprite(sm); label.scale.set(1.7, 0.74, 1); label.position.y = 0.9; label.renderOrder = 12; mark.add(label);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.12, 48),
      new THREE.MeshBasicMaterial({ color: '#ff0d00', toneMapped: false, depthWrite: false }));
    halo.position.z = 0.02; ring.add(halo);
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.24, 48),
      new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, depthWrite: false }));
    edge.position.z = 0.02; ring.add(edge);  // red alone is lost on the red floor
    root.userData.mark = mark;
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.98, 32, 20),
    new THREE.MeshBasicMaterial({ color: '#ff6f9a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  shield.position.y = 0.4; shield.visible = false; root.add(shield);
  root.userData = { ...root.userData, tilt, spin, ring, shield, angle: rnd() * 6 };
  return root;
}

// The guest star: a spiny Ise lobster far too big for the box.
function makeIseEbi() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const lobster = makeLobster(), { feelers, legs } = lobster;
  lobster.body.scale.setScalar(0.92); body.add(lobster.body);
  const ring = mesh(new THREE.RingGeometry(1.5, 2.1, 48), new THREE.MeshBasicMaterial({ color: '#ff3b12', transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0, 0.07, 0, g, false);
  ring.rotation.x = -Math.PI / 2;
  g.visible = false;

  // b is the match's lobster state
  function show(b, time) {
    g.visible = !!b && b.state !== 'wait' && b.state !== 'gone';
    if (!g.visible) return;
    g.position.set(b.x, 0, b.z);
    const winding = b.state === 'rampage' && b.phase === 'wind', acting = b.state === 'rampage' && b.phase === 'act';
    const warn = b.state === 'warn', leave = b.state === 'leave', roar = b.state === 'roar', down = b.state === 'down';
    ring.visible = !leave && !down; ring.material.opacity = warn ? 0.55 + 0.45 * Math.sin(time * 18) : 0.45;
    body.visible = !warn || b.t < 1.3;
    const gone = leave ? 1 - Math.max(0, b.t) / 1.2 : 0;
    body.position.set(0, warn ? Math.max(0, b.t / 1.3) ** 2 * 13 : gone * gone * 16 + Math.abs(Math.sin(time * 11)) * 0.1, -gone * 8);
    if (b.state === 'rampage' && Math.hypot(b.vx, b.vz) > 0.5) body.rotation.y = Math.atan2(b.vx, b.vz);
    else if (warn || roar) body.rotation.y = 0;  // face the camera for the entrance
    // entrance: rear up and shake its feelers; defeat: flip over onto its back and shrink away
    const rear = roar ? Math.sin(Math.min(1, (1.5 - b.t) / 0.5) * Math.PI / 2) : 0;
    body.rotation.x = -rear * 0.55; body.position.y += rear * 0.9;
    body.scale.setScalar(roar ? 1 + rear * 0.3 : down ? Math.max(0.05, Math.min(1, b.t / 0.8)) : 1);
    const flip = down ? Math.min(1, (2.2 - b.t) / 0.5) : 0;
    body.rotation.z = flip * Math.PI; if (down) body.position.y = flip * 1.7 + Math.sin(flip * Math.PI) * 2;
    // the four moves: crouch and tremble before each, so it can be read and dodged
    ring.position.set(0, 0.07, 0); ring.scale.setScalar(1);
    if (winding) {
      body.position.x = Math.sin(time * 45) * 0.09;
      if (b.move === 'press') { ring.position.set(b.tx - b.x, 0.07, b.tz - b.z); ring.scale.setScalar(1.55); ring.material.opacity = 0.9; }
      if (b.move === 'spin') { ring.scale.setScalar(1.65 + Math.sin(time * 14) * 0.06); ring.material.opacity = 0.9; }
      if (b.move === 'dash') { body.rotation.y = Math.atan2(b.tx - b.x, b.tz - b.z); body.rotation.x = 0.18; }
      if (b.move === 'bubble') { body.rotation.x = -0.35; body.position.y += 0.4; }
    }
    if (acting) {
      if (b.move === 'press') { body.position.y += b.y; ring.position.set(b.tx - b.x, 0.07, b.tz - b.z); ring.scale.setScalar(1.55); ring.material.opacity = 0.9; }
      if (b.move === 'spin') { body.rotation.y = time * 22; ring.scale.setScalar(1.65); }
      if (b.move === 'bubble') { body.rotation.x = -0.35; body.position.y += 0.4; }
    }
    feelers.forEach((f, i) => f.rotation.set(Math.sin(time * (roar ? 30 : 6) + i) * (roar ? 0.35 : 0.18), Math.sin(time * 4 + i * 2) * 0.25, 0));
    legs.forEach((l, i) => l.rotation.x = Math.sin(time * (down ? 30 : 16) + i * 1.7) * 0.35);
  }
  return { group: g, show };
}

// Long serving chopsticks and the arm of whoever at the table is nearest to the prey.
function makeServer(people, taken) {
  const g = new THREE.Group(); g.visible = false;
  const rod = (ra, rb, material) => mesh(new THREE.CylinderGeometry(rb, ra, 1, 14), material, 0, 0, 0, g, false);
  const knob = (r, material) => mesh(new THREE.SphereGeometry(r, 16, 12), material, 0, 0, 0, g, false);
  const lacquered = lacquer('#8c150c');
  const sticks = [rod(0.1, 0.035, lacquered), rod(0.1, 0.035, lacquered)];
  const upper = rod(0.3, 0.26, null), fore = rod(0.26, 0.2, null), wrist = rod(0.13, 0.11, null);
  const shoulderBall = knob(0.3, null), elbowBall = knob(0.26, null), palm = knob(0.2, null);
  const fingers = [rod(0.06, 0.045, null), rod(0.06, 0.045, null), rod(0.06, 0.045, null)];
  const span = (m, a, b, thick = 1) => {
    const d = V().subVectors(b, a), len = d.length() || 0.001;
    m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); m.scale.set(thick, len, thick);
  };
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const tip = V(), grabbedAt = V();
  let who = null, away = 0;

  // h is the match's chopstick state; returns where the tips are, or null when nobody is reaching
  function serve(h, dt) {
    if (!h || h.state === 'idle' || away > 1.6) {
      if (who) { who.userData.right.visible = true; taken.delete(who); }
      g.visible = false;
      if (!h || h.state === 'idle') { who = null; away = 0; }
      return null;
    }
    if (!who) {
      const near = p => Math.hypot(p.position.x - h.x, p.position.z - h.z);
      const free = people.filter(p => p.position.z < -5 && !taken.has(p));
      if (!free.length) return null;
      who = free.reduce((a, b) => (near(b) < near(a) ? b : a)); taken.add(who);
      const { cloth, skin } = who.userData;
      for (const m of [upper, fore, shoulderBall, elbowBall]) m.material = cloth;
      for (const m of [wrist, palm, ...fingers]) m.material = skin;
    }
    const u = who.userData, k = who.scale.x;
    u.right.visible = false; g.visible = true;
    who.updateMatrixWorld();
    const shoulder = who.localToWorld(V(-0.78 * u.wide, 3.08, 0));
    const home = who.localToWorld(V(-0.7, 2.6, 2.0)), mouth = who.localToWorld(V(0, 3.85, 0.85));
    if (h.state === 'warn') {
      away = 0;
      tip.set(h.x, 0.3 + Math.min(1, h.t / 0.45) * 2.6, h.z);
      tip.lerpVectors(home, tip.clone(), ease((1.7 - h.t) / 0.7));
      grabbedAt.copy(tip);
    } else {
      // its own clock, so the meal is finished even after the match has ended
      away += dt;
      const q = ease(away / 1.0);
      tip.lerpVectors(grabbedAt, h.caught ? mouth : home, q);
      tip.y += Math.sin(q * Math.PI) * 1.2;
    }
    const dir = V().subVectors(tip, shoulder), far = dir.length(); dir.divideScalar(far || 1);
    const hand = shoulder.clone().addScaledVector(dir, Math.max(0.9, Math.min(4.6, far - 2.4)));
    hand.y += 0.7;
    const elbow = shoulder.clone().lerp(hand, 0.5); elbow.y -= 0.55;
    const side = V().crossVectors(dir, UP).normalize(), open = h.state === 'warn' ? 0.55 : 0.12;
    span(upper, shoulder, elbow, k); span(fore, elbow, hand.clone().lerp(elbow, 0.22), k); span(wrist, hand.clone().lerp(elbow, 0.22), hand, k);
    shoulderBall.position.copy(shoulder); elbowBall.position.copy(elbow); palm.position.copy(hand);
    for (const m of [shoulderBall, elbowBall, palm]) m.scale.setScalar(k);
    sticks.forEach((m, i) => span(m, hand.clone().addScaledVector(side, i ? 0.12 : -0.12).addScaledVector(dir, -0.6), tip.clone().addScaledVector(side, i ? open : -open)));
    fingers.forEach((m, i) => span(m, hand, hand.clone().addScaledVector(dir, 0.34).addScaledVector(side, (i - 1) * 0.16).add(V(0, -0.12, 0)), k));
    return tip;
  }
  return { group: g, serve };
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120805');
  scene.fog = new THREE.FogExp2('#2a1308', 0.011);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  scene.add(new THREE.HemisphereLight('#ffd9ae', '#241008', 0.55));
  const key = new THREE.SpotLight('#ffc784', 420, 40, 0.55, 0.7, 1.7);
  key.position.set(-3, 13, 3); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#6b83d8', 0.9); rim.position.set(4, 5, -12); scene.add(rim);

  // table and room
  const timber = lacquer('#ffffff', { map: wood('#4a2310', [2, 2]), roughness: 0.35 });
  const table = mesh(new THREE.BoxGeometry(14.5, 0.8, 14.5), timber, 0, -1.1, 0, scene, false);
  table.receiveShadow = true;
  for (const x of [-6.4, 6.4]) for (const z of [-6.4, 6.4]) mesh(new THREE.BoxGeometry(0.9, 2.8, 0.9), timber, x, -2.9, z, scene, false);
  const tatami = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#6f6a35'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w; y += 4) { g.fillStyle = `rgba(30,25,0,${0.1 + rnd() * 0.2})`; g.fillRect(0, y, w, 1.5); }
    g.fillStyle = '#201408'; g.fillRect(0, 0, w, 10); g.fillRect(0, 0, 10, w);
  }, [7, 6]);
  const floor = mesh(new THREE.PlaneGeometry(70, 60), mat('#ffffff', { map: tatami }), 0, -4.3, 4, scene, false);
  floor.rotation.x = -Math.PI / 2;
  const juBox = new THREE.Group(); buildBox(juBox); scene.add(juBox);
  let jolted = 9;  // seconds since ちゃぶ台返し

  const WZ = -15.5;
  mesh(new THREE.PlaneGeometry(44, 24), mat('#4b2c1b'), 0, 6, WZ, scene, false);
  const shoji = canvasTex(256, 256, (g, w) => {
    const grd = g.createLinearGradient(0, 0, 0, w); grd.addColorStop(0, '#2c4390'); grd.addColorStop(1, '#7a8fd0');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
    g.fillStyle = '#160b07';
    for (let i = 0; i <= 4; i++) { g.fillRect(i * 62, 0, 8, w); g.fillRect(0, i * 62, w, 8); }
  });
  for (const x of [-7.2, 0, 7.2])
    mesh(new THREE.PlaneGeometry(4.6, 6.2), new THREE.MeshBasicMaterial({ map: shoji, color: '#9a9ab0' }), x, 3.4, WZ + 0.05, scene, false);
  const beam = mat('#ffffff', { map: wood('#2b1409', [6, 1]) });
  mesh(new THREE.BoxGeometry(34, 0.8, 0.8), beam, 0, 7, WZ + 0.5, scene, false);
  for (const x of [-10.6, -3.6, 3.6, 10.6]) mesh(new THREE.BoxGeometry(0.7, 14, 0.6), beam, x, 5, WZ + 0.3, scene, false);
  const banner = canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = '#150d1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9c9a4'; g.font = `800 76px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    [...'迎春おせち迎春'].forEach((ch, i) => g.fillText(ch, 128 + i * 128, h / 2 + 4));
  });
  mesh(new THREE.PlaneGeometry(16, 2), mat('#ffffff', { map: banner }), 0, 7.6, WZ + 1, scene, false);
  for (const [x, t] of [[-3.6, '謹賀'], [3.6, '新年']]) { const s = scroll(t); s.position.set(x, 3.4, WZ + 0.8); scene.add(s); }

  const lanterns = [];
  for (const [x, y, z, t] of [[-6.3, 5.2, -9, '重'], [6.3, 5.2, -9, '箱'], [-2.6, 7, -13, '福'], [2.6, 7, -13, '春']]) {
    const l = lantern(t); l.position.set(x, y, z); scene.add(l); lanterns.push(l);
  }

  for (const x of [-4.5, 4.5]) {
    const glow = new THREE.PointLight('#ff6a2a', 55, 16, 1.8); glow.position.set(x, 5, -8); scene.add(glow);
  }

  // father, mother, grandmother, grandfather and the little one
  const people = [
    family({ kimono: '#1f2a4a', obi: '#8a8272', hair: '#0d0806', at: [-4.9, -7.9], size: 1.2, man: true, glasses: true }),
    family({ kimono: '#7a2030', obi: '#d6a94f', hair: '#1a0c06', at: [4.9, -7.9], size: 1.12, bun: true }),
    family({ kimono: '#4a3a52', obi: '#8c7a5a', hair: '#b9b4ac', at: [0, -9], size: 1.05, bun: true }),
    family({ kimono: '#2a3324', obi: '#6a6458', hair: '#8a857e', at: [-7.9, -1.6], size: 1.1, man: true, balding: true }),
    family({ kimono: '#d0562a', obi: '#f0c048', hair: '#140b08', at: [7.4, -1], size: 0.85, tails: true }),
  ];
  for (const p of people) scene.add(p);

  // drifting motes of light
  const dustGeo = new THREE.BufferGeometry();
  const dust = new Float32Array(150 * 3).map((_, i) => i % 3 === 1 ? rnd() * 9 : (rnd() - 0.5) * 24);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffb868', size: 0.06, transparent: true, opacity: 0.6 }));
  scene.add(motes);

  const taken = new Set(), servers = [0, 1, 2].map(() => makeServer(people, taken));
  for (const sv of servers) scene.add(sv.group);
  const serve = (list, dt) => servers.map((sv, i) => sv.serve(list?.[i], dt));
  const iseebi = makeIseEbi(); scene.add(iseebi.group);
  const danger = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 48),
    new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  danger.rotation.x = -Math.PI / 2; danger.position.y = 0.05; danger.visible = false;
  const dangers = [danger, danger.clone(), danger.clone()];
  scene.add(...dangers);

  // aiming arrow
  const arrow = new THREE.Group();
  const amat = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.9, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 3), amat);
    c.rotation.x = -Math.PI / 2; c.scale.z = 0.2; arrow.add(c);
  }
  arrow.visible = false; scene.add(arrow);

  // sparks
  const N = 300, spos = new Float32Array(N * 3).fill(-99), scol = new Float32Array(N * 3), sv = [];
  for (let i = 0; i < N; i++) sv.push({ v: V(), life: 0, c: new THREE.Color() });
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  sgeo.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  const dot = canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const sparks = new THREE.Points(sgeo, new THREE.PointsMaterial({ map: dot, size: 0.24, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false; scene.add(sparks);
  let si = 0;
  const burst = (x, y, z, count, speed, color) => {
    for (let k = 0; k < count; k++) {
      const i = si++ % N, s = sv[i], a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      s.v.set(Math.cos(a) * v, Math.random() * speed, Math.sin(a) * v); s.life = 0.3 + Math.random() * 0.45; s.c.set(color);
      spos.set([x, y, z], i * 3);
    }
  };

  // shock rings, fireballs and pillars of light
  const effects = [];
  const glowMat = (color, extra) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...extra });
  const ringGeo = new THREE.RingGeometry(0.82, 1, 64), ballGeo = new THREE.SphereGeometry(1, 24, 16), pillarGeo = new THREE.CylinderGeometry(1, 1.4, 1, 32, 1, true);
  const spare = [];
  const addFx = (geo, color, x, y, z, life, grow, flat) => {
    const o = spare.pop() || new THREE.Mesh(geo, glowMat(color));
    o.geometry = geo; o.material.color.set(color); o.scale.set(0.01, 0.01, 0.01);
    o.position.set(x, y, z);
    o.rotation.x = flat ? -Math.PI / 2 : 0;
    scene.add(o); effects.push({ o, t: 0, life, grow, peak: geo === pillarGeo ? 0.22 : geo === ballGeo ? 0.6 : 0.55 });
  };
  const fx = (kind, x, z, color, size = 1) => {
    if (kind === 'ring') addFx(ringGeo, color, x, 0.12, z, 0.55, t => [size * (0.3 + t * 2.6), size * (0.3 + t * 2.6), 1], true);
    else if (kind === 'ball') addFx(ballGeo, color, x, 0.5, z, 0.4, t => { const r = size * (0.2 + Math.sqrt(t)); return [r, r, r]; });
    else addFx(pillarGeo, color, x, 3, z, 0.7, t => [size * 0.35 * (1 - t * 0.7), 6, size * 0.35 * (1 - t * 0.7)]);
  };
  // things the new moves leave in the box: mines, ice and boards
  const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
  const trapGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.14, 24), dotGeo = new THREE.SphereGeometry(0.14, 12, 10), iceGeo = new THREE.CircleGeometry(1, 40), rimGeo = new THREE.RingGeometry(0.9, 1, 40), wallGeo = new THREE.BoxGeometry(1, 0.9, 0.22);
  const trapMat = mat('#1b0f0a'), dotMat = new THREE.MeshBasicMaterial({ color: '#ff3b1f' }), iceMat = flat('#bfeaff', 0.5), rimMat = flat('#ffffff', 0.85), wallMat = mat('#c99b5a', { roughness: 0.5 }), edgeMat = mat('#e2b866', { metalness: 0.7, roughness: 0.3 });
  const pool = make => { const all = []; return (list, place) => { while (all.length < list.length) { const o = make(); scene.add(o); all.push(o); } all.forEach((o, i) => { o.visible = i < list.length; if (o.visible) place(o, list[i]); }); }; };
  const trapPool = pool(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(trapGeo, trapMat)); const d = new THREE.Mesh(dotGeo, dotMat); d.position.y = 0.14; g.add(d); return g; });
  const icePool = pool(() => { const g = new THREE.Group(); for (const [geo, m] of [[iceGeo, iceMat], [rimGeo, rimMat]]) { const o = new THREE.Mesh(geo, m); o.rotation.x = -Math.PI / 2; g.add(o); } return g; });
  const wallPool = pool(() => { const g = new THREE.Group(); g.add(new THREE.Mesh(wallGeo, wallMat)); const top = new THREE.Mesh(wallGeo, edgeMat); top.scale.set(1.02, 0.14, 1.2); top.position.y = 0.5; g.add(top); return g; });
  const props = (traps = [], ice = [], walls = [], time = 0) => {
    trapPool(traps, (o, t) => { o.position.set(t.x, 0.08, t.z); o.children[1].scale.setScalar(1 + Math.sin(time * 10) * 0.25); });
    icePool(ice, (o, p) => { o.position.set(p.x, 0.04, p.z); o.scale.set(p.r, 1, p.r); });
    wallPool(walls, (o, w) => { o.position.set(w.x, 0.45, w.z); o.rotation.y = -w.a; o.scale.x = w.half * 2; });
  };

  // thrown roe
  const pipMat = new THREE.MeshBasicMaterial({ color: '#ffe680' }), pipGeo = new THREE.SphereGeometry(0.22, 10, 8), pips = [];
  const setShots = shots => {
    while (pips.length < shots.length) { const o = new THREE.Mesh(pipGeo, pipMat); scene.add(o); pips.push(o); }
    pips.forEach((o, i) => { o.visible = i < shots.length; if (o.visible) { o.position.set(shots[i].x, 0.45, shots[i].z); o.scale.setScalar(shots[i].size || 1); } });
  };

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 140);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 0.86);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  let dist = 28;
  const MATCH_ELEV = 0.98;
  let level = 0, slowFrames = 0, frames = 0, last = 0;
  // every second or so, drop quality if many frames came in late
  function watchSpeed() {
    const now = performance.now(), gap = now - last; last = now;
    if (gap > 250 || level >= 2) return;
    frames++; if (gap > 22) slowFrames++;
    if (frames < 60) return;
    if (slowFrames > 20) { level++; bloom.enabled = false; renderer.shadowMap.enabled = key.castShadow = level < 2; resize(); }
    frames = slowFrames = 0;
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, [1.2, 1, 0.85][level]);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr); composer.setSize(w, h);
    camera.aspect = w / h; camera.fov = 45; camera.updateProjectionMatrix();
    const th = Math.tan(THREE.MathUtils.degToRad(22.5));
    dist = Math.max(22, 10.6 / (2 * th * camera.aspect));
  }

  // the plate a losing dish is served on, set far above the room
  const PLATE_Y = 60, steam = [];
  let served = null;
  function plate(kind, gilded) {
    if (served) { scene.remove(served); served = null; steam.length = 0; }
    if (!kind) return;
    served = new THREE.Group(); served.position.y = PLATE_Y; scene.add(served);
    const china = lacquer('#f4efe2', { roughness: 0.25 }), rim = lacquer('#1d3a78'), gold = mat('#d6a94f', { metalness: 1, roughness: 0.3 });
    mesh(new THREE.CylinderGeometry(1.45, 1.05, 0.16, 64), china, 0, -0.08, 0, served);
    for (const [r, t, m] of [[1.43, 0.045, gold], [1.24, 0.03, rim], [1.14, 0.012, rim]]) mesh(new THREE.TorusGeometry(r, t, 8, 72), m, 0, 0.01, 0, served).rotation.x = Math.PI / 2;
    const cloth = mesh(new THREE.BoxGeometry(14, 0.1, 14), lacquer('#2a0c08', { roughness: 0.6 }), 0, -0.24, 0, served); cloth.receiveShadow = true;
    const food = build(kind, gilded); food.scale.setScalar(1.35); food.position.y = 0.02; served.add(food);
    const leaf = lacquer('#2f6b25', { roughness: 0.5 }), berry = lacquer('#c4160c');
    for (const [x, z, a] of [[-0.95, -0.35, 0.6], [-0.75, -0.65, 1.3], [-1.05, -0.02, 0.1]]) {
      const l = mesh(new THREE.SphereGeometry(0.3, 20, 10), leaf, x, 0.08, z, served); l.scale.set(1.3, 0.1, 0.5); l.rotation.y = a;
    }
    for (const [x, z] of [[-0.72, -0.38], [-0.6, -0.5], [-0.8, -0.2]]) mesh(new THREE.SphereGeometry(0.09, 16, 12), berry, x, 0.14, z, served);
    for (const s of [0, 0.17]) { const c = mesh(new THREE.CylinderGeometry(0.045, 0.02, 2.9, 10), lacquer('#8c150c'), 0.05, -0.1, 1.72 + s, served); c.rotation.z = Math.PI / 2; }
    const warm = new THREE.PointLight('#ffd9a8', 15, 12, 1.6); warm.position.set(1.6, 2.6, 2); served.add(warm);
    const back = new THREE.PointLight('#ff8a4a', 10, 10, 1.6); back.position.set(-2, 1.4, -2); served.add(back);
    for (let i = 0; i < 7; i++) {
      const p = mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }), 0, 1, 0, served, false);
      steam.push(p);
    }
  }

  const look = V(0, 0.4, -1.6), want = V(), focus = V();
  let shake = 0;
  function update(dt, time, view) {
    if (served) {  // close-up of the dish on its plate
      steam.forEach((p, i) => { const k = (time * 0.35 + i / steam.length) % 1; p.position.set(Math.sin(i * 2.4 + time) * 0.3, 0.7 + k * 0.8, Math.cos(i * 1.7) * 0.25); p.scale.set(0.16 + k * 0.2, 0.3 + k * 0.4, 0.16 + k * 0.2); p.material.opacity = Math.sin(k * Math.PI) * 0.045; });
    }
    // camera: slow orbit on the title; in a match it holds still with the whole box in view
    const playing = !view.title && !!view.watch;
    const behind = playing && view.follow && !view.reach ? view.watch : null;  // chopsticks: look at the whole table
    const fov = behind ? 54 : 45;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-4 * dt)); camera.updateProjectionMatrix(); }
    const elev = view.title ? 0.42 : behind ? 0.6 : playing ? MATCH_ELEV : 0.68;
    const yaw = view.title ? (view.still ? 0 : Math.sin(time * 0.22) * 0.34) : behind ? (behind.x / HALF) * 0.55 : 0;
    // far enough that the near edge of the box still fits across a narrow screen
    const half = HALF + 0.55, fit = Math.max(22, half / (Math.tan(THREE.MathUtils.degToRad(22.5)) * camera.aspect) + half * Math.cos(MATCH_ELEV));
    const away = behind ? dist * 0.74 : playing ? fit : dist * (view.title ? 0.95 : view.focus ? 0.55 : 1);
    focus.set(0, 0.4, -1.2);
    if (behind) focus.set(behind.x * 0.6, 0.2, behind.z * 0.55 - 0.5);
    else if (playing) focus.set(0, 0, 0.9);  // sits a little high, clear of the stick
    else if (view.focus) focus.set(view.focus.x * 0.8, 0.6, view.focus.z * 0.8);
    look.lerp(focus, 1 - Math.exp(-(playing ? 3 : 6) * dt));
    want.set(Math.sin(yaw) * Math.cos(elev), Math.sin(elev), Math.cos(yaw) * Math.cos(elev)).multiplyScalar(away).add(look);
    if (view.cine) {  // swing down low and close for the lobster's entrance
      const c = view.cine, a = Math.sin(time * 0.9) * 0.22;
      want.set(c.x + Math.sin(a) * dist * 0.6, dist * 0.22, c.z + Math.cos(a) * dist * 0.6);
      look.set(c.x, 2, c.z);
    }
    camera.position.lerp(want, 1 - Math.exp(-(playing ? 2.5 : 5) * dt));
    camera.lookAt(look);
    if (view.plate && served) {
      if (camera.fov !== 40) { camera.fov = 40; camera.updateProjectionMatrix(); }
      camera.position.set(0, PLATE_Y + 4.2, 7.8); camera.lookAt(0, PLATE_Y + 0.15, 0);
    }
    shake *= Math.exp(-7 * dt);
    camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;

    jolted += dt;
    juBox.position.y = jolted < 0.7 ? Math.abs(Math.sin(jolted * 10)) * 2.86 * (1 - jolted / 0.7) : 0;
    lanterns.forEach((l, i) => l.rotation.z = Math.sin(time * 0.8 + i * 2) * 0.05);
    motes.rotation.y = time * 0.02;
    for (const p of people) {
      const u = p.userData, t = view.watch;
      const to = Math.atan2((t ? t.x : 0) - p.position.x, (t ? t.z : 0) - p.position.z) - p.rotation.y;
      u.head.rotation.y = Math.atan2(Math.sin(to), Math.cos(to)) * 0.8;
      u.head.rotation.x = 0.22 + Math.sin(time * 1.3 + u.phase) * 0.03;
      p.rotation.order = 'YXZ';
      p.rotation.x += ((view.excited ? 0.16 : 0.03) - p.rotation.x) * dt * 3;
      u.pupils.forEach(e => e.scale.setScalar(view.excited ? 0.65 : 1));
      u.mouth.scale.set(view.excited ? 1.2 : 1, view.excited ? 1.5 : 1, 1);
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.t += dt;
      const t = e.t / e.life;
      if (t >= 1) { scene.remove(e.o); spare.push(e.o); effects.splice(i, 1); continue; }
      e.o.scale.set(...e.grow(t));
      e.o.material.opacity = (1 - t) * e.peak;
    }
    for (let i = 0; i < N; i++) {
      const s = sv[i];
      if (s.life <= 0) { scol.set([0, 0, 0], i * 3); continue; }
      s.life -= dt; s.v.y -= 14 * dt;
      spos[i * 3] += s.v.x * dt; spos[i * 3 + 1] = Math.max(0.03, spos[i * 3 + 1] + s.v.y * dt); spos[i * 3 + 2] += s.v.z * dt;
      const k = Math.min(1, s.life * 3) * 2;
      scol.set([s.c.r * k, s.c.g * k, s.c.b * k], i * 3);
    }
    sgeo.attributes.position.needsUpdate = sgeo.attributes.color.needsUpdate = true;
    watchSpeed();
    composer.render();
  }

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(V(0, 1, 0), -0.3);
  const pick = (cx, cy) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera({ x: (cx - r.left) / r.width * 2 - 1, y: -(cy - r.top) / r.height * 2 + 1 }, camera);
    return ray.ray.intersectPlane(ground, V());
  };

  // the golden rice cake
  const cake = new THREE.Group(); cake.visible = false; scene.add(cake);
  const goldMochi = new THREE.MeshStandardMaterial({ color: '#ffd23a', metalness: 0.55, roughness: 0.28, emissive: '#7a4a00' });
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 16), goldMochi); lower.scale.y = 0.55; lower.position.y = 0.26; cake.add(lower);
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), goldMochi); upper.scale.y = 0.6; upper.position.y = 0.6; cake.add(upper);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 40), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; cake.add(halo);
  const mochi = (o, time) => {
    cake.visible = !!o && o.on && (o.t > 2 || Math.sin(time * 18) > 0);  // blinks before it goes
    if (!cake.visible) return;
    cake.position.set(o.x, o.y, o.z); cake.rotation.y = time * 2; halo.position.y = 0.05 - o.y; halo.scale.setScalar(1 + Math.sin(time * 7) * 0.12);
  };

  // another player's nickname, floating over their dish
  const tags = new Map();
  const nameTag = text => {
    let m = tags.get(text);
    if (!m) {
      const map = canvasTex(256, 72, (g, w, h) => {
        g.font = `800 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 9; g.strokeStyle = '#1a0804'; g.strokeText(text, w / 2, h / 2, w - 12);
        g.fillStyle = '#ffffff'; g.fillText(text, w / 2, h / 2, w - 12);
      });
      m = new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }); tags.set(text, m);
    }
    const s = new THREE.Sprite(m); s.scale.set(2.2, 0.62, 1); s.position.y = 1.5; s.renderOrder = 11; return s;
  };

  // which way the camera faces, so the stick can follow the screen
  const heading = () => Math.atan2(camera.position.x - look.x, camera.position.z - look.z);

  return { heading, nameTag, props, quake: () => { jolted = 0; }, mochi, fx, setShots, scene, resize, update, burst, pick, serve, boss: iseebi.show, plate, dangers, arrow, shake: s => { shake = Math.max(shake, s); } };
}

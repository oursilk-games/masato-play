// The dim New Year parlour: lacquer box, lanterns, shoji, onlookers, fighters.
import * as THREE from 'three';
import { makeLobster } from './lobster.js';
import { dress, shade } from './skin.js';
import { relative } from './family.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HALF } from './sim.js';
import { makeBackdrops } from './backdrop.js';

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

// on phones the second, glassy coat of shine is left off: it is a fifth of the drawing time
const PHONE = matchMedia('(pointer: coarse)').matches;
const lacquer = (color, extra = {}) => {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.55, ...extra });
  if (PHONE) m.clearcoat = 0;
  return m;
};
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
const ball = (parent, material, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 24, 18), material, x, y, z, parent, false);
  m.scale.set(sx, sy, sz); return m;
};
const tube = (parent, material, pts, r) =>
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 20, r, 8), material, 0, 0, 0, parent, false);
// a lacquer bowl filled to near the brim, shared by the soups
function bowl(g, outside, inside, filling) {
  const skin = lacquer(outside, { roughness: 0.2, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.68, 0.4, 0.5, 40, 1, true), skin, 0, 0.35, 0, g);
  mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 32), skin, 0, 0.1, 0, g);
  mesh(new THREE.TorusGeometry(0.68, 0.035, 10, 48), lacquer('#e2b866', { metalness: 0.8 }), 0, 0.6, 0, g).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 40), filling || soup(inside), 0, 0.53, 0, g);
}

// a golden look: the same dish, every surface gilded (patterns stay)
function gild(object) {
  object.traverse(o => {
    if (!o.isMesh) return;
    const gilt = material => {
      const m = material.clone();
      m.color.set('#ffcc33'); m.emissive?.set('#5c3a00'); m.metalness = 0.6; m.roughness = 0.2; m.envMapIntensity = 1.5;
      const look = material.userData.look;  // a clone forgets its surface: dress it again, in gold
      return look ? dress(m, { ...look, tint: '#8a5200', mix: look.mix * 0.4, glow: 0 }) : m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(gilt) : gilt(o.material);
  });
  return object;
}
// a dish is built from up to ~100 small pieces: join those sharing a material, one draw call each
const PLATE = { blot: 0, glow: 0, gloss: 0.45, deep: 0.3 };  // plates and trays: no grain, just light and shade
const slice = (geo, start, count) => {
  const part = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) { const a = geo.attributes[name]; part.setAttribute(name, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
  return part;
};
function bake(dish) {
  dish.updateMatrixWorld(true);
  const by = new Map(), out = new THREE.Group();
  const add = (material, shadow, list) => {
    const key = material.uuid + shadow;
    if (!by.has(key)) by.set(key, { material, shadow, list: [] });
    by.get(key).list.push(...list);
  };
  dish.traverse(m => {
    if (!m.isMesh) return;
    if (Array.isArray(m.material)) {  // several materials on one piece: one draw call for each of them
      const whole = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!whole.groups.length) whole.groups = m.geometry.groups;
      whole.applyMatrix4(m.matrixWorld);
      m.material.forEach((material, i) => {
        const parts = whole.groups.filter(q => q.materialIndex === i).map(q => slice(whole, q.start, q.count));
        if (parts.length) add(material, m.castShadow, parts);
      });
      return;
    }
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    add(m.material, m.castShadow, [g.applyMatrix4(m.matrixWorld)]);
  });
  const pieces = [...by.values()].map(({ material, shadow, list }) => ({ geo: mergeGeometries(list), material, shadow }));
  shade(pieces.map(p => p.geo));
  for (const { geo, material, shadow } of pieces) mesh(geo, material.userData.look ? material : dress(material, PLATE), 0, 0, 0, out, shadow);
  return out;
}
const build = (kind, gold) => { const dish = bake(models[kind]()); return gold ? gild(dish) : dish; };

// give the graphics memory back (a model used again simply uploads again)
export function dispose(root) {
  root.traverse(o => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
}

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
  dispose(food);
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

// shared shapes for the plated dishes
const lathe = (g, material, points, seg = 48) => {
  const m = mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg), material, 0, 0, 0, g);
  material.side = THREE.DoubleSide;
  return m;
};
// a shallow plate; few segments make it square, five-lobed or eight-sided
const dish = (g, color, r, seg = 48, extra = {}) => lathe(g, lacquer(color, { roughness: 0.18, flatShading: seg < 12, ...extra }),
  [[0, 0], [r * 0.6, 0], [r * 0.66, 0.05], [r, 0.17], [r * 0.95, 0.19], [r * 0.7, 0.11], [0, 0.1]], seg);
const strand = (g, material, points, r, sides = 7) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), 10, r, sides), material, 0, 0, 0, g, false);
const mound = (g, material, r, height, y) => {
  const m = mesh(new THREE.SphereGeometry(r, 40, 24), material, 0, y + height / 2, 0, g);
  m.scale.y = height / (2 * r) * 1.15;
  return m;
};
// a box with softened edges
const slab = (g, material, w, h, d, x, y, z, turn) => {
  const s = new THREE.Shape(), a = w / 2 - 0.025, b = d / 2 - 0.025;
  s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 });
  geo.translate(0, 0, -(h - 0.05) / 2); geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, material, x, y, z, g); m.rotation.y = turn;
  return m;
};
// n pieces piled into a mound: wide at the bottom, pointed at the top
const heap = (n, r, height, place) => {
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + rnd(), d = Math.sqrt(rnd()) * r * (1 - t * 0.75);
    place(Math.cos(a) * d, t * height, Math.sin(a) * d);
  }
};
const leaf = (g, x, y, z, size, tilt) => {
  const l = mesh(new THREE.SphereGeometry(size, 18, 10), real('#2f6b25', LEAF, { roughness: 0.3 }), x, y, z, g);
  l.scale.set(1.45, 0.14, 0.6); l.rotation.z = tilt;
};

// ---- real food surfaces: see skin.js for what each number does ----
const real = (color, look, extra = {}) => dress(lacquer(color, { roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, ...extra }), look);
const LEAF = { f: [9, 3, 9], tint: '#8fbf4a', mix: 0.35, bump: 0.012, glow: 0.08, gloss: 0.7 };
const mochi = (extra = {}) => real('#f4ead8', { f: [5, 5, 5], tint: '#ffffff', mix: 0.6, bump: 0.02, blot: 0.05, glow: 0.14, wet: 1, gloss: 0.35, deep: 0.9 }, { roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5, ...extra });
// mochi off the grill: scorched where it puffed up
const toasted = () => real('#f8edd2', { f: [4.5, 4.5, 4.5], tint: '#a05a24', mix: 0.95, bump: 0.05, blot: 0.08, glow: 0.12, wet: 1, gloss: 0.5 }, { roughness: 0.6, clearcoat: 0.3 });
const peel = (color, deep) => real(color, { f: [21, 21, 21], tint: deep, mix: 0.35, bump: 0.017, cell: 0.7, blot: 0.12, glow: 0.12, wet: 0.8, gloss: 1.1 }, { roughness: 0.34, clearcoat: 0.8 });
// a peeled vegetable: flat knife cuts with softened edges. sides: cuts around, r: size, tall: height
const pared = (r, sides, tall, soft = 16) => {
  const cuts = [V(0, 1, 0), V(0, -1, 0)];
  for (const [n, y] of [[sides, 0], [sides, 0.72], [sides, -0.72]]) for (let i = 0; i < n; i++) { const a = (i + 0.03) / n * Math.PI * 2, k = Math.sqrt(1 - y * y); cuts.push(V(Math.cos(a) * k, y, Math.sin(a) * k)); }
  const geo = new THREE.SphereGeometry(1, 44, 30), p = geo.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); let sum = 0;
    for (const c of cuts) sum += Math.max(0, v.dot(c)) ** soft;
    v.multiplyScalar(r * sum ** (-1 / soft)); p.setXYZ(i, v.x, v.y * tall, v.z);
  }
  geo.computeVertexNormals(); return geo;
};
// a cut of mochi, puffed and rounded by the heat
function puffed(g, material, w, h, d, x, y, z, turn) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 14, 8, 14), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)).multiplyScalar(2), k = 1 / Math.pow(v.x ** 6 + v.y ** 6 + v.z ** 6, 1 / 6);  // a box with soft corners
    v.multiplyScalar(k * 0.5);
    const swollen = v.y > 0 ? 1 + 0.3 * Math.max(0, 1 - (v.x * v.x + v.z * v.z) * 4) : 1;
    p.setXYZ(i, v.x * w, v.y * h * swollen, v.z * d);
  }
  geo.computeVertexNormals();
  mesh(geo, material, x, y, z, g).rotation.y = turn;
}
// a flat leaf with a bend and a fold down the middle
function leafy(parent, material, long, wide, x, y, z, turn = 0, lift = 0.3) {
  const geo = new THREE.PlaneGeometry(long, wide, 12, 4), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / long + 0.5, s = p.getY(i) / wide * 2, w = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.03)), 0.8);
    p.setXYZ(i, t * long, (Math.abs(s) * 0.12 * wide + Math.sin(t * 2.6) * lift * long * 0.4) * 1, s * w * wide / 2);
  }
  geo.computeVertexNormals(); material.side = THREE.DoubleSide;
  const m = mesh(geo, material, x, y, z, parent, false); m.rotation.y = turn; return m;
}
// a shaving of bonito, gold leaf or peel: thin and curled
function shave(parent, material, w, d, x, y, z, curl = 0.5) {
  const geo = new THREE.PlaneGeometry(w, d, 6, 3), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / w * 3; p.setZ(i, Math.sin(a * 1.6 + p.getY(i) * 5) * w * 0.25 * curl); }
  geo.computeVertexNormals(); material.side = THREE.DoubleSide;
  const m = mesh(geo, material, x, y, z, parent, false);
  m.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, rnd() * 7); return m;
}
const swell = (geo, fn) => {  // push every point in or out from the centre
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = fn(x, y, z); p.setXYZ(i, x * k, y * k, z * k); }
  geo.computeVertexNormals(); return geo;
};
const soup = (color, extra = {}) => real(color, { f: [3, 3, 3], tint: '#ffe9b0', mix: 0.12, bump: 0.004, blot: 0.15, glow: 0.08, wet: 1, gloss: 1.3 }, { roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, ...extra });
const carrot = () => real('#e85a14', { f: [10, 3, 10], tint: '#ff9a4a', mix: 0.5, bump: 0.008, glow: 0.2, gloss: 1 }, { roughness: 0.28 });
const blossom = (parent, material, r, deep, x, y, z, turn = 0) => {
  const s = new THREE.Shape();
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, d = r * (0.8 + 0.2 * Math.abs(Math.sin(a * 2.5))); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
  const m = mesh(new THREE.ExtrudeGeometry(s, { depth: deep, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), material, x, y, z, parent);
  m.rotation.set(-Math.PI / 2, 0, turn); return m;
};

const models = {
  ebi() {  // a whole simmered prawn: overlapping shell rings, head horn, whiskers, fan tail
    const g = new THREE.Group(); dish(g, '#1d1614', 0.74);
    const shell = food('#f4621f', ['rgba(255,190,120,.55)', 'rgba(205,40,10,.45)'], { roughness: 0.2 }, { n: 300, lo: 1, hi: 4, paint: (c, w) => { c.fillStyle = '#b01d08'; c.fillRect(0, 0, w, w * 0.12); c.fillStyle = 'rgba(255,225,190,.75)'; c.fillRect(0, w * 0.12, w, w * 0.07); } });
    dress(shell, { f: [15, 15, 15], tint: '#ffc79a', mix: 0.28, bump: 0.007, glow: 0.16, gloss: 1.3, wet: 0.4 });
    const red = real('#d5300f', { f: [18, 18, 18], tint: '#ff8a50', mix: 0.35, bump: 0.008, glow: 0.14, gloss: 1.1 }, { roughness: 0.22 }), thin = real('#c93a12', { glow: 0.12 }, { roughness: 0.3 });
    const path = new THREE.CatmullRomCurve3([V(0.28, 0.42, 0.34), V(0.46, 0.52, -0.08), V(0.14, 0.56, -0.44), V(-0.32, 0.46, -0.3), V(-0.46, 0.32, 0.12), V(-0.3, 0.24, 0.4)]);
    for (let i = 0; i < 17; i++) {
      const t = i / 17, at = path.getPointAt(t * 0.94 + 0.04), r = 0.27 - t * 0.17;
      const ring = mesh(new THREE.SphereGeometry(r, 30, 20), shell, at.x, at.y, at.z, g);
      ring.quaternion.setFromUnitVectors(V(0, 1, 0), path.getTangentAt(t * 0.94 + 0.04)); ring.scale.set(1, 0.7, 1);
    }
    const head = mesh(new THREE.ConeGeometry(0.29, 0.56, 18), shell, 0.2, 0.42, 0.52, g); head.rotation.set(Math.PI / 2 - 0.1, 0, 0.35);
    mesh(new THREE.ConeGeometry(0.05, 0.34, 6), red, 0.1, 0.56, 0.74, g).rotation.set(Math.PI / 2 - 0.35, 0, 0.4);
    for (const a of [-0.6, -0.2, 0.2, 0.6]) { const f = mesh(new THREE.ConeGeometry(0.1, 0.36, 8), red, -0.22 + a * 0.12, 0.2, 0.52 + Math.abs(a) * 0.02, g); f.rotation.set(Math.PI / 2, 0, -0.9 - a); f.scale.z = 0.25; }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) strand(g, thin, [[0.2 - i * 0.04, 0.3, 0.48 - i * 0.16], [0.2 - i * 0.04 + s * 0.12, 0.13, 0.52 - i * 0.16], [0.14 - i * 0.04 + s * 0.14, 0.1, 0.62 - i * 0.16]], 0.016);
    for (const s of [-1, 1]) strand(g, thin, [[0.12, 0.5, 0.68], [0.1 + s * 0.45, 0.95, 0.5], [s * 0.7, 0.8, -0.2], [s * 0.6, 0.55, -0.55]], 0.012);
    return g;
  },
  kuromame() {  // a heap of glossy beans with gold leaf on an eight-sided gold dish
    const g = new THREE.Group();
    dish(g, '#d9a93c', 0.74, 8, { metalness: 0.75, roughness: 0.25 });
    const skin = real('#1b0a14', { f: [5, 5, 5], tint: '#4b1730', mix: 0.4, bump: 0.004, glow: 0.05, gloss: 1.7, wet: 0.25, deep: 1 }, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 });
    heap(58, 0.5, 0.52, (x, y, z) => { const b = mesh(new THREE.SphereGeometry(0.125, 24, 16), skin, x, y + 0.2, z, g); b.scale.set(1.28, 0.95, 0.95); b.rotation.set(rnd() * 0.5, rnd() * 3, rnd() * 0.5); });
    const gold = mat('#ffd36a', { metalness: 1, roughness: 0.25, emissive: '#6a4600' });
    for (let i = 0; i < 16; i++) { const a = rnd() * 7, d = rnd() * 0.17; shave(g, gold, 0.1, 0.07, Math.cos(a) * d, 0.85 - d * 0.5, Math.sin(a) * d, 0.7); }
    return g;
  },
  kamaboko() {
    const g = new THREE.Group();
    const R = 0.54, soft = { roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 };
    const half = (r, depth, round, material) => {
      const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI, false); s.lineTo(r, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: round, bevelThickness: round, bevelSegments: 6, curveSegments: 48 });
      geo.translate(0, 0, -depth / 2);
      return mesh(geo, material, 0, 0.1, 0, g);
    };
    half(0.66, 0.7, 0.07, real('#e23f68', { f: [17, 17, 17], tint: '#f7809e', mix: 0.3, bump: 0.004, cell: 0.4, blot: 0.05, glow: 0.2, gloss: 1.1 }, soft));
    half(R, 0.86, 0.03, [real('#f8ecd9', { f: [19, 19, 19], tint: '#ffffff', mix: 0.6, bump: 0.008, cell: 0.4, glow: 0.18, gloss: 0.9, blot: 0.05 }, soft), real('#ff9db4', { glow: 0.2 }, soft)]);
    g.scale.setScalar(1.05);
    return g;
  },
  datemaki() {
    const g = new THREE.Group();
    const swirl = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#f2bb48'; c.fillRect(0, 0, w, w);
      c.strokeStyle = '#a85a10'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath();
      for (let a = 0; a < Math.PI * 6.4; a += 0.08) {
        const r = 6 + a * 5.4;
        c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
      }
      c.stroke();
    });
    const geo = new THREE.CylinderGeometry(0.66, 0.66, 0.62, 120, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      if (r < 0.1) continue;
      const k = 1 + Math.sin(Math.atan2(z, x) * 20) * 0.045;  // the rolling-mat ridges
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    const rim = real('#8a430d', { f: [5, 3, 5], tint: '#dc9434', mix: 0.75, bump: 0.02, blot: 0.3, glow: 0.08, gloss: 0.9, wet: 0.7 }, { roughness: 0.35, clearcoat: 0.8 }),
      cut = real('#ffffff', { f: [22, 22, 22], tint: '#c9852a', mix: 0.18, bump: 0.02, cell: 0.7, glow: 0.12, gloss: 0.7, wet: 1 }, { map: swirl, roughness: 0.5, clearcoat: 0.4 });
    mesh(geo, [rim, cut, cut], 0, 0.42, 0, g);
    return g;
  },
  gomame() {  // a tangle of little dried sardines, lacquered brown
    const g = new THREE.Group(); dish(g, '#a3180f', 0.74);
    const skins = ['#8a4a12', '#5a2c0c', '#b0701e'].map(c => real(c, { f: [24, 24, 24], tint: '#e0a24a', mix: 0.4, bump: 0.012, blot: 0.35, glow: 0.07, gloss: 1.7, wet: 0.3 }, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }));
    let i = 0;
    heap(34, 0.45, 0.46, (x, y, z) => {
      const fish = new THREE.Group(), m = skins[i++ % 3], bend = (rnd() - 0.5) * 0.16;
      const geo = new THREE.SphereGeometry(0.31, 14, 9), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.31; p.setXYZ(k, p.getX(k), p.getY(k) * (0.2 - u * 0.05) + u * u * bend, p.getZ(k) * (0.14 - u * 0.04)); }
      geo.computeVertexNormals(); mesh(geo, m, 0, 0, 0, fish);
      for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.035, 0.14, 4), m, 0.34, bend + s * 0.04, 0, fish); t.rotation.z = -Math.PI / 2 + s * 0.55; t.scale.z = 0.25; }
      fish.position.set(x, y + 0.18, z); fish.rotation.set((rnd() - 0.5) * 0.7, rnd() * 7, (rnd() - 0.5) * 0.6); g.add(fish);
    });
    const seed = real('#f0dca8', { glow: 0.1 });
    for (let k = 0; k < 40; k++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 0.42, m = mesh(new THREE.SphereGeometry(0.02, 8, 6), seed, Math.cos(a) * d, 0.72 - d * 0.75 + rnd() * 0.03, Math.sin(a) * d, g, false); m.scale.set(1.6, 0.6, 1); m.rotation.y = rnd() * 7; }
    return g;
  },
  kinton() {  // golden mashed sweet potato with whole chestnuts, on a black dish
    const g = new THREE.Group(); dish(g, '#17100d', 0.74);
    const paste = real('#eba00c', { f: [8, 8, 8], tint: '#ffd44e', mix: 0.6, bump: 0.018, blot: 0.15, glow: 0.24, gloss: 1.2, wet: 0.6 }, { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 });
    const geo = new THREE.SphereGeometry(0.54, 64, 40), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 14) * Math.sin(y * 13 + 1) * Math.sin(z * 15 + 2) * 0.13 + Math.sin(x * 31 + z * 27) * 0.025; p.setXYZ(i, x * k, Math.max(-0.12, y * k * 0.62), z * k); }
    geo.computeVertexNormals(); mesh(geo, paste, 0, 0.22, 0, g);
    const nut = real('#f3ac18', { f: [5, 12, 5], tint: '#bf6d0c', mix: 0.4, bump: 0.006, blot: 0.2, glow: 0.3, gloss: 1.7, wet: 0.2 }, { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
    for (const [x, y, z, a] of [[0, 0.62, -0.02, 0.2], [-0.27, 0.48, 0.2, 0.9], [0.29, 0.47, 0.15, -0.7], [0.08, 0.42, 0.37, 1.7], [-0.16, 0.5, -0.27, -0.3]]) {
      const c = mesh(swell(new THREE.SphereGeometry(0.18, 32, 24), (x, y, z) => 1 + Math.sin(Math.atan2(z, x) * 5) * 0.025 + Math.max(0, y) * 0.35), nut, x, y, z, g); c.scale.set(1.18, 0.85, 0.95); c.rotation.set(0.15, a, 0.1);
    }
    return g;
  },
  kazunoko() {  // plump curved wedges of herring roe under a pinch of bonito flakes
    const g = new THREE.Group(); dish(g, '#a9cdbd', 0.74, 9, { roughness: 0.12 });
    const roe = real('#dc930f', { f: [25, 25, 25], tint: '#ffe06a', mix: 0.75, bump: 0.017, cell: 1, blot: 0.12, glow: 0.28, gloss: 1.4, wet: 0.6 }, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
    for (const [x, y, z, a, tip] of [[-0.24, 0.26, 0.12, 0.4, 0], [0.24, 0.26, 0.08, -0.5, 0], [0, 0.27, -0.26, 1.5, 0], [-0.02, 0.48, 0, -0.1, 0.12]]) {
      const geo = new THREE.SphereGeometry(0.42, 36, 22), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = p.getX(k) / 0.42; p.setXYZ(k, p.getX(k), p.getY(k) * 0.34 * (1 - u * 0.45), p.getZ(k) * 0.5 * (1 - u * 0.55) + u * u * 0.13); }
      geo.computeVertexNormals(); const m = mesh(geo, roe, x, y, z, g); m.rotation.set(0.12, a, tip);
    }
    const flake = real('#d98a5c', { f: [30, 6, 30], tint: '#ffd9b4', mix: 0.6, glow: 0.2, gloss: 0.4 }, { roughness: 0.6, clearcoat: 0.1, side: THREE.DoubleSide });
    for (let i = 0; i < 26; i++) shave(g, flake, 0.17, 0.08, (rnd() - 0.5) * 0.3, 0.62 + rnd() * 0.12, (rnd() - 0.5) * 0.3, 0.9);
    return g;
  },
  konbu() {
    const g = new THREE.Group();
    const weed = real('#12301f', { f: [15, 3, 15], tint: '#3f6236', mix: 0.55, bump: 0.02, blot: 0.3, glow: 0.03, wet: 0.5, gloss: 1.3 }, { roughness: 0.24, clearcoat: 0.95, clearcoatRoughness: 0.12 });
    const tie = real('#dcbc7c', { f: [22, 22, 5], tint: '#f8e6b8', mix: 0.5, bump: 0.01, glow: 0.12 }, { roughness: 0.5 });
    const layers = canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#0c2016'; c.fillRect(0, 0, w, w);
      for (const [width, color] of [[11, '#2c5334'], [3, '#7d9a5a']]) {
        c.strokeStyle = color; c.lineWidth = width; c.beginPath();
        for (let a = 1; a < Math.PI * 11; a += 0.08) { const r = a * 3.55 + Math.sin(a * 2.3) * 2; c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); }
        c.stroke();
      }
      c.fillStyle = '#d9824c'; c.beginPath(); c.arc(w / 2, w / 2, 36, 0, 7); c.fill();
      for (let i = 0; i < 5; i++) { c.strokeStyle = 'rgba(255,214,176,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2 + 46, 22 + i * 13, -2.3, -0.8); c.stroke(); }
    });
    const roll = new THREE.Group(); roll.position.y = 0.45; roll.rotation.z = Math.PI / 2; g.add(roll);
    const geo = new THREE.CylinderGeometry(0.4, 0.4, 1.12, 64, 24), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      if (Math.hypot(x, z) < 0.1) continue;
      const k = 1 - 0.1 * Math.exp(-y * y * 70) + Math.sin(a * 5 + y * 3) * 0.014 + (Math.abs(a) < 0.12 ? 0.05 : 0);  // cinched by the tie; the loose edge of the sheet
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    const end = real('#ffffff', { f: [14, 14, 14], bump: 0.012, glow: 0.03 }, { map: layers, roughness: 0.4 });
    mesh(geo, [weed, end, end], 0, 0, 0, roll);
    const belt = mesh(new THREE.TorusGeometry(0.385, 0.05, 10, 48), tie, 0, 0, 0, roll); belt.rotation.x = Math.PI / 2; belt.scale.z = 2;
    ball(g, tie, 0.1, 0, 0.87, 0, 1.1, 0.75, 0.9);
    for (const s of [-1, 1]) { const m = leafy(g, tie, 0.34, 0.13, s * 0.03, 0.87, 0, s > 0 ? 0.5 : Math.PI + 0.4, 0.05); m.rotation.z = -0.35; }
    return g;
  },
  tai() {  // a whole salt-grilled sea bream on white paper, no eye
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(1.5, 0.08, 0.86), real('#b98a52', { f: [1.6, 14, 22], tint: '#8a5a2c', mix: 0.6, bump: 0.006, glow: 0, gloss: 0.4 }), 0, 0.04, 0, g);
    mesh(new THREE.BoxGeometry(1.34, 0.02, 0.72), lacquer('#fffaf0', { roughness: 0.8, clearcoat: 0 }), 0, 0.09, 0, g);
    const scales = canvasTex(512, 256, (c, w, h) => {
      const b = c.createLinearGradient(0, 0, 0, h);
      b.addColorStop(0, '#a81f1c'); b.addColorStop(0.38, '#e0463a'); b.addColorStop(0.62, '#f58d76'); b.addColorStop(0.8, '#ffe0cf'); b.addColorStop(1, '#fff2e6');
      c.fillStyle = b; c.fillRect(0, 0, w, h);
      for (let y = 40, row = 0; y < h - 20; y += 9, row++) for (let x = (row % 2) * 6; x < w; x += 12) {
        c.strokeStyle = 'rgba(120,16,12,.34)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 6.5, 0.2, Math.PI - 0.2); c.stroke();
        c.strokeStyle = 'rgba(255,222,205,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y - 2, 5.5, 0.4, Math.PI - 0.4); c.stroke();
      }
      toast(c, w, 44, '96,40,10'); toast(c, w, 18, '222,160,84');  // off the grill, with coarse salt
      for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(255,252,244,${0.4 + rnd() * 0.5})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.1, 0, 7); c.fill(); }
    });
    const body = real('#ffffff', { f: [17, 17, 17], bump: 0.01, blot: 0.12, glow: 0.12, gloss: 1.2 }, { map: scales, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, userData: { allGold: true } });
    const fin = real('#d8463a', { f: [4, 24, 4], tint: '#ffa890', mix: 0.65, bump: 0.012, glow: 0.12 }, { roughness: 0.4 });
    const fish = new THREE.Group(); fish.position.set(-0.08, 0.53, 0); fish.scale.setScalar(0.88); fish.rotation.z = 0.12; g.add(fish);
    const geo = new THREE.SphereGeometry(0.55, 56, 36), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {  // a steep forehead, tapering to the tail
      const x = p.getX(i), t = (x / 0.55 + 1) / 2, k = t > 0.55 ? 1 - Math.pow((t - 0.55) / 0.45, 1.5) * 0.45 : 1;
      p.setXYZ(i, x * 1.3, p.getY(i) * 0.84 * k + (t < 0.3 ? (0.3 - t) * -0.18 : 0), p.getZ(i) * 0.48 * k);
    }
    geo.computeVertexNormals(); mesh(geo, body, 0, 0, 0, fish);
    const sheet = (pts, x, y, z, parent = fish) => {
      const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q)));
      return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }), fin, x, y, z - 0.012, parent);
    };
    sheet([[0, -0.1], [0.42, -0.42], [0.31, 0], [0.42, 0.42], [0, 0.1]], 0.63, 0, 0);
    sheet([[-0.4, -0.08], [-0.34, 0.14], [-0.24, 0.1], [-0.14, 0.2], [-0.03, 0.13], [0.08, 0.19], [0.18, 0.1], [0.28, 0.12], [0.44, -0.12]], 0, 0.4, 0);
    sheet([[0, 0], [0.12, -0.2], [0.34, -0.04], [0.3, 0.08]], 0.1, -0.38, 0);
    const lid = real('#e8604e', { f: [12, 12, 12], tint: '#ffc4b0', mix: 0.4, bump: 0.008, glow: 0.08 }, { roughness: 0.3, clearcoat: 0.8 });
    for (const s of [-1, 1]) {
      const gill = mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 28, 2.1), lid, -0.36, -0.02, s * 0.215, fish, false); gill.rotation.set(0, s * 0.25, -1.05);
      const side = ball(fish, fin, 0.2, 0.02, -0.08, s * 0.29, 1.1, 0.5, 0.12); side.rotation.set(0, -s * 0.35, -0.3);
    }
    return g;
  },
  renkon() {
    const g = new THREE.Group();
    const shape = new THREE.Shape(); 
    for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = 0.655 + Math.sin(a * 8 + 0.6) * 0.012 + Math.sin(a * 3) * 0.012; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, h = new THREE.Path();
      h.absellipse(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.15, 0.105 + (i % 3) * 0.012, 0, Math.PI * 2, true, a); shape.holes.push(h);
    }
    const c = new THREE.Path(); c.absarc(0, 0, 0.075, 0, Math.PI * 2, true); shape.holes.push(c);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelSize: 0.028, bevelThickness: 0.028, bevelSegments: 3, curveSegments: 20 });
    const face = real('#eedcb4', { f: [11, 11, 11], tint: '#fff8e4', mix: 0.65, bump: 0.014, cell: 0.25, blot: 0.1, glow: 0.16, gloss: 1.1 }, { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const side = real('#c99e62', { f: [8, 8, 8], tint: '#e8cc94', mix: 0.55, bump: 0.02, blot: 0.2, glow: 0.05 }, { roughness: 0.45, clearcoat: 0.6 });
    mesh(geo, [face, side], 0, 0.52, 0, g).rotation.x = Math.PI / 2;
    mesh(geo, [face, side], 0.08, 0.84, 0.05, g).rotation.set(Math.PI / 2 + 0.18, 0.1, 0.6);
    return g;
  },
  yatsu() {  // peeled, simmered taro with shreds of yuzu
    const g = new THREE.Group(); bowl(g, '#8d8274', '#5a3510');
    const flesh = real('#bd8744', { f: [6, 6, 6], tint: '#e8c48a', mix: 0.55, bump: 0.008, blot: 0.22, glow: 0.18, gloss: 1.4, wet: 0.3 }, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
    for (const [x, y, z, r] of [[-0.27, 0.68, 0.14, 0.27], [0.27, 0.67, 0.1, 0.26], [0, 0.66, -0.27, 0.27], [0.02, 0.9, 0.01, 0.26]]) {
      const c = mesh(pared(r * 0.93, 6, 0.95), flesh, x, y, z, g); c.scale.set(1.08, 0.92, 0.98); c.rotation.set(rnd(), rnd() * 3, rnd());
    }
    const yuzu = real('#ffcb16', { glow: 0.25, gloss: 0.8 }, { roughness: 0.3 });
    for (let i = 0; i < 16; i++) mesh(new THREE.BoxGeometry(0.2, 0.022, 0.022), yuzu, (rnd() - 0.5) * 0.2, 1.15 + rnd() * 0.07, (rnd() - 0.5) * 0.2, g).rotation.set(rnd() - 0.5, rnd() * 3, rnd() - 0.5);
    return g;
  },
  namasu() {  // fine shreds of daikon and carrot piled in a small white bowl
    const g = new THREE.Group(); bowl(g, '#f3e6e0', '#efe6cf');
    const white = real('#f6f0dc', { f: [14, 14, 14], tint: '#ffffff', mix: 0.5, glow: 0.24, gloss: 1.2 }, { roughness: 0.16, clearcoat: 1 }), orange = real('#ee6410', { f: [14, 14, 14], tint: '#ff9a48', mix: 0.5, glow: 0.24, gloss: 1.2 }, { roughness: 0.18, clearcoat: 1 });
    for (let i = 0; i < 150; i++) {
      const a = rnd() * 7, h = rnd(), d = Math.sqrt(rnd()) * 0.46 * (1 - h * 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.55 + h * 0.36, t = rnd() * 7, l = 0.14 + rnd() * 0.08;
      strand(g, i % 3 === 0 ? orange : white, [[x - Math.cos(t) * l, y - 0.04, z - Math.sin(t) * l], [x + Math.sin(t) * 0.06, y + 0.05, z - Math.cos(t) * 0.06], [x + Math.cos(t) * l, y - 0.02, z + Math.sin(t) * l]], 0.017, 5);
    }
    const yuzu = real('#ffcb16', { glow: 0.25, gloss: 0.8 });
    for (let i = 0; i < 6; i++) mesh(new THREE.BoxGeometry(0.16, 0.022, 0.022), yuzu, (rnd() - 0.5) * 0.18, 0.97 + rnd() * 0.04, (rnd() - 0.5) * 0.18, g).rotation.y = rnd() * 3;
    return g;
  },
  kagami() {  // two mochi and a daidai on a wooden 三方, with the red and white paper
    const g = new THREE.Group();
    const hinoki = food('#d9ad70', ['rgba(150,100,50,.35)'], { roughness: 0.5, clearcoat: 0.2 }, { n: 80, paint: (c, w) => { c.strokeStyle = 'rgba(140,90,40,.35)'; c.lineWidth = 2; for (let x = 6; x < w; x += 13) { c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 6, 80, x - 6, 170, x + 2, w); c.stroke(); } } });
    mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.42, 8), hinoki, 0, 0.21, 0, g);
    mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.14, 8), hinoki, 0, 0.49, 0, g);
    mesh(new THREE.CircleGeometry(0.13, 20), mat('#3a2410'), 0, 0.2, 0.463, g).rotation.x = -0.14;
    dress(hinoki, { f: [3, 26, 3], tint: '#a8743a', mix: 0.3, bump: 0.004, glow: 0, gloss: 0.3 });
    const paper = lacquer('#fffdf8', { roughness: 0.8, clearcoat: 0 }), red = lacquer('#d61b14', { roughness: 0.6 });
    mesh(new THREE.BoxGeometry(0.98, 0.02, 0.98), red, 0, 0.565, 0, g).rotation.y = 0.78;
    mesh(new THREE.BoxGeometry(0.9, 0.025, 0.9), paper, 0, 0.575, 0, g).rotation.y = 0.78;
    [[red, 0, 0.44, 0.68], [paper, -0.09, 0.3, 0.69], [red, 0, 0.16, 0.7]].forEach(([m, x, y, z]) => mesh(new THREE.BoxGeometry(0.17, 0.17, 0.02), m, x, y, z, g).rotation.z = Math.PI / 4);
    const rice = mochi();
    mound(g, rice, 0.5, 0.34, 0.58); mound(g, rice, 0.37, 0.3, 0.86);
    mesh(swell(new THREE.SphereGeometry(0.21, 40, 30), (x, y, z) => 1 + Math.sin(Math.atan2(z, x) * 9) * 0.008 - 0.16 * Math.exp(-(x * x + z * z) * 400) * (y > 0 ? 1 : 0)), peel('#ff8206', '#d85800'), 0, 1.3, 0, g).scale.y = 0.86;
    const green = real('#2a6420', LEAF, { roughness: 0.3, clearcoat: 0.8 });
    leafy(g, green, 0.36, 0.19, 0.01, 1.47, 0, 0.3, 0.25); leafy(g, green, 0.28, 0.15, -0.01, 1.47, 0, 2.7, 0.2);
    return g;
  },
  shiruko() {
    const g = new THREE.Group(); bowl(g, '#b01710', '#3a100c', soup('#3a100c', { roughness: 0.16 }));
    const bean = real('#54181a', { f: [12, 12, 12], tint: '#8a3a30', mix: 0.5, bump: 0.01, glow: 0.08, gloss: 1.5 }, { roughness: 0.16, clearcoat: 1 });
    for (let i = 0; i < 58; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 0.58, b = ball(g, bean, 0.05 + rnd() * 0.012, Math.cos(a) * d, 0.545 + rnd() * 0.02, Math.sin(a) * d, 1.25, 0.75, 0.9); b.rotation.y = rnd() * 7; }
    const cake = toasted();
    for (const [x, z, a] of [[-0.2, 0.1, 0.4], [0.22, -0.11, 1.1]]) puffed(g, cake, 0.4, 0.2, 0.36, x, 0.66, z, a);
    return g;
  },
  sakura() {  // 花びら餅: a half-moon of folded mochi, pink showing through, burdock poking out
    const g = new THREE.Group(); dish(g, '#9a1d14', 0.76, 5, { roughness: 0.12 });
    const skin = food('#fbf3ee', ['rgba(255,255,255,.95)'], { roughness: 0.6, clearcoat: 0.25 }, { n: 500, lo: 0.4, hi: 2, paint: (c, w) => { const q = c.createRadialGradient(w * 0.5, w * 0.5, 6, w * 0.5, w * 0.5, w * 0.34); q.addColorStop(0, 'rgba(255,120,160,.75)'); q.addColorStop(1, 'rgba(255,150,180,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); } });
    const moon = new THREE.Shape(); moon.absellipse(0, 0, 0.55, 0.5, 0, Math.PI, false); moon.lineTo(0.55, 0);
    const fold = new THREE.ExtrudeGeometry(moon, { depth: 0.08, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 12, curveSegments: 40 });
    dress(skin, { f: [5, 5, 5], bump: 0.014, blot: 0.04, glow: 0.18, wet: 1, gloss: 0.4 });
    skin.map.repeat.set(0.9, 1.3); skin.map.offset.set(0.5, 0.18);
    mesh(fold, skin, 0, 0.4, 0.18, g).rotation.x = -Math.PI / 2 + 0.05;
    mesh(fold, mochi(), 0, 0.26, 0.22, g).rotation.x = -Math.PI / 2;
    mesh(fold, real('#ff9db8', { f: [3, 3, 3], tint: '#ffd9e2', mix: 0.5, bump: 0.01, glow: 0.25, gloss: 0.6 }), 0, 0.33, 0.2, g).rotation.x = -Math.PI / 2;
    fold.scale(1, 1, 0.6);
    const root = real('#8f6638', { f: [2, 28, 28], tint: '#d0a468', mix: 0.65, bump: 0.012, glow: 0.08, gloss: 0.9 }, { roughness: 0.35 });
    mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.42, 10), root, 0, 0.36, 0.06, g).rotation.z = Math.PI / 2;
    return g;
  },
  oden() {  // an earthen pot full of daikon, eggs, konjac, chikuwa and kelp
    const g = new THREE.Group();
    const clay = food('#4a3020', ['rgba(20,10,5,.5)', 'rgba(150,110,70,.4)'], { roughness: 0.25 }, { n: 500 });
    lathe(g, clay, [[0, 0], [0.45, 0], [0.7, 0.2], [0.76, 0.46], [0.72, 0.52], [0.66, 0.46], [0.62, 0.3], [0, 0.26]]);
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 20, Math.PI), clay, s * 0.75, 0.42, 0, g).rotation.set(-Math.PI / 2, 0, -s * Math.PI / 2);
    mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.04, 40), soup('#a8650f'), 0, 0.38, 0, g);
    const daikon = real('#d9ae62', { f: [9, 3, 9], tint: '#f6dfa8', mix: 0.6, bump: 0.006, blot: 0.12, glow: 0.3, gloss: 1.4, wet: 0.3 }, { roughness: 0.18, clearcoat: 1 });
    for (const [x, z] of [[-0.28, 0.24], [-0.4, -0.12]]) mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.18, 24), daikon, x, 0.48, z, g).rotation.x = 0.15;
    const egg = real('#cf9444', { f: [3, 3, 3], tint: '#eec684', mix: 0.6, bump: 0.002, blot: 0.12, glow: 0.18, gloss: 1.6, wet: 0.1 }, { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 });
    for (const [x, z] of [[0.12, 0.36], [0.33, 0.13]]) mesh(new THREE.SphereGeometry(0.16, 22, 16), egg, x, 0.5, z, g).scale.y = 1.15;
    const konjac = real('#6b655a', { f: [34, 34, 34], tint: '#1d1a16', mix: 0.7, bump: 0.006, cell: 0.4, glow: 0.12, gloss: 0.9, wet: 0.4 }, { roughness: 0.3, clearcoat: 0.7 });
    const tri = new THREE.Shape(); for (let i = 0; i < 3; i++) tri[i ? 'lineTo' : 'moveTo'](Math.cos(i * 2.094) * 0.28, Math.sin(i * 2.094) * 0.28); tri.closePath();
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4 }), konjac, 0.08, 0.6, -0.26, g).rotation.set(-0.95, 0.25, 0.5);
    const toasted = real('#e0b066', { f: [7, 7, 7], tint: '#8a4614', mix: 0.75, bump: 0.02, glow: 0.12, gloss: 1.1, wet: 0.6 }, { roughness: 0.28, clearcoat: 0.9 });
    const chikuwa = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 20, 1, true), toasted, 0.42, 0.52, -0.18, g); chikuwa.rotation.set(1.1, 0, 0.7);
    mesh(new THREE.SphereGeometry(0.17, 18, 12), toasted, -0.02, 0.48, 0.02, g).scale.y = 0.7;
    const kelp = real('#12301f', { f: [15, 3, 15], tint: '#3f6236', mix: 0.5, bump: 0.014, gloss: 1.4 }, { roughness: 0.2, clearcoat: 1 });
    mesh(new THREE.TorusGeometry(0.11, 0.05, 8, 20), kelp, -0.14, 0.56, -0.38, g).rotation.x = 1.2;
    return g;
  },
  tsukimi() {  // 金柑
    const g = new THREE.Group(), skin = peel('#ffa010', '#e87400'), leaf = real('#2a6420', LEAF, { roughness: 0.3, clearcoat: 0.8 });
    for (const [x, y, z] of [[-0.3, 0.35, 0.15], [0.32, 0.35, 0.12], [0, 0.68, -0.14]]) {
      mesh(swell(new THREE.SphereGeometry(0.34, 44, 34), (x, y, z) => 1 - 0.1 * Math.exp(-(x * x + z * z) * 160) * (y > 0 ? 1 : 0)), skin, x, y, z, g).scale.y = 1.12;
      mesh(new THREE.SphereGeometry(0.05, 8, 6), leaf, x, y + 0.39, z, g);
    }
    leafy(g, leaf, 0.5, 0.26, 0.01, 1.08, -0.14, 0.3, 0.3); leafy(g, leaf, 0.38, 0.2, -0.01, 1.08, -0.14, 2.8, 0.25);
    return g;
  },
  ozoni() {
    const g = new THREE.Group(); bowl(g, '#1a0c0a', '#c98a34', soup('#b87e2a'));
    puffed(g, toasted(), 0.5, 0.2, 0.4, -0.16, 0.63, 0.06, 0.5);
    blossom(g, carrot(), 0.17, 0.07, 0.29, 0.56, -0.13, 0.3);
    const cakeSkin = real('#e2486c', { f: [16, 16, 16], tint: '#ff9ab0', mix: 0.3, bump: 0.005, glow: 0.1 }), cake = real('#fbf0e0', { f: [19, 19, 19], bump: 0.006, glow: 0.12 });
    for (const [r, m, d] of [[0.19, cakeSkin, 0.05], [0.16, cake, 0.06]]) {
      const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI, false); s.closePath();
      const q = mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 20 }), m, 0.03, 0.56, -0.37 - d / 2, g); q.rotation.x = -0.5;
    }
    const herb = real('#2f7a2a', LEAF, { roughness: 0.35 });
    for (const a of [-0.5, 0.4, 1.3]) leafy(g, herb, 0.27, 0.17, 0.12, 0.585, 0.3, a, 0.25);
    tube(g, real('#8fb85a', LEAF), [[0.12, 0.585, 0.3], [-0.05, 0.62, 0.4], [-0.22, 0.58, 0.42]], 0.015);
    return g;
  },
  soba() {  // 年越しそば with two big prawn tempura standing up out of the bowl
    const g = new THREE.Group(); bowl(g, '#1c1311', '#5a3010', soup('#3a1a08'));
    const noodle = real('#94714f', { f: [22, 22, 22], tint: '#5a3f2a', mix: 0.4, bump: 0.004, glow: 0.14, gloss: 1.2 }, { roughness: 0.22, clearcoat: 1 });
    for (let i = 0; i < 26; i++) { const t = mesh(new THREE.TorusGeometry(0.12 + rnd() * 0.42, 0.022, 6, 36, 1.6 + rnd() * 2.6), noodle, (rnd() - 0.5) * 0.16, 0.56 + rnd() * 0.05, (rnd() - 0.5) * 0.16, g, false); t.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.16, 0, rnd() * 7); }
    const batter = real('#cd8420', { f: [11, 11, 11], tint: '#ffe08c', mix: 0.75, bump: 0.035, cell: 0.35, blot: 0.2, glow: 0.18, gloss: 0.6, wet: 1 }, { roughness: 0.45, clearcoat: 0.45 }), tail = real('#dd3c12', { f: [18, 18, 18], tint: '#ff9050', mix: 0.4, bump: 0.008, glow: 0.18, gloss: 1.2 }, { roughness: 0.22 });
    for (const [x, z, lean, turn] of [[-0.18, 0.02, 0.62, 0.2], [0.16, -0.08, 0.5, -0.25]]) {
      const one = new THREE.Group(); one.position.set(x, 0.56, z + 0.22); one.rotation.set(-lean, turn, 0); g.add(one);
      for (let i = 0; i < 6; i++) mesh(swell(new THREE.SphereGeometry(0.15 - i * 0.007, 24, 18), (x, y, z) => 1 + Math.sin(x * 70 + i) * Math.sin(y * 62 + 1) * Math.sin(z * 66 + 2) * 0.22 + Math.sin(x * 31 + z * 37) * 0.06), batter, (rnd() - 0.5) * 0.05, 0.08 + i * 0.13, (rnd() - 0.5) * 0.05, one).rotation.set(rnd() * 3, rnd() * 3, 0);
      for (const s of [-1, 1]) { const f = mesh(new THREE.ConeGeometry(0.075, 0.28, 8), tail, s * 0.07, 0.98, 0, one); f.rotation.z = -s * 0.5; f.scale.z = 0.25; }
    }
    const pepper = mesh(new THREE.CapsuleGeometry(0.065, 0.5, 6, 12), real('#3f8a1e', LEAF, { roughness: 0.2, clearcoat: 1 }), 0.34, 0.66, 0.16, g); pepper.rotation.set(1.2, 0, -0.5);
    return g;
  },
  nanakusa() {  // white rice porridge heaped up, flecked with chopped greens
    const g = new THREE.Group(); bowl(g, '#2a1a14', '#f1f0e2', real('#efe9d8', { f: [9, 9, 9], tint: '#ffffff', mix: 0.6, bump: 0.02, blot: 0.04, glow: 0.14, gloss: 1.2 }, { roughness: 0.2, clearcoat: 1 }));
    const rice = real('#f3edda', { f: [8, 8, 8], tint: '#ffffff', mix: 0.5, blot: 0.04, glow: 0.2, gloss: 1.2 }, { roughness: 0.24, clearcoat: 1 });
    heap(230, 0.58, 0.14, (x, y, z) => { const r = mesh(new THREE.SphereGeometry(0.046, 9, 7), rice, x, y + 0.55, z, g, false); r.scale.set(1.5, 0.8, 0.9); r.rotation.set(rnd() * 0.6, rnd() * 3, rnd() * 0.6); });
    const green = ['#3f9a2c', '#86c844'].map(c => real(c, LEAF, { roughness: 0.3, clearcoat: 0.9 }));
    for (let i = 0; i < 40; i++) { const a = rnd() * 7, d = Math.sqrt(rnd()) * 0.5; leafy(g, green[i % 2], 0.13 + rnd() * 0.1, 0.07 + rnd() * 0.05, Math.cos(a) * d, 0.69 + (0.5 - d) * 0.14, Math.sin(a) * d, rnd() * 7, 0.4); }
    return g;
  },
  mikan() {
    const g = new THREE.Group();
    mesh(swell(new THREE.SphereGeometry(0.62, 60, 44), (x, y, z) => 1 + Math.sin(Math.atan2(z, x) * 10) * 0.007 - 0.13 * Math.exp(-(x * x + z * z) * 45) * (y > 0 ? 1 : 0.6)), peel('#ff860c', '#d85800'), 0, 0.5, 0, g).scale.y = 0.8;
    const stem = real('#4f6a22', LEAF);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = ball(g, stem, 0.06, Math.cos(a) * 0.055, 0.945, Math.sin(a) * 0.055, 1.35, 0.4, 0.7); s.rotation.y = -a; }
    mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.13, 8), stem, 0, 0.99, 0, g);
    const leaf = real('#2a6420', LEAF, { roughness: 0.32, clearcoat: 0.8 });
    leafy(g, leaf, 0.62, 0.32, 0.01, 0.99, 0, 0.25, 0.22); leafy(g, leaf, 0.42, 0.23, -0.01, 0.98, 0, 2.5, 0.15);
    return g;
  },
  kuwai() {  // 六方むき: six-sided cream bulbs, each with its sprout standing up
    const g = new THREE.Group(); dish(g, '#dfe6ee', 0.76, 40, { roughness: 0.1 });
    mesh(new THREE.TorusGeometry(0.66, 0.025, 8, 48), lacquer('#26457e'), 0, 0.17, 0, g).rotation.x = Math.PI / 2;
    const flesh = real('#dfb258', { f: [5, 8, 5], tint: '#fbe6ae', mix: 0.55, bump: 0.005, blot: 0.12, glow: 0.24, gloss: 1.4, wet: 0.2 }, { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07 }), bud = real('#b98f3c', { f: [20, 5, 20], tint: '#6f7a2a', mix: 0.5, bump: 0.008, glow: 0.14, gloss: 0.9 }, { roughness: 0.3 });
    for (const [x, z, k] of [[-0.3, 0.16, 1], [0.3, 0.14, 0.95], [0, -0.27, 1.05]]) {
      mesh(pared(0.245 * k, 6, 1.02, 22), flesh, x, 0.4, z, g).scale.y = 1.08;
      strand(g, bud, [[x, 0.66, z], [x + x * 0.1, 0.86, z], [x + x * 0.35, 1.0, z + z * 0.2]], 0.052);
      mesh(new THREE.SphereGeometry(0.062, 8, 6), bud, x + x * 0.35, 1.0, z + z * 0.2, g);
    }
    return g;
  },
  chorogi() {  // a heap of bright red, ridged little spirals
    const g = new THREE.Group(); dish(g, '#f6f2e8', 0.74);
    const red = real('#c00c1c', { f: [12, 12, 12], tint: '#ff5a50', mix: 0.35, bump: 0.005, blot: 0.2, glow: 0.24, gloss: 1.5, wet: 0.3 }, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 });
    heap(17, 0.45, 0.42, (x, y, z) => {
      const one = new THREE.Group(); one.position.set(x, y + 0.18, z); one.rotation.set(Math.PI / 2 + (rnd() - 0.5) * 0.9, 0, rnd() * 7); g.add(one);
      [0.07, 0.105, 0.125, 0.115, 0.092, 0.068, 0.045].forEach((r, i) => mesh(new THREE.SphereGeometry(r, 16, 12), red, Math.sin(i * 1.3) * 0.012, (i - 3) * 0.072, 0, one).scale.y = 0.55);
    });
    return g;
  },
  nishiki() {  // two cut pieces: crumbled yolk on top of white
    const g = new THREE.Group(); dish(g, '#211a18', 0.76, 4);
    const yolk = real('#e99a0c', { f: [17, 17, 17], tint: '#ffd658', mix: 0.8, bump: 0.035, cell: 0.8, blot: 0.12, glow: 0.24, gloss: 0.35, wet: 1 }, { roughness: 0.65, clearcoat: 0.2 });
    const white = real('#f1e8d2', { f: [15, 15, 15], tint: '#ffffff', mix: 0.7, bump: 0.025, cell: 0.7, blot: 0.04, glow: 0.18, gloss: 0.5, wet: 1 }, { roughness: 0.5, clearcoat: 0.35 });
    for (const [x, z, a] of [[-0.27, 0.1, 0.25], [0.27, -0.1, 0.1]]) {
      const piece = new THREE.Group(); piece.position.set(x, 0, z); piece.rotation.y = a; g.add(piece);
      slab(piece, white, 0.46, 0.24, 0.64, 0, 0.25, 0, 0); slab(piece, yolk, 0.46, 0.24, 0.64, 0, 0.49, 0, 0);
      for (let i = 0; i < 170; i++) mesh(new THREE.IcosahedronGeometry(0.016 + rnd() * 0.02, 1), yolk, (rnd() - 0.5) * 0.42, 0.615, (rnd() - 0.5) * 0.6, piece, false);
    }
    return g;
  },
  hamaguri() {  // steamed open, plump meat inside
    const g = new THREE.Group();
    const grain = canvasTex(512, 256, (c, w, h) => {
      const b = c.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#7a5440'); b.addColorStop(0.35, '#c8a88c'); b.addColorStop(1, '#efdcc4');
      c.fillStyle = b; c.fillRect(0, 0, w, h);
      for (let y = 4; y < h; y += 5 + rnd() * 7) { c.strokeStyle = `rgba(${rnd() < 0.7 ? '96,58,40' : '255,244,226'},${0.15 + rnd() * 0.45})`; c.lineWidth = 0.8 + rnd() * 3; c.beginPath(); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / w * Math.PI * 4) * 2); c.stroke(); }
      for (let i = 0; i < 5; i++) { const x = w * (0.05 + i * 0.2), r = c.createLinearGradient(x, 0, x + 60, 0); r.addColorStop(0, 'rgba(90,50,40,0)'); r.addColorStop(0.5, 'rgba(90,50,40,.4)'); r.addColorStop(1, 'rgba(90,50,40,0)'); c.fillStyle = r; c.fillRect(x, 0, 60, h); }
    });
    const shell = real('#ffffff', { f: [8, 24, 8], bump: 0.006, blot: 0.15, glow: 0.03 }, { map: grain, side: THREE.DoubleSide, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
    const dome = (from, y, h, into = g) => {
      const geo = new THREE.SphereGeometry(0.66, 56, 40, 0, Math.PI * 2, from, Math.PI / 2), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), v = p.getY(i) / 0.66, z = p.getZ(i), k = 1 + Math.sin(Math.acos(Math.min(1, Math.abs(v))) * 44) * 0.008;  // growth ridges
        p.setXYZ(i, x * k * 1.1, v * 0.66 * h, z * k * (z < 0 ? 0.8 : 1.02) - Math.abs(v) * Math.abs(v) * 0.22);  // the hinge sits towards the back
      }
      geo.computeVertexNormals(); mesh(geo, shell, 0, y, into === g ? 0 : 0.44, into);
    };
    dome(Math.PI / 2, 0.3, 0.4);
    const lid = new THREE.Group(); lid.position.set(0, 0.32, -0.42); lid.rotation.x = -1.3; g.add(lid);
    dome(0, 0, 0.62, lid);
    const pearl = real('#fbeee2', { f: [3, 3, 3], tint: '#efc8dc', mix: 0.45, blot: 0.1, glow: 0.3, gloss: 1.3 }, { roughness: 0.14, clearcoat: 1, side: THREE.DoubleSide });
    mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 48), pearl, 0, 0.29, 0.06, g).scale.set(1.08, 1, 0.88);
    mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 48), pearl, 0, 0.0, 0.5, lid).scale.set(1.08, 1, 0.88);
    const meat = real('#eda766', { f: [7, 7, 7], tint: '#ffe0b4', mix: 0.6, bump: 0.012, blot: 0.2, glow: 0.3, gloss: 1.7, wet: 0.4 }, { roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
    mesh(swell(new THREE.SphereGeometry(0.4, 48, 32), (x, y, z) => 1 + Math.sin(x * 11 + z * 5) * 0.05 + Math.sin(z * 13) * 0.05), meat, 0.02, 0.36, 0.12, g).scale.set(1.12, 0.48, 0.82);
    const frill = [], n = 48; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = 0.47 + Math.sin(a * 14) * 0.025; frill.push(V(Math.cos(a) * r * 1.1, 0.34 + Math.cos(a * 14) * 0.022, 0.09 + Math.sin(a) * r * 0.86)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frill, true), 160, 0.05, 8, true), real('#c98a50', { f: [12, 12, 12], tint: '#f6d2a0', mix: 0.5, bump: 0.01, glow: 0.2, gloss: 1.4 }, { roughness: 0.2, clearcoat: 1 }), 0, 0, 0, g);
    leafy(g, real('#3f8a2a', LEAF), 0.24, 0.13, 0.02, 0.56, 0.16, 0.6, 0.3); leafy(g, real('#3f8a2a', LEAF), 0.2, 0.11, 0.03, 0.56, 0.16, 2.4, 0.3);
    return g;
  },
  buri() {  // two teriyaki fillets on a bamboo leaf, with a slice of lotus root
    const g = new THREE.Group(); dish(g, '#f1ece0', 0.76, 4);
    const bamboo = mesh(new THREE.SphereGeometry(0.62, 24, 10), real('#2f6e22', LEAF, { roughness: 0.3 }), 0, 0.17, 0, g); bamboo.scale.set(1.15, 0.03, 0.5); bamboo.rotation.y = 0.5;
    const glaze = real('#7d3209', { f: [13, 5, 5], tint: '#c06a1c', mix: 0.5, bump: 0.02, blot: 0.35, glow: 0.12, gloss: 1.8, wet: 0.3 }, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
    const skin = real('#59626a', { f: [16, 16, 16], tint: '#c9d0cf', mix: 0.5, bump: 0.01, cell: 0.4, gloss: 1.3 }, { metalness: 0.4, roughness: 0.24 });
    const s = new THREE.Shape(); s.moveTo(-0.46, -0.16); s.bezierCurveTo(-0.3, 0.24, 0.2, 0.3, 0.46, 0.12); s.bezierCurveTo(0.44, -0.08, 0.3, -0.18, 0.1, -0.2); s.lineTo(-0.46, -0.16);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 24 });
    for (const [x, y, z, a] of [[-0.12, 0.25, -0.12, 0.3], [0.1, 0.36, 0.16, -0.15]]) {
      const one = new THREE.Group(); one.position.set(x, y, z); one.rotation.y = a; g.add(one);
      mesh(geo, glaze, 0, 0, 0, one).rotation.x = -Math.PI / 2;
      strand(one, skin, [[-0.46, 0.07, 0.16], [-0.2, 0.08, -0.16], [0.15, 0.08, -0.25], [0.46, 0.07, -0.12]], 0.045, 8);
    }
    const hole = new THREE.Shape(); hole.absarc(0, 0, 0.19, 0, Math.PI * 2);
    for (let i = 0; i < 6; i++) { const h = new THREE.Path(); h.absarc(Math.cos(i * 1.047) * 0.11, Math.sin(i * 1.047) * 0.11, 0.038, 0, Math.PI * 2, true); hole.holes.push(h); }
    mesh(new THREE.ExtrudeGeometry(hole, { depth: 0.06, bevelEnabled: false, curveSegments: 20 }), real('#ecd6a6', { f: [11, 11, 11], tint: '#fff8e4', mix: 0.6, bump: 0.01, glow: 0.18, gloss: 1.1 }), 0.46, 0.34, -0.28, g).rotation.set(-1.2, 0.2, 0);
    const seed = real('#f3e2b4', { glow: 0.12 });
    for (let i = 0; i < 22; i++) { const t = mesh(new THREE.SphereGeometry(0.018, 8, 6), seed, 0.1 + (rnd() - 0.5) * 0.6, 0.585, 0.12 + (rnd() - 0.5) * 0.22, g, false); t.scale.set(1.7, 0.6, 1); t.rotation.y = rnd() * 7; }
    return g;
  },
  awabi() {  // sliced abalone fanned out in its pearly shell
    const g = new THREE.Group();
    const pearl = food('#c9d2cc', ['rgba(170,210,230,.6)', 'rgba(240,190,220,.55)', 'rgba(255,255,255,.7)'], { roughness: 0.1, metalness: 0.45 }, { n: 500, lo: 3, hi: 12 });
    const crust = food('#6a4a36', ['rgba(30,20,12,.6)', 'rgba(170,150,120,.5)'], { roughness: 0.5 }, { n: 500 });
    lathe(g, crust, [[0, 0], [0.4, 0.02], [0.66, 0.14], [0.74, 0.26]]).scale.set(1.08, 1, 0.86);
    lathe(g, pearl, [[0.74, 0.26], [0.68, 0.27], [0.55, 0.18], [0.3, 0.12], [0, 0.1]]).scale.set(1.08, 1, 0.86);
    dress(pearl, { f: [3, 5, 3], tint: '#9fd0d8', mix: 0.35, blot: 0.2, gloss: 1.4 }); dress(crust, { f: [9, 14, 9], tint: '#a08a6a', mix: 0.5, bump: 0.03, glow: 0, gloss: 0.4 });
    const meat = real('#c58336', { f: [6, 6, 6], tint: '#f4d08c', mix: 0.6, bump: 0.007, blot: 0.2, glow: 0.24, gloss: 1.7, wet: 0.3 }, { roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }), dark = real('#5a3216', { f: [15, 15, 15], tint: '#a8743c', mix: 0.5, bump: 0.02, cell: 0.4, glow: 0.08, gloss: 1.3 }, { roughness: 0.22, clearcoat: 1 });
    for (let i = 0; i < 5; i++) {
      const one = new THREE.Group(); one.position.set(-0.38 + i * 0.19, 0.34, -0.02 + Math.abs(i - 2) * 0.03); one.rotation.set(0, (i - 2) * -0.14, -0.55); g.add(one);
      mesh(new THREE.SphereGeometry(0.3, 28, 18), meat, 0, 0, 0, one).scale.set(0.3, 0.72, 1.15);
      mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32, Math.PI), dark, 0, 0, 0, one).rotation.set(0, Math.PI / 2, 0);
      one.children[1].scale.set(1.15, 0.75, 1);
    }
    leaf(g, 0.5, 0.34, 0.36, 0.2, 0.2);
    const petal = real('#d86ab0', { glow: 0.25 });
    for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.045, 8, 6), petal, 0.38 + Math.cos(i * 1.26) * 0.06, 0.4, 0.38 + Math.sin(i * 1.26) * 0.06, g).scale.y = 0.4;
    return g;
  },
  ehou() {  // a fat roll with the fillings showing at both ends
    const g = new THREE.Group(), roll = new THREE.Group(); roll.position.y = 0.42; roll.rotation.y = -0.95; g.add(roll);
    const nori = real('#0d1a12', { f: [16, 16, 16], tint: '#36573a', mix: 0.5, bump: 0.014, blot: 0.3, glow: 0.03, gloss: 0.8, wet: 1 }, { roughness: 0.42, clearcoat: 0.6 });
    const cut = real('#f3ecda', { f: [15, 15, 15], tint: '#ffffff', mix: 0.6, bump: 0.035, cell: 0.9, blot: 0.04, glow: 0.18, gloss: 0.8, wet: 1 }, { roughness: 0.35, clearcoat: 0.7 });
    const body = mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 40), [nori, cut, cut], 0, 0, 0, roll); body.rotation.z = Math.PI / 2;
    const grain = real('#f6f0e0', { tint: '#ffffff', glow: 0.2, gloss: 1 }, { roughness: 0.28, clearcoat: 1 });
    const stuff = [['#f0b41c', -0.075, 0.08, 0.1, 0.08, 0.3, 0.55], ['#4f9a34', 0.1, 0.055, 0.08, 0.08, 0, 0.2], ['#6a3414', -0.09, -0.08, 0.095, 0.06, -0.4, 0.4], ['#e2546a', 0.045, -0.11, 0.075, 0.06, 0.2, 0.5], ['#d07a16', 0.135, -0.055, 0.045, 0.07, 0.6, 0.4]]
      .map(([c, y, z, a, b, t, m]) => [real(c, { f: [12, 12, 12], tint: '#ffe6a8', mix: m * 0.7, bump: 0.012, blot: 0.15, glow: 0.22, gloss: 1.3 }, { roughness: 0.24, clearcoat: 1 }), y, z, a, b, t]);
    for (const s of [-1, 1]) {  // both cut ends: loose grains, and the fillings standing a little proud
      for (let i = 0; i < 90; i++) { const a = rnd() * 7, d = 0.2 + Math.sqrt(rnd()) * 0.19, m = mesh(new THREE.SphereGeometry(0.026, 8, 6), grain, s * 0.652, Math.cos(a) * d, Math.sin(a) * d, roll, false); m.scale.set(0.8, 1.6, 0.9); m.rotation.x = rnd() * 7; }
      for (const [m, y, z, a, b, t] of stuff) { const f = mesh(new THREE.SphereGeometry(1, 22, 16), m, s * 0.65, y, z, roll, false); f.scale.set(0.035, a, b); f.rotation.x = t; }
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
    g.position.set(b.x, b.state === 'rampage' ? b.hop : 0, b.z);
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
    body.rotation.z = flip * Math.PI;
    if (down) {  // beaten: it goes flying out of the box, tumbling, the way the last blow sent it
      const t = 2.2 - b.t, d = Math.hypot(b.kx, b.kz), dx = d ? b.kx / d : 0.6, dz = d ? b.kz / d : -0.8;
      g.position.set(b.x + dx * t * 7, Math.max(0, t * 15 - t * t * 4.5), b.z + dz * t * 7);
      body.position.y = 1.2; body.rotation.z = t * 11; body.rotation.x = t * 7;
    }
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
  // phones start light: the food's shader is costly per pixel, so fewer pixels, lamps and effects
  const phone = PHONE;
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
  const roomFrom = scene.children.length;  // everything added from here to the lanterns' glow is the room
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
    const glow = new THREE.PointLight('#ff6a2a', 55, 16, 1.8); glow.position.set(x, 5, -8); if (!phone) scene.add(glow);
  }

  // father, mother, grandmother, grandfather and the little one
  const people = [
    relative({ kimono: '#1f2a4a', obi: '#8a8272', hair: '#0d0806', at: [-4.9, -7.9], size: 1.2, man: true, glasses: true, pattern: 'stripe', tone: '#d99a72' }),
    relative({ kimono: '#7a2030', obi: '#d6a94f', hair: '#1a0c06', at: [4.9, -7.9], size: 1.12, bun: true, pattern: 'camellia', tone: '#edb698' }),
    relative({ kimono: '#4a3a52', obi: '#8c7a5a', hair: '#b9b4ac', at: [0, -9], size: 1.05, bun: true, old: true, pattern: 'komon', tone: '#dfa988' }),
    relative({ kimono: '#2a3324', obi: '#6a6458', hair: '#8a857e', at: [-7.9, -1.6], size: 1.1, man: true, balding: true, old: true, pattern: 'tsumugi', tone: '#d39a76' }),
    relative({ kimono: '#d0562a', obi: '#f0c048', hair: '#140b08', at: [7.4, -1], size: 0.85, tails: true, child: true, pattern: 'blossom', tone: '#f2bd9e' }),
  ];
  for (const p of people) scene.add(p);

  // the view changes as your winning run grows: the parlour, then fireworks, Mt Fuji at sunrise, outer space
  const room = scene.children.slice(roomFrom).filter(o => !people.includes(o) && o !== juBox);
  const backdrops = makeBackdrops(scene);
  let shown = 0;
  function scenery(n) {
    if (n === shown) return;
    shown = n;
    for (const o of room) o.visible = !n;
    backdrops.show(n);
    scene.fog.density = n ? 0 : 0.011;
  }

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
    count = Math.ceil(count / 2);  // fewer sparks, so the dishes can be seen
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
    scene.add(o); effects.push({ o, t: 0, life, grow, peak: geo === pillarGeo ? 0.14 : geo === ballGeo ? 0.35 : 0.3 });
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
  // 小判の雨: oval gold coins tumbling down
  const coinMat = new THREE.MeshStandardMaterial({ color: '#c8860c', metalness: 0.25, roughness: 0.7, emissive: '#2a1800', envMapIntensity: 0.2 }), coinGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.11, 24), coins = [];
  const coinLine = new THREE.MeshBasicMaterial({ color: '#4a2c00' });
  const setCoins = list => {
    while (coins.length < list.length) { const o = new THREE.Mesh(coinGeo, coinMat); o.scale.z = 1.35;
      for (const r of [0.45, 0.28]) { const line = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 6, 32), coinLine); line.rotation.x = Math.PI / 2; line.position.y = 0.06; o.add(line); } scene.add(o); coins.push(o); }
    coins.forEach((o, i) => { o.visible = i < list.length; if (o.visible) { const c = list[i]; o.position.set(c.x, 0.25 + Math.max(0, c.t) * 7, c.z); o.rotation.set(c.t * 9, c.t * 4, 0.3); } });
  };

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 140);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 0.86);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  let dist = 28;
  const MATCH_ELEV = 0.98;
  let level = phone ? 3 : 0, slowFrames = 0, frames = 0, last = 0;
  bloom.enabled = level < 1; renderer.shadowMap.enabled = key.castShadow = level < 2;
  // every second or so, drop quality if many frames came in late
  function watchSpeed() {
    const now = performance.now(), gap = now - last; last = now;
    if (gap > 250 || level >= (phone ? 4 : 2)) return;
    frames++; if (gap > 22) slowFrames++;
    if (frames < 60) return;
    if (slowFrames > 20) { level++; bloom.enabled = false; renderer.shadowMap.enabled = key.castShadow = level < 2; resize(); }
    frames = slowFrames = 0;
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, [1.2, 1, 0.85, 0.75, 0.65][level]);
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
    if (served) { scene.remove(served); dispose(served); served = null; steam.length = 0; }
    if (!kind) return;
    served = new THREE.Group(); served.position.y = PLATE_Y; scene.add(served);
    const china = lacquer('#f4efe2', { roughness: 0.25 }), rim = lacquer('#1d3a78'), gold = mat('#d6a94f', { metalness: 1, roughness: 0.3 });
    mesh(new THREE.CylinderGeometry(1.45, 1.05, 0.16, 64), china, 0, -0.08, 0, served);
    for (const [r, t, m] of [[1.43, 0.045, gold], [1.24, 0.03, rim], [1.14, 0.012, rim]]) mesh(new THREE.TorusGeometry(r, t, 8, 72), m, 0, 0.01, 0, served).rotation.x = Math.PI / 2;
    const cloth = mesh(new THREE.BoxGeometry(80, 0.1, 80), lacquer('#2a0c08', { roughness: 1, clearcoat: 0, envMapIntensity: 0.3 }), 0, -0.24, 0, served); cloth.receiveShadow = true;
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
    // picking a dish: come in close on your own, with the box and the family behind it
    const hero = view.hero;
    const elev = hero ? 0.2 : view.title ? 0.42 : behind ? 0.6 : playing ? MATCH_ELEV : 0.68;
    if (hero) {  // lifts the dish above the panel; on a PC the panel is on the right, so move the dish left
      const side = camera.aspect > 1.1 && document.body.classList.contains('pc');
      camera.setViewOffset(1000 * camera.aspect, 1000, side ? 180 : 0, side ? 20 : 140, 1000 * camera.aspect, 1000);
    } else if (camera.view?.enabled) camera.clearViewOffset();
    const yaw = view.title ? (view.still ? 0 : Math.sin(time * 0.22) * 0.34) : behind ? (behind.x / HALF) * 0.55 : 0;
    // far enough that the near edge of the box still fits across a narrow screen
    const wide = camera.aspect > 1.1, half = HALF + 0.2, fit = Math.max(wide ? 17.5 : 19.5, half / (Math.tan(THREE.MathUtils.degToRad(22.5)) * camera.aspect) + half * Math.cos(MATCH_ELEV));
    const away = hero ? dist * 0.48 : behind ? dist * (wide ? 0.62 : 0.72) : playing ? fit : dist * (view.title ? (wide ? 0.8 : 0.92) : view.focus ? 0.55 : 1);
    focus.set(0, 0.4, -1.2);
    if (hero) focus.set(hero.x, 1.1, hero.z);
    else if (behind) focus.set(behind.x * 0.6, 0.2, behind.z * 0.55 - 0.5);
    else if (playing) focus.set(0, 0, wide ? 1.3 : 0.9);  // sits a little high, clear of the stick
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
    backdrops.tick(dt, time, camera);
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
      u.mouth.scale.set(view.excited ? 1.2 : 1, view.excited ? 5 : 1, 1);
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
    if (view.calm) last = performance.now(); else watchSpeed();  // menus are drawn at half rate on purpose
    if (phone) renderer.render(scene, camera); else composer.render();  // phones skip the extra full-screen passes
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

  return { slow: () => phone && level >= 4, scenery, heading, nameTag, props, quake: () => { jolted = 0; }, mochi, fx, setShots, setCoins, scene, resize, update, burst, pick, serve, boss: iseebi.show, plate, dangers, arrow, shake: s => { shake = Math.max(shake, s); } };
}

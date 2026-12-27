// The picture shown after a won raid: the lobster served on a blue-and-white plate with
// cypress sprigs. Drawn once with its own studio lighting, then kept as an image.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { makeLobster } from './lobster.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const R = 3.25;  // plate radius

function plateTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), m = S / 2;
  g.fillStyle = '#e9eef0'; g.fillRect(0, 0, S, S);
  const circle = (r, w, style) => { g.beginPath(); g.arc(m, m, r, 0, 7); g.lineWidth = w; g.strokeStyle = style; g.stroke(); };
  circle(m - 8, 7, '#5274a6'); circle(m - 92, 5, '#5274a6'); circle(m - 108, 2, '#7b98c0');
  for (let i = 0; i < 30; i++) {  // brushed ovals around the rim
    g.save(); g.translate(m, m); g.rotate(i / 30 * Math.PI * 2); g.translate(0, -(m - 50));
    g.strokeStyle = 'rgba(62,100,156,.8)'; g.lineWidth = 11;
    g.beginPath(); g.ellipse(0, 0, 19, 25, 0, 0, 7); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(30, -22); g.quadraticCurveTo(44, 0, 30, 22); g.stroke();
    g.restore();
  }
  for (const a of [0.35, 1.75, 3.5, 5]) {  // small vines inside
    g.save(); g.translate(m + Math.cos(a) * 270, m + Math.sin(a) * 270); g.rotate(a);
    g.strokeStyle = g.fillStyle = 'rgba(70,108,162,.75)'; g.lineWidth = 4;
    g.beginPath(); g.arc(0, 0, 70, 0.3, 4.6); g.stroke();
    for (let t = 0.5; t < 4.6; t += 0.4) for (const s of [-1, 1]) {
      g.beginPath(); g.ellipse(Math.cos(t) * (70 + s * 13), Math.sin(t) * (70 + s * 13), 13, 5, t + s * 0.9, 0, 7); g.fill();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// one flat sprig of cypress: a stem, side twigs and their scale-like leaves
function sprig(leaves, x, z, angle, length, y, rand) {
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  const put = (px, pz, dir, len, wide, height) => {
    if (leaves.count >= leaves.userData.max) return;
    dummy.position.set(px, height, pz); dummy.rotation.set((rand() - 0.5) * 0.3, dir, (rand() - 0.5) * 0.5);
    dummy.scale.set(wide, wide * 0.55, len); dummy.updateMatrix(); leaves.setMatrixAt(leaves.count, dummy.matrix);
    leaves.setColorAt(leaves.count, colour.set(['#143a1b', '#1f4c25', '#2d5e2b', '#0f2a15'][rand() * 4 | 0]));
    leaves.count++;
  };
  const branch = (bx, bz, a, len, depth, h) => {
    const n = Math.max(3, Math.round(len / 0.085));
    for (let i = 0; i < n; i++) {
      const t = i / n, px = bx + Math.sin(a) * len * t, pz = bz + Math.cos(a) * len * t;
      put(px, pz, a, 0.085, 0.032 * (1 - t * 0.4), h + t * 0.06);
      if (depth && i > 1 && i % 2 === 0) for (const s of [-1, 1]) branch(px, pz, a + s * (0.65 + rand() * 0.2), len * 0.42 * (1 - t * 0.7), depth - 1, h + 0.008 * s);
    }
  };
  branch(x, z, angle, length, 2, y);
}

function build(scene) {
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const china = new THREE.MeshPhysicalMaterial({ color: '#e4eaec', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 });
  add(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#100d0c', roughness: 0.7 }), 0, -0.34, 0).rotation.x = -Math.PI / 2;
  const profile = [[0, -0.3], [R * 0.66, -0.3], [R * 0.95, -0.02], [R, 0.09], [R * 0.975, 0.11], [R * 0.82, 0.0], [R * 0.8, -0.01]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(profile, 128), china);
  // the painted face of the plate, dished like the rim under it
  const face = new THREE.RingGeometry(0.001, R * 0.985, 128, 24), p = face.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i)) / R;
    p.setZ(i, r < 0.82 ? 0.004 : THREE.MathUtils.lerp(0.004, 0.118, Math.min(1, (r - 0.82) / 0.155)));
  }
  face.computeVertexNormals();
  add(face, new THREE.MeshPhysicalMaterial({ map: plateTexture(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 }), 0, 0.004, 0).rotation.x = -Math.PI / 2;

  let seed = 11; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const scale = new THREE.SphereGeometry(1, 7, 5);
  const leaves = new THREE.InstancedMesh(scale, new THREE.MeshPhysicalMaterial({ roughness: 0.6, clearcoat: 0.25 }), 6000);
  leaves.userData.max = 6000; leaves.count = 0; leaves.castShadow = leaves.receiveShadow = true; scene.add(leaves);
  for (const [x, z, a, len] of [
    [-0.3, -0.4, -2.2, 2.4], [-0.4, -0.3, -1.65, 2.3], [0.1, -0.6, -2.85, 2.1], [0.6, -0.5, 2.75, 2.4],
    [0.3, 0.2, 1.35, 2.5], [0, 0.4, 0.9, 2.5], [1.0, -0.6, 2.2, 1.9], [-0.6, 0, -1.2, 2.0],
  ]) sprig(leaves, x, z, a, len, 0.05 + rand() * 0.05, rand);

  // the lobster lies across the plate, head to the front left
  const { body } = makeLobster({ plated: true });
  body.scale.setScalar(1.12); body.rotation.y = -1.08; body.position.set(-0.05, 0.06, 0.22);
  scene.add(body);
}

let cached = null;
export function renderFeast() {
  if (cached) return cached;
  const W = 1200, H = 960;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0a09');
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture; scene.environmentIntensity = 0.35;
  const key = new THREE.DirectionalLight('#fff1dc', 2.6); key.position.set(-4, 8, 3.5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -5; key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight('#ffd0a8', 1.1); rim.position.set(5, 4, -5);
  scene.add(key, rim);
  build(scene);
  const camera = new THREE.PerspectiveCamera(25, W / H, 0.1, 60);
  camera.position.set(0, 8.4, 9.6); camera.lookAt(V(0, 0.25, 0.05));
  renderer.render(scene, camera);
  cached = renderer.domElement.toDataURL('image/jpeg', 0.92);
  // hand the graphics memory back to the game
  scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
  return cached;
}

// The four scenes of the capsule toy, seen through your own eyes.
// createShow(el, scene, dish) gives { set(step, amount), strike(), finish(), dispose() }.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { hand, place } from './hands.js';
import { makeFighter, FONT } from './scene.js';

const tex = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const rnd = (a, b) => a + Math.random() * (b - a);
const wood = (base, line, repeat = 1) => {
  const t = tex(512, 512, (g, w) => {
    g.fillStyle = base; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 260; i++) {
      const x = rnd(0, w); g.strokeStyle = line; g.globalAlpha = rnd(0.08, 0.4); g.lineWidth = rnd(0.5, 3);
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-14, 14), w * 0.3, x + rnd(-14, 14), w * 0.7, x + rnd(-6, 6), w); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); return t;
};
const plainDish = (dish) => { const f = makeFighter(dish.kind, false, dish.gold); f.children.slice(1).forEach((c) => { c.visible = false; }); return f; };
const std = (o) => new THREE.MeshStandardMaterial(o);
const lacquer = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, ...o });
const gold = std({ color: '#d9ac52', metalness: 1, roughness: 0.28 });
function mesh(geo, material, x, y, z, parent) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const box = (w, h, d, material, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
const cyl = (ra, rb, h, material, x, y, z, parent, seg = 32) => mesh(new THREE.CylinderGeometry(ra, rb, h, seg), material, x, y, z, parent);
const glowTex = () => tex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const soft = (color, size, opacity, parent) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity, depthWrite: false }));
  s.scale.setScalar(size); parent.add(s); return s;
};
function snow(scene, n, area) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([rnd(-area, area), rnd(-2, 9), rnd(-area, 3)], i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 0.07, map: glowTex(), transparent: true, depthWrite: false }));
  scene.add(flakes);
  return dt => { for (let i = 0; i < n; i++) { p[i * 3 + 1] -= dt * 0.5; if (p[i * 3 + 1] < -2) p[i * 3 + 1] = 9; } g.attributes.position.needsUpdate = true; };
}
const lights = (scene, { sky = '#fff1dd', ground = '#3a2216', hemi = 0.7, sun = '#ffe6c4', power = 2.2, from = [3, 8, 5] }) => {
  scene.add(new THREE.HemisphereLight(sky, ground, hemi));
  const d = new THREE.DirectionalLight(sun, power); d.position.set(...from); d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); d.shadow.radius = 4; d.shadow.bias = -0.0005;
  scene.add(d); return d;
};

// ---- お重: three tiers of black lacquer on the family table ----
function ju(scene, camera, dish) {
  camera.position.set(0, 6.4, 7.4); camera.lookAt(0, 0.55, 0.1);
  scene.background = tex(16, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#0c0705'); l.addColorStop(1, '#2a170d'); g.fillStyle = l; g.fillRect(0, 0, 16, 256); });
  lights(scene, { from: [-4, 8, 4] });
  box(16, 0.4, 14, lacquer({ map: wood('#5a2a14', '#1c0a04'), roughness: 0.3 }), 0, -0.2, 0, scene);
  box(3.6, 0.03, 3.6, std({ color: '#8d1a16', roughness: 0.95 }), 0, 0.02, 0, scene);  // a red cloth under the box
  const makie = tex(512, 160, (g, w, h) => {
    g.fillStyle = '#0b0506'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d7a94e'; g.fillStyle = '#d7a94e'; g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    for (let i = 0; i < 9; i++) {  // plum blossoms and a flowing branch
      const x = rnd(40, w - 40), y = rnd(36, h - 36), r = rnd(6, 13);
      for (let p = 0; p < 5; p++) { g.beginPath(); g.arc(x + Math.cos(p * 1.256) * r, y + Math.sin(p * 1.256) * r, r * 0.66, 0, 7); g.fill(); }
      g.fillStyle = '#0b0506'; g.beginPath(); g.arc(x, y, r * 0.4, 0, 7); g.fill(); g.fillStyle = '#d7a94e';
    }
    g.beginPath(); g.moveTo(10, h * 0.8); g.bezierCurveTo(w * 0.3, h * 0.2, w * 0.6, h, w - 10, h * 0.3); g.stroke();
    for (let i = 0; i < 700; i++) { g.globalAlpha = rnd(0.2, 0.9); g.fillRect(rnd(0, w), rnd(0, h), 2, 2); }
  });
  const side = lacquer({ map: makie }), red = lacquer({ color: '#8c1410' }), black = lacquer({ color: '#0b0506' });
  const tier = (y) => {  // an open box: four walls and a red floor
    const g = new THREE.Group(); g.position.y = y; scene.add(g);
    for (const [x, z, a] of [[0, 1.2, 0], [0, -1.2, Math.PI], [1.2, 0, Math.PI / 2], [-1.2, 0, -Math.PI / 2]]) {
      const w = box(2.5, 0.62, 0.1, [black, black, black, black, side, red], x, 0, z, g); w.rotation.y = a;
      box(2.52, 0.05, 0.13, gold, x, 0.32, z, g).rotation.y = a;
    }
    box(2.4, 0.06, 2.4, red, 0, -0.28, 0, g);
    return g;
  };
  const tiers = [tier(1.65), tier(1.0), tier(0.36)];
  const lid = new THREE.Group(); lid.position.y = 2.04; scene.add(lid);
  box(2.56, 0.16, 2.56, black, 0, 0, 0, lid);
  box(2.2, 0.02, 2.2, lacquer({ map: makie }), 0, 0.09, 0, lid);
  const right = hand(1, { curl: [0.5, 0.5, 0.55, 0.6], thumb: 0.5 }), left = hand(-1, { curl: [0.5, 0.5, 0.55, 0.6], thumb: 0.5 });
  scene.add(right, left);
  right.scale.setScalar(0.95); left.scale.setScalar(0.95);
  // the dish waits in the bottom tier
  const food = plainDish(dish); food.scale.setScalar(1.15); food.position.set(0, 0.12, 0); scene.add(food);
  food.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const inside = new THREE.PointLight(dish.gold ? '#ffcc55' : '#ffdcb0', 0, 5); inside.position.set(0, 1.1, 0.4); scene.add(inside);
  const lifts = [lid, tiers[0], tiers[1]], rest = lifts.map((l) => l.position.clone());
  const away = [[2.9, 3.1, -3.6], [-3.1, 2.7, -3.2], [3.2, 1.4, -2.6]];
  const amount = [0, 0, 0], shown = [0, 0, 0];
  let active = 0, done = false, over = 0;
  const hold = (o) => {  // both hands on the sides of whatever is being lifted
    place(right, [o.x + 2.05, o.y + 0.12, o.z + 1.35], [-0.72, 0.02, -0.69], [-0.35, -0.9, 0.2]);
    place(left, [o.x - 2.05, o.y + 0.12, o.z + 1.35], [0.72, 0.02, -0.69], [0.35, -0.9, 0.2]);
  };
  hold(rest[0]);
  return {
    set(step, a) { active = step; amount[step] = a; },
    strike() {},
    finish() { done = true; },
    tick(dt, t) {
      for (let i = 0; i < 3; i++) {
        shown[i] += (amount[i] - shown[i]) * Math.min(1, dt * 9);
        const k = shown[i], fly = Math.max(0, (k - 0.75) * 4), l = lifts[i], r = rest[i];
        l.position.set(r.x + away[i][0] * fly * fly, r.y + Math.min(k, 0.75) * 1.25 + away[i][1] * fly, r.z + away[i][2] * fly);
        l.rotation.z = Math.sin(t * 17) * 0.02 * (k > 0.03 && k < 0.9);
      }
      const h = lifts[active] || lifts[2];
      if (!done) { const k = shown[active]; hold(k < 0.8 ? h.position : new THREE.Vector3(0, h.position.y - (k - 0.8) * 9, 0)); }
      else { over += dt; right.position.x += dt * 3; left.position.x -= dt * 3; food.position.y = 0.12 + Math.min(1, over * 1.2) * 1.7; food.rotation.y += dt * 2.2; }
      inside.intensity = shown[2] * 2.5 + (done ? 1 : 0);
      camera.position.lerp(new THREE.Vector3(0, done ? 5.2 : 6.4, done ? 6.2 : 7.4), dt * 2); camera.lookAt(0, done ? 1.3 : 0.55, 0.1);
    },
  };
}

// ---- おみくじ: at the shrine on New Year's night ----
function kuji(scene, camera, dish) {
  camera.position.set(0, 1.2, 8.6); camera.lookAt(0, 0.45, 0);
  scene.background = tex(16, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#050a1e'); l.addColorStop(0.65, '#1a2444'); l.addColorStop(1, '#2a1a16'); g.fillStyle = l; g.fillRect(0, 0, 16, 256); });
  scene.fog = new THREE.Fog('#141a30', 14, 34);
  lights(scene, { sky: '#9fb4ff', ground: '#402418', hemi: 0.9, sun: '#ffd7a0', power: 1.8, from: [3, 5, 6] });
  const verm = lacquer({ color: '#c0321c', roughness: 0.4 });
  for (const s of [-1, 1]) cyl(0.3, 0.34, 9, verm, s * 3.1, 1, -9, scene);
  box(8.4, 0.45, 0.6, verm, 0, 4.3, -9, scene); box(9.2, 0.35, 0.8, std({ color: '#15100e' }), 0, 4.75, -9, scene); box(6.6, 0.28, 0.4, verm, 0, 3.4, -9, scene);
  const roof = std({ color: '#1c2028', roughness: 0.7 });
  box(9, 0.6, 3, roof, 0, 2.2, -16, scene).rotation.x = 0.25; box(7, 3, 2, std({ color: '#3a2318' }), 0, 0.4, -16.6, scene);
  const paper = tex(128, 192, (g) => { g.fillStyle = '#ffdca0'; g.fillRect(0, 0, 128, 192); g.fillStyle = '#7a1408'; g.font = `800 54px ${FONT}`; g.textAlign = 'center'; [...'奉納'].forEach((c, i) => g.fillText(c, 64, 80 + i * 62)); g.strokeStyle = 'rgba(120,60,20,.5)'; for (let y = 14; y < 192; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } });
  for (const [x, y, z] of [[-2.7, 2.6, -6], [2.7, 2.6, -6], [-4.2, 1.4, -11], [4.2, 1.4, -11], [-1.9, 0.8, -15], [1.9, 0.8, -15]]) {
    const l = cyl(0.42, 0.42, 1.05, std({ map: paper, emissiveMap: paper, emissive: '#ffffff', emissiveIntensity: 0.8 }), x, y, z, scene, 24); l.rotation.y = Math.PI;
    cyl(0.3, 0.3, 0.1, std({ color: '#111' }), x, y + 0.58, z, scene); cyl(0.3, 0.3, 0.1, std({ color: '#111' }), x, y - 0.58, z, scene);
    soft('#ffae55', 3, 0.35, scene).position.set(x, y, z - 0.2);
  }
  const fall = snow(scene, 420, 9);
  // the six-sided box, and the numbered stick
  const set = new THREE.Group(); scene.add(set);
  const label = tex(1024, 512, (g, w, h) => {
    g.drawImage(wood('#c9975c', '#6b4320').image, 0, 0, w, h);
    g.fillStyle = '#1a0b05'; g.font = `800 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 6; i++) { const x = (i + 0.5) * w / 6; [...'御神籤'].forEach((c, j) => g.fillText(c, x, 140 + j * 112)); }
  });
  const body = new THREE.Group(); set.add(body);
  cyl(0.82, 0.82, 2.5, lacquer({ map: label, roughness: 0.45, clearcoat: 0.4 }), 0, 0, 0, body, 6);
  for (const y of [-1.28, 1.28]) cyl(0.87, 0.87, 0.16, lacquer({ color: '#3a140a' }), 0, y, 0, body, 6);
  cyl(0.13, 0.13, 0.03, std({ color: '#0c0402' }), 0, 1.37, 0.2, body, 20);
  const stick = box(0.13, 1.9, 0.09, std({ map: wood('#ecd2a0', '#a0743c') }), 0, 0.5, 0.2, body);
  const tip = box(0.135, 0.28, 0.095, dish.gold ? gold : std({ color: '#b3261a' }), 0, 0.82, 0, stick);
  tip.castShadow = false;
  const right = hand(1, { curl: [0.62, 0.66, 0.7, 0.74], thumb: 0.35 }), left = hand(-1, { curl: [0.62, 0.66, 0.7, 0.74], thumb: 0.35 });
  set.add(right, left);
  place(right, [1.75, -1.35, 0.6], [-0.78, 0.62, -0.1], [-0.55, -0.2, -0.82]);
  place(left, [-1.75, -1.35, 0.6], [0.78, 0.62, -0.1], [0.55, -0.2, -0.82]);
  // the fortune slip, unrolled at the end
  const word = dish.gold ? '大大吉' : dish.fresh ? '大吉' : '吉';
  const slip = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.3), std({ roughness: 0.95, side: THREE.DoubleSide, map: tex(300, 660, (g, w, h) => {
    g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(150,120,80,${rnd(0.02, 0.12)})`; g.fillRect(rnd(0, w), rnd(0, h), 2, 1); }
    g.strokeStyle = '#a3231a'; g.lineWidth = 5; g.strokeRect(16, 16, w - 32, h - 32);
    g.textAlign = 'center'; g.fillStyle = '#a3231a'; g.font = `800 34px ${FONT}`; g.fillText('御神籤', w / 2, 76);
    g.fillStyle = dish.gold ? '#b8860b' : '#17100a'; g.font = `800 ${word.length > 2 ? 96 : 130}px ${FONT}`; [...word].forEach((c, i) => g.fillText(c, w / 2, (word.length === 1 ? 300 : 200) + i * (word.length > 2 ? 108 : 140)));
    g.fillStyle = '#4a3a2a'; g.font = `600 22px ${FONT}`; [dish.fresh || dish.gold ? '待ち人　来たる' : '待ち人　また来る', dish.gold ? '願事　すべて叶う' : '願事　ゆるりと叶う'].forEach((s, i) => g.fillText(s, w / 2, 540 + i * 40));
  }) }));
  slip.visible = false; slip.position.set(0, 0.55, 2.2); scene.add(slip);
  const pr = hand(1, { curl: [0.5, 0.75, 0.85, 0.9], thumb: 0.9 }), pl = hand(-1, { curl: [0.5, 0.75, 0.85, 0.9], thumb: 0.9 });
  pr.scale.setScalar(0.8); pl.scale.setScalar(0.8); pr.visible = pl.visible = false; scene.add(pr, pl);
  const amount = [0, 0, 0]; let pulled = 0, shake = 0, last = 0, done = false, over = 0;
  return {
    set(step, a) { if (step < 2) shake += Math.abs(a - amount[step]) * 9; amount[step] = a; },
    strike() { shake += 1.5; },
    finish() { done = true; },
    tick(dt, t) {
      fall(dt);
      shake *= Math.exp(-4 * dt); last += dt * (8 + shake * 6);
      const s = Math.min(1, shake);
      set.position.set(Math.sin(last) * 0.28 * s, -0.25 + Math.abs(Math.cos(last * 1.3)) * 0.3 * s, 0);
      set.rotation.z = Math.sin(last) * 0.22 * s + Math.sin(t) * 0.015;
      pulled += (amount[2] - pulled) * Math.min(1, dt * 8);
      const out = Math.min(1, amount[0] * 0.5 + amount[1] * 0.5);
      stick.position.y = 0.45 + out * 0.45 + Math.abs(Math.sin(last * 2)) * 0.2 * s + pulled * 1.3;
      // the right hand leaves the box to draw the stick
      if (amount[2] > 0.02 && !done) place(right, [1.6 - Math.min(1, pulled * 2.5) * 0.45, -1.1 + Math.min(1, pulled * 2.5) * 1.2 + pulled * 1.3, 0.75], [-0.85, 0.5, -0.15], [-0.2, -0.3, -0.93]);
      if (done) {
        over += dt;
        set.position.y = -0.25 - Math.min(1, over * 2) * 6;
        if (over > 0.35) {
          const k = Math.min(1, (over - 0.35) * 1.4), e = 1 - (1 - k) ** 3;
          slip.visible = pr.visible = pl.visible = true;
          slip.scale.y = 0.06 + 0.94 * e; slip.position.y = 0.55 - (1 - e) * 0.4;
          place(pr, [1.55, -1.7 + (1 - e) * 0.9, 2.45], [-0.6, 0.8, 0], [-0.25, -0.1, -0.96]);
          place(pl, [-1.55, -1.7 + (1 - e) * 0.9, 2.45], [0.6, 0.8, 0], [0.25, -0.1, -0.96]);
        }
      }
    },
  };
}

// ---- 除夜の鐘: you hold the rope of the striker ----
function kane(scene, camera, dish) {
  camera.position.set(2.6, 1.3, 10.6); camera.lookAt(0.55, 0.55, 0);
  scene.background = tex(16, 256, (g) => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#04081a'); l.addColorStop(1, '#1c2744'); g.fillStyle = l; g.fillRect(0, 0, 16, 256); });
  scene.fog = new THREE.Fog('#101830', 14, 34);
  lights(scene, { sky: '#a8bcff', ground: '#2a1a14', hemi: 0.8, sun: '#ffd9a8', power: 2.4, from: [5, 4, 7] });
  const moon = soft('#dfe8ff', 2.6, 0.9, scene); moon.position.set(-5, 6.4, -12);
  const beamWood = std({ map: wood('#4a2c19', '#1a0d06'), roughness: 0.8 });
  for (const x of [-3.4, 1.7]) for (const z of [-1.8]) cyl(0.3, 0.34, 10, beamWood, x, 0.4, z, scene);
  box(8, 0.5, 0.6, beamWood, -0.8, 4.3, -1.8, scene); box(0.5, 0.45, 2.6, beamWood, -0.8, 4.0, -0.7, scene);
  box(12, 0.4, 8, std({ color: '#c7d2e6', roughness: 0.95 }), 0, -4, -1, scene);  // snow on the ground
  const bronzeMap = tex(512, 512, (g, w) => { g.fillStyle = '#4c5446'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = [`rgba(110,140,115,${rnd(0.05, 0.3)})`, `rgba(20,18,10,${rnd(0.05, 0.3)})`, `rgba(150,125,70,${rnd(0.05, 0.22)})`][i % 3]; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(1, 7), 0, 7); g.fill(); } });
  const bronze = std({ map: bronzeMap, bumpMap: bronzeMap, bumpScale: 0.6, metalness: 0.75, roughness: 0.45, color: '#ffffff' });
  const bell = new THREE.Group(); bell.position.set(-0.8, 3.75, 0); scene.add(bell);
  const profile = [[0.02, -0.25], [0.55, -0.32], [0.95, -0.55], [1.12, -1.0], [1.2, -2.0], [1.28, -2.9], [1.42, -3.25], [1.5, -3.42], [1.38, -3.5], [1.24, -3.35], [1.1, -2.6], [1.0, -1.0], [0.02, -0.45]].map((p) => new THREE.Vector2(...p));
  const shell = mesh(new THREE.LatheGeometry(profile.reverse(), 64), bronze, 0, 0, 0, bell); shell.material.side = THREE.DoubleSide;
  for (const [y, r] of [[-0.85, 1.09], [-1.85, 1.2], [-2.6, 1.26], [-3.12, 1.38]]) mesh(new THREE.TorusGeometry(r, 0.045, 10, 72), bronze, 0, y, 0, bell).rotation.x = Math.PI / 2;
  for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) { const a = i / 24 * Math.PI * 2; if (i % 6 === 0) continue; mesh(new THREE.SphereGeometry(0.065, 10, 8), bronze, Math.cos(a) * (1.1 + j * 0.03), -1.1 - j * 0.24, Math.sin(a) * (1.1 + j * 0.03), bell); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.25; mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 24), bronze, Math.cos(a) * 1.23, -2.3, Math.sin(a) * 1.23, bell).lookAt(-0.8 + Math.cos(a) * 9, 1.45, Math.sin(a) * 9); }
  mesh(new THREE.TorusGeometry(0.3, 0.09, 12, 32), bronze, 0, -0.08, 0, bell);
  // the striker: a great log on two ropes, and the pull rope in your hands
  const straw = std({ map: wood('#b59455', '#5e4418', 3), roughness: 1 });
  const log = new THREE.Group(); scene.add(log);
  const trunk = cyl(0.32, 0.32, 2.9, std({ map: wood('#8a5a30', '#3a200e'), roughness: 0.7 }), 0, 0, 0, log, 28); trunk.rotation.z = Math.PI / 2;
  for (const x of [-1.1, 0.9]) mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 32), straw, x, 0, 0, log).rotation.y = Math.PI / 2;
  const ropes = [-1.0, 0.9].map((x) => ({ x, m: cyl(0.05, 0.05, 1, straw, 0, 0, 0, scene, 8) }));
  const pull = cyl(0.085, 0.085, 1, std({ map: tex(64, 256, (g) => { for (let y = -64; y < 320; y += 32) { g.fillStyle = '#b01e14'; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 32); g.lineTo(64, y + 48); g.lineTo(0, y + 16); g.fill(); g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(0, y + 16); g.lineTo(64, y + 48); g.lineTo(64, y + 64); g.lineTo(0, y + 32); g.fill(); } }) }), 0, 0, 0, scene, 12);
  const span = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); };
  const right = hand(1, { curl: [0.8, 0.85, 0.9, 0.95], thumb: 0.6 }), left = hand(-1, { curl: [0.8, 0.85, 0.9, 0.95], thumb: 0.6 });
  scene.add(right, left);
  const fall = snow(scene, 360, 9);
  const food = plainDish(dish); food.visible = false; scene.add(food);
  let back = 0, want = 0, hit = 0, ring = 0, done = false, over = 0;
  return {
    set(step, a) { want = a; },
    strike() { hit = 1; },
    finish() { done = true; },
    tick(dt, t) {
      fall(dt);
      back += ((hit > 0 ? 0 : want) - back) * Math.min(1, dt * 7);
      if (hit > 0) { const was = hit; hit -= dt * 4.5; if (was > 0.55 && hit <= 0.55) ring = 1; if (hit <= 0) { hit = 0; want = 0; } }
      ring *= Math.exp(-1.6 * dt);
      const swing = hit > 0 ? Math.sin((1 - hit) * Math.PI) : 0;
      const lx = 2.15 + back * 1.3 - swing * 1.45;
      log.position.set(lx, 1.45 + Math.abs(lx - 2.15) * 0.12, 0.25);
      for (const r of ropes) span(r.m, new THREE.Vector3(2.15 + r.x, 6, 0.25), new THREE.Vector3(lx + r.x, log.position.y + 0.3, 0.25));
      const grip = new THREE.Vector3(lx - 0.75 + back * 0.55, -0.35 - back * 0.3, 2.3 + back * 0.8);
      span(pull, new THREE.Vector3(lx - 0.9, log.position.y - 0.2, 0.35), grip.clone().add(new THREE.Vector3(0.12, -1.1, 0.3)));
      right.scale.setScalar(0.72); left.scale.setScalar(0.72);
      place(right, [grip.x + 0.62, grip.y - 0.55, grip.z + 0.35], [-0.82, 0.45, -0.35], [-0.3, -0.25, -0.92]);
      place(left, [grip.x - 0.55, grip.y - 1.05, grip.z + 0.55], [0.75, 0.55, -0.35], [0.35, -0.15, -0.92]);
      bell.rotation.z = Math.sin(t * 24) * 0.035 * ring; bell.rotation.x = Math.sin(t * 19) * 0.02 * ring;
      camera.position.set(2.6 + Math.sin(t * 60) * 0.06 * ring * ring, 1.3 + Math.cos(t * 53) * 0.06 * ring * ring, 10.6);
      if (done) {  // the dish comes down out of the night in front of you
        over += dt; food.visible = true; food.scale.setScalar(1.3);
        food.position.set(1.0, 4.5 - Math.min(1, over) * 3.3, 3.5); food.rotation.y += dt * 2.5;
      }
    },
  };
}

// ---- 初日の出: Mt Fuji across the lake, seen from the shore ----
function hinode(scene, camera, dish) {
  camera.position.set(0, 2.6, 14); camera.lookAt(0, 4.2, -20);
  camera.fov = 52; camera.updateProjectionMatrix();
  const sun = new THREE.Vector3(1.6, 0, -60);
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    uniforms: { rise: { value: 0 }, sun: { value: new THREE.Vector3(0, 0, -1) }, golden: { value: dish.gold ? 1 : 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float rise; uniform vec3 sun; uniform float golden; varying vec3 d;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 v = normalize(d); float h = clamp(v.y, 0.0, 1.0);
        vec3 top = mix(vec3(0.010,0.022,0.075), vec3(0.09,0.20,0.48), rise);
        vec3 mid = mix(vec3(0.045,0.05,0.14), vec3(0.45,0.25,0.42), rise);
        vec3 low = mix(vec3(0.17,0.08,0.12), mix(vec3(1.0,0.36,0.11), vec3(1.0,0.6,0.1), golden), rise);
        vec3 col = mix(low, mid, smoothstep(0.0, 0.16, h)); col = mix(col, top, smoothstep(0.12, 0.55, h));
        float c = noise(vec2(v.x*5.0, v.y*34.0))*0.6 + noise(vec2(v.x*13.0, v.y*80.0))*0.4;
        float band = smoothstep(0.56, 0.82, c) * smoothstep(0.02, 0.1, h) * (1.0 - smoothstep(0.22, 0.42, h));
        col = mix(col, mix(vec3(0.12,0.08,0.16), vec3(1.0,0.55,0.3), rise), band*0.65);
        float a = max(dot(v, sun), 0.0);
        col += vec3(1.0,0.55,0.2) * pow(a, 90.0) * rise * 0.9 + vec3(1.0,0.35,0.15) * pow(a, 8.0) * rise * 0.3;
        col = mix(col, vec3(1.6,0.95,0.42), smoothstep(0.99925, 0.9995, a));
        col += step(0.9975, hash(floor(v.xy*260.0))) * smoothstep(0.15,0.4,h) * (1.0-rise) * 0.8;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), sky));
  const hemi = new THREE.HemisphereLight('#7f95d8', '#1a1420', 0.9); scene.add(hemi);
  const dawn = new THREE.DirectionalLight('#ffb27a', 0); dawn.position.set(6, 4, 8); scene.add(dawn);
  scene.fog = new THREE.Fog('#2a2440', 30, 110);
  // Fuji: a concave cone with gullies, snow poured down from the flat crater
  const H = 15, R = 30, seg = 160, rings = 70, pos = [], col = [], index = [];
  const snowC = new THREE.Color('#eef1fb'), rock = new THREE.Color('#27335c'), c = new THREE.Color();
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= seg; i++) {
    const v = j / rings, a = i / seg * Math.PI * 2;
    const gully = Math.sin(a * 23 + Math.sin(a * 7) * 2) * 0.5 + Math.sin(a * 57 + v * 9) * 0.3 + Math.sin(a * 11 + 1) * 0.4;
    const r = (2.2 + (R - 2.2) * Math.pow(v, 1.55)) * (1 + gully * 0.018 * Math.min(1, v * 4));
    const y = H * (1 - v) + (j === 0 ? Math.sin(a * 5) * 0.25 + Math.sin(a * 13) * 0.14 : 0);
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    const line = 0.34 + gully * 0.1 + Math.sin(a * 41) * 0.025;
    c.copy(rock).lerp(snowC, 1 - THREE.MathUtils.smoothstep(v, line - 0.025, line + 0.025)); col.push(c.r, c.g, c.b);
    if (i < seg && j < rings) { const p = j * (seg + 1) + i, q = p + seg + 1; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); fg.setIndex(index); fg.computeVertexNormals();
  const fujiMat = std({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
  const fuji = new THREE.Mesh(fg, fujiMat); fuji.position.set(0, -1, -58); fuji.scale.setScalar(1.45); scene.add(fuji);
  // the lake: a true mirror, stirred by a slow swell and darkened towards your feet
  const water = new Reflector(new THREE.PlaneGeometry(240, 90), {
    textureWidth: 768, textureHeight: 1024, clipBias: 0.003,
    shader: {
      name: 'lake',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 u; varying vec3 w; void main(){ u = textureMatrix * vec4(position,1.0); w = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec4 u; varying vec3 w;
        void main(){
          float near = smoothstep(-30.0, 12.0, w.z);
          float wave = sin(w.z*5.0 + time*1.3 + sin(w.x*1.7+time*0.6)*2.0) * 0.6 + sin(w.z*11.0 - time*2.0 + w.x*3.1) * 0.4;
          vec4 q = u; q.x += wave * q.w * (0.002 + near*0.006); q.y += wave * q.w * (0.001 + near*0.004);
          vec3 c = texture2DProj(tDiffuse, q).rgb * vec3(0.62,0.66,0.82);
          c = mix(c, vec3(0.004,0.008,0.022), near*0.5);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  water.rotation.x = -Math.PI / 2; water.position.set(0, -1, -30); scene.add(water);
  const ripples = [...Array(140)].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(rnd(0.3, 1.8), 0.018), new THREE.MeshBasicMaterial({ color: '#ffd2a8', transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(rnd(-10, 10), -0.97, rnd(-28, 9)); scene.add(m); return m; });
  // dark ridges with cedars on both shores, and mist on the water
  const pine = std({ color: '#0b1220', roughness: 1 });
  for (const s of [-1, 1]) for (let i = 0; i < 70; i++) {
    const x = s * rnd(6, 26), z = rnd(-22, -12), h = rnd(0.7, 2.2) * (Math.abs(x) / 12 + 0.4);
    const t = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h, 7), pine); t.position.set(x, -1 + h / 2, z); scene.add(t);
  }
  const mist = [...Array(14)].map(() => { const s = soft('#c8b8d8', 1, 0.16, scene); s.scale.set(rnd(8, 16), rnd(0.8, 1.6), 1); s.position.set(rnd(-12, 12), rnd(-0.6, 0.8), rnd(-24, -12)); return s; });
  const right = hand(1, { curl: [0.12, 0.14, 0.18, 0.24], thumb: 0.15 }), left = hand(-1, { curl: [0.12, 0.14, 0.18, 0.24], thumb: 0.15 });
  const near = new THREE.Group(); near.add(right, left); camera.add(near); scene.add(camera);
  for (const h of [right, left]) h.scale.setScalar(0.62);
  const warm = new THREE.PointLight('#ffb080', 2, 8); warm.position.set(0, -0.5, -3); camera.add(warm);
  const food = plainDish(dish); food.visible = false; scene.add(food);
  const amount = [0, 0, 0]; let rise = 0, done = false, over = 0;
  return {
    set(step, a) { amount[step] = a; },
    strike() {},
    finish() { done = true; },
    tick(dt, t) {
      rise += ((amount[0] + amount[1] + amount[2]) / 3 - rise) * Math.min(1, dt * 3);
      // the sun climbs behind the summit and clears it
      const y = -1 + rise * 27 + (done ? Math.min(1, over) * 3 : 0);
      sun.set(1.6, y, -60); sky.uniforms.sun.value.copy(sun).sub(camera.position).normalize(); sky.uniforms.rise.value = Math.min(1, rise * 1.1);
      water.material.uniforms.time.value = t;
      dawn.intensity = rise * 1.6; hemi.intensity = 0.9 + rise * 0.8;
      scene.fog.color.setRGB(0.02 + rise * 0.35, 0.018 + rise * 0.14, 0.05 + rise * 0.12);
      for (const [i, m] of ripples.entries()) m.material.opacity = rise * (0.06 + 0.14 * Math.abs(Math.sin(t * 1.4 + i))) * Math.max(0.15, 1 - Math.abs(m.position.x) / 8);
      for (const [i, s] of mist.entries()) s.position.x += Math.sin(t * 0.2 + i) * dt * 0.3;
      // your hands, held out to the warmth, at the bottom of what you see
      const lift = Math.sin(t * 1.3) * 0.03 + rise * 0.35;
      place(right, [0.95, -3.0 + lift, -4.6], [-0.38, 0.9, -0.22], [-0.45, 0.05, -0.89]);
      place(left, [-0.95, -3.0 + lift, -4.6], [0.38, 0.9, -0.22], [0.45, 0.05, -0.89]);
      if (done) {  // the dish rises with the light
        over += dt; food.visible = true; food.scale.setScalar(1.25); food.rotation.y += dt * 2.2;
        food.position.set(0, -1 + Math.min(1, over) * 2.6, 6);
      }
    },
  };
}

const SCENES = { ju, kuji, kane, hinode };
export function createShow(el, name, dish) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const show = SCENES[name](scene, camera, dish);
  if (name !== 'ju') scene.traverse((m) => { if (m.material) for (const x of [m.material].flat()) if ('envMapIntensity' in x) x.envMapIntensity = 0.35; });
  const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  fit(); addEventListener('resize', fit);
  let then = performance.now(), time = 0, raf = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - then) / 1000); then = now; time += dt;
    show.tick(dt, time); renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    ...show,
    dispose() {
      cancelAnimationFrame(raf); removeEventListener('resize', fit);
      scene.traverse((m) => m.geometry?.dispose());
      env.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}

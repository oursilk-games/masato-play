// What surrounds the box as a winning run grows: fireworks over a night town, the first sunrise
// above a sea of clouds with Mt Fuji, then outer space. All real 3D, so it holds up on a wide screen.
import * as THREE from 'three';

let seed = 41; const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const soft = canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.65)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const glow = (color, size, x, y, z, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.position.set(x, y, z); s.scale.setScalar(size); return s;
};
// a sky that always stays around the viewer
function sky(stops) {
  const u = { c: { value: stops.map(s => new THREE.Color(s)) } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 24), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 c[4]; varying vec3 d; void main(){
      float h = d.y; vec3 col = mix(c[2], c[1], smoothstep(-0.35, 0.0, h)); col = mix(col, c[0], smoothstep(0.0, 0.45, h)); col = mix(col, c[3], smoothstep(-0.3, -0.85, h));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}
function points(positions, colors, size, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: soft, vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  p.frustumCulled = false;
  return p;
}
function cloudOf(n, place, tint) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) { pos.set(place(i), i * 3); c.set(tint(i)); col.set([c.r, c.g, c.b], i * 3); }
  return [pos, col];
}
const pick = a => a[Math.floor(rnd(0, a.length - 0.001))];

function fireworks() {
  const g = new THREE.Group(), dome = sky(['#050720', '#2a1a52', '#0b0a1e', '#030309']); g.add(dome);
  g.add(points(...cloudOf(700, () => { const a = rnd(0, 7), y = rnd(0.02, 0.9), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 80, y * 80, Math.sin(a) * r * 80]; }, () => pick(['#ffffff', '#bcd0ff', '#ffe9c0'])), 0.5, 0.8));
  // the town below: street lights in blocks, parted by a dark river
  g.add(points(...cloudOf(5200, i => {
    let x = rnd(-60, 60), z = rnd(-75, 30);
    if (i % 3) x = Math.round(x / 4) * 4 + rnd(-0.25, 0.25); else z = Math.round(z / 4) * 4 + rnd(-0.25, 0.25);
    if (Math.abs(x - 17 - Math.sin(z * 0.09) * 6) < 4) x += 9;
    return [x, -24 + rnd(0, 0.6), z];
  }, () => pick(['#ffb45a', '#ffd89a', '#ff8a3a', '#fff2d8', '#9ad0ff'])), 0.55, 0.9));
  // shells: each one bursts, drifts down and fades, then goes up somewhere else
  const N = 260, palettes = ['#ff4a6a', '#ffd166', '#5ad8ff', '#8dff7a', '#d28cff', '#ffffff', '#ff9a3c'];
  const shells = [...Array(9)].map((_, k) => {
    const [pos, col] = cloudOf(N * 3, () => [0, 0, 0], () => '#000000');
    const p = points(pos, col, 0.7); g.add(p);
    const flash = glow('#ffffff', 9, 0, 0, 0, 0); g.add(flash);
    const dir = [...Array(N)].map(() => { const a = rnd(0, 7), y = rnd(-1, 1), r = Math.sqrt(1 - y * y), v = rnd(0.82, 1.05); return [Math.cos(a) * r * v, y * v, Math.sin(a) * r * v]; });
    return { p, flash, dir, age: -k * 0.42, life: 2.8, at: new THREE.Vector3(), color: new THREE.Color(), size: 6, k };
  });
  const launch = s => {
    const side = s.k % 2 ? 1 : -1;
    s.at.set(side * rnd(9, 24), rnd(-12, 3), rnd(-26, 4));
    if (s.k % 3 === 2) s.at.set(rnd(-14, 14), rnd(-4, 7), rnd(-38, -22));
    s.color.set(pick(palettes)); s.size = rnd(4.5, 8); s.age = 0; s.flash.material.color.copy(s.color); s.flash.position.copy(s.at);
  };
  shells.forEach(s => { launch(s); s.age = s.k * 0.31; });
  return { group: g, dome, tick(dt) {
    for (const s of shells) {
      s.age += dt; if (s.age > s.life) launch(s);
      const t = s.age / s.life, grow = 1 - Math.pow(1 - Math.min(1, t * 1.5), 3), fade = Math.max(0, 1 - t * t);
      const pos = s.p.geometry.attributes.position, col = s.p.geometry.attributes.color;
      for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) {  // the spark and two points of its tail
        const q = i * 3 + j, r = s.size * grow * (1 - j * 0.11), d = s.dir[i], b = fade * (1 - j * 0.38) * (t > 0.6 ? 0.55 + 0.45 * Math.sin(i * 7 + s.age * 30) : 1);
        pos.setXYZ(q, s.at.x + d[0] * r, s.at.y + d[1] * r - t * t * 2.4, s.at.z + d[2] * r);
        col.setXYZ(q, s.color.r * b, s.color.g * b, s.color.b * b);
      }
      pos.needsUpdate = col.needsUpdate = true;
      s.flash.material.opacity = Math.max(0, 0.55 - t * 3);
    }
  } };
}

function sunrise() {
  const g = new THREE.Group(), dome = sky(['#31489a', '#ffb27a', '#b9788a', '#4a3a66']); g.add(dome);
  // Mt Fuji rising through the clouds: hollow slopes, ragged snow, gullies
  const geo = new THREE.CylinderGeometry(1, 1, 1, 96, 40, true), p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) + 0.5, a = Math.atan2(p.getX(i), p.getZ(i));
    const gully = Math.sin(a * 23 + Math.sin(v * 7) * 1.5) * 0.5 + Math.sin(a * 11 + 2) * 0.5;
    const r = 3.4 + 27 * Math.pow(1 - v, 1.7) + gully * (0.25 + (1 - v) * 0.5);
    p.setXYZ(i, Math.sin(a) * r, v * 24 - 12 + (v > 0.99 ? Math.sin(a * 6) * 0.35 : 0), Math.cos(a) * r);
    const snow = v > 0.7 - gully * 0.09 - Math.sin(a * 5) * 0.03;
    c.set(snow ? '#e6e2f4' : '#1e2a5c').multiplyScalar(0.86 + gully * 0.14);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const fuji = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, emissive: '#1a1430', fog: false }));
  fuji.position.set(-30, -26, -31); g.add(fuji);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 24), new THREE.MeshBasicMaterial({ color: '#fff0c4', fog: false }));
  const sunset = new THREE.Group(); sunset.add(sun, glow('#ffb060', 22, 0, 0, 0.5, 0.8), glow('#ff8a50', 42, 0, -1, -1, 0.35)); g.add(sunset);
  // a sea of clouds
  const puff = canvas(256, 128, x => { for (let i = 0; i < 60; i++) { const px = rnd(50, 206), py = rnd(50, 80), r = rnd(16, 40), q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); } });
  const clouds = [...Array(190)].map((_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: pick(['#e8b49c', '#d8948c', '#b89cc4', '#f0c8a0', '#8c78ac']), transparent: true, opacity: rnd(0.45, 0.8), depthWrite: false, fog: false }));
    s.position.set(rnd(-55, 55), -23 + rnd(-2, 2) - (i % 4) * 1.2, rnd(-60, 24)); s.scale.set(rnd(11, 24), rnd(4, 8), 1); g.add(s); return s;
  });
  // cranes wheeling over them
  const white = new THREE.MeshBasicMaterial({ color: '#fdf8f0', side: THREE.DoubleSide, fog: false }), black = new THREE.MeshBasicMaterial({ color: '#1c1418', side: THREE.DoubleSide, fog: false }), red = new THREE.MeshBasicMaterial({ color: '#d02414', fog: false });
  const tri = pts => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); return t; };
  const cranes = [...Array(5)].map((_, i) => {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), white); body.scale.set(0.8, 0.7, 2.2); bird.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.8, 6), black); neck.rotation.x = Math.PI / 2; neck.position.z = 0.8; bird.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), red); head.position.z = 1.2; bird.add(head);
    const wings = [-1, 1].map(d => {
      const w = new THREE.Group();
      w.add(new THREE.Mesh(tri([[0, 0, 0.3], [d * 1.2, 0, 0.1], [0, 0, -0.3]]), white), new THREE.Mesh(tri([[d * 1.2, 0, 0.1], [d * 1.9, 0, -0.3], [d * 0.7, 0, -0.14]]), black));
      bird.add(w); return { w, d };
    });
    g.add(bird);
    return { bird, wings, r: rnd(11, 19), y: rnd(-7, -1), a: i * 1.3, sp: rnd(0.12, 0.2) };
  });
  const light = new THREE.DirectionalLight('#ffb878', 1.6); light.position.set(8, 3, -6); g.add(light);
  return { group: g, dome, tick(dt, time, camera) {
    const tall = camera.aspect < 1;  // a phone only sees a narrow slice: bring the mountain and sun inward
    fuji.position.x = tall ? -9 : -31; sunset.position.set(tall ? 8 : 29, -17, -34);
    for (const s of clouds) { s.position.x += dt * 0.35; if (s.position.x > 58) s.position.x = -58; }
    for (const k of cranes) {
      k.a += dt * k.sp;
      k.bird.position.set(Math.cos(k.a) * k.r, k.y + Math.sin(time + k.a * 3) * 0.3, Math.sin(k.a) * k.r * 0.7 - 6);
      k.bird.rotation.y = -k.a;
      for (const { w, d } of k.wings) w.rotation.z = d * Math.sin(time * 4 + k.a * 5) * 0.45;
    }
  } };
}

function space() {
  const g = new THREE.Group(), dome = sky(['#03030f', '#0c0a2a', '#080620', '#020108']); g.add(dome);
  const stars = points(...cloudOf(3200, () => { const a = rnd(0, 7), y = rnd(-1, 1), r = Math.sqrt(1 - y * y), d = rnd(55, 80); return [Math.cos(a) * r * d, y * d, Math.sin(a) * r * d]; }, () => pick(['#ffffff', '#ffffff', '#a8c4ff', '#ffd8a8', '#ffb0c0'])), 0.55);
  g.add(stars);
  for (let i = 0; i < 46; i++) g.add(glow(pick(['#5a2a9a', '#2a4ab0', '#8a2a7a', '#1a6a8a']), rnd(10, 26), -30 + i * 1.3 + rnd(-6, 6), -26 + Math.sin(i * 0.3) * 8 + rnd(-4, 4), -45 + rnd(-8, 8), 0.16));
  // the Earth below
  const land = canvas(1024, 512, x => {
    x.fillStyle = '#1a56b0'; x.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < 26; k++) { let px = rnd(0, 1024), py = rnd(90, 420); x.fillStyle = pick(['#3e8a4a', '#6a9a4a', '#a89458']); for (let i = 0; i < 46; i++) { px += rnd(-18, 18); py += rnd(-13, 13); x.beginPath(); x.arc(px, py, rnd(5, 24), 0, 7); x.fill(); } }
    x.fillStyle = '#eef6ff'; x.fillRect(0, 0, 1024, 26); x.fillRect(0, 486, 1024, 26);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${rnd(0.04, 0.2)})`; x.beginPath(); x.ellipse(rnd(0, 1024), rnd(30, 480), rnd(8, 42), rnd(3, 11), rnd(-0.4, 0.4), 0, 7); x.fill(); }
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(19, 64, 48), new THREE.MeshStandardMaterial({ map: land, roughness: 0.8, emissive: '#06122a', fog: false }));
  earth.position.set(-17, -33, -22); earth.rotation.z = 0.3; g.add(earth);
  const air = new THREE.Mesh(new THREE.SphereGeometry(19.7, 64, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 m = modelViewMatrix * vec4(position,1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; void main(){ float r = pow(1.0 - abs(dot(n, v)), 2.6); gl_FragColor = vec4(0.3, 0.65, 1.0, r * 0.85); }' }));
  air.position.copy(earth.position); g.add(air);
  const moonSkin = canvas(512, 256, x => { x.fillStyle = '#b8b4ac'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 260; i++) { const r = rnd(2, 18); x.fillStyle = `rgba(80,76,70,${rnd(0.12, 0.4)})`; x.beginPath(); x.arc(rnd(0, 512), rnd(0, 256), r, 0, 7); x.fill(); } });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3.4, 40, 30), new THREE.MeshStandardMaterial({ map: moonSkin, roughness: 1, fog: false }));
  moon.position.set(20, -17, -22); g.add(moon);
  const saturn = new THREE.Group();
  saturn.add(new THREE.Mesh(new THREE.SphereGeometry(3, 40, 30), new THREE.MeshStandardMaterial({ color: '#d9a866', roughness: 0.9, fog: false })));
  for (const [r, w, o] of [[4.2, 0.7, 0.8], [5.2, 0.5, 0.5], [5.9, 0.2, 0.35]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 80), new THREE.MeshBasicMaterial({ color: '#e8cf9a', transparent: true, opacity: o, side: THREE.DoubleSide, fog: false })); ring.rotation.x = Math.PI / 2; saturn.add(ring); }
  saturn.position.set(31, -24, -34); saturn.rotation.set(0.35, 0, -0.3); g.add(saturn);
  const light = new THREE.DirectionalLight('#fff4e8', 0.9); light.position.set(6, 8, 6); g.add(light);
  return { group: g, dome, tick(dt, time) { earth.rotation.y += dt * 0.025; moon.rotation.y += dt * 0.05; stars.material.size = 0.55 + Math.sin(time * 2.2) * 0.05; } };
}

export function makeBackdrops(scene) {
  const made = [], makers = [null, fireworks, sunrise, space];
  let now = null;
  return {
    show(n) {
      if (now) now.group.visible = false;
      now = n ? (made[n] ||= (() => { const b = makers[n](); scene.add(b.group); return b; })()) : null;
      if (now) now.group.visible = true;
    },
    tick(dt, time, camera) { if (!now) return; now.dome.position.copy(camera.position); now.tick(dt, time, camera); },
  };
}

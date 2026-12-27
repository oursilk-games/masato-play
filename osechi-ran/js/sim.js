// Battle rules only: no rendering, so balance can be tested in Node.
export const HALF = 4.5;          // half width of the box
export const ESCAPE_SPEED = 14.5;   // thrown into a wall faster than this = ring out
export const SUDDEN_DEATH = 40;   // seconds
export const DASH_COOL = 1.1;
export const JUMP_COOL = 1.4;

export const KINDS = {
  ebi:      { name: '海老',   special: '腰曲がり突進', desc: '長い一直線の大突進。踏ん張りを気にせず突っ込む', r: 0.68, mass: 1.3,  speed: 6.4 },
  kuromame: { name: '黒豆',   special: 'まめ分身',     desc: '小粒の分身が、まめに襲いかかる',           r: 0.62, mass: 1.25, speed: 6.6 },
  kamaboko: { name: '蒲鉾',   special: 'ぷるん返し',   desc: '当たってきた相手を、はじき返す',           r: 0.70, mass: 1.15, speed: 5.6 },
  datemaki: { name: '伊達巻', special: '大回転',       desc: '踏ん張りを取り戻し、太くなって弾き飛ばす', r: 0.72, mass: 1.3,  speed: 5.9 },
};
export const ORDER = ['ebi', 'kuromame', 'kamaboko', 'datemaki'];

export function createMatch(playerKind, round = 1, rand = Math.random) {
  const others = ORDER.filter(k => k !== playerKind);
  const spots = [[0, 2.9], [-2.9, 0], [0, -2.9], [2.9, 0]];
  const fighters = [playerKind, ...others].map((kind, i) => {
    const k = KINDS[kind];
    const boost = i === 0 ? 1 : Math.min(1.3, 1 + 0.05 * (round - 1));
    return {
      id: i, kind, isPlayer: i === 0, clone: false, owner: i,
      x: spots[i][0], z: spots[i][1], vx: 0, vz: 0,
      r: k.r, mass: k.mass * boost, speed: k.speed * (i === 0 ? 1 : Math.min(1, 0.78 + 0.05 * (round - 1))),
      spin: 100, gauge: 20, alive: true, y: 0, vy: 0,
      dash: 0, guard: 0, big: 0, life: 0, think: 1 + rand() * 1.5,
      move: { x: 0, z: 0 }, face: { x: -spots[i][0] / 2.9, z: -spots[i][1] / 2.9 },
      stun: 0, windup: 0, dashCool: 0.5, jumpCool: 0,
    };
  });
  return {
    fighters, time: 0, round, rand, over: false, winner: null, events: [],
    hashi: { state: 'idle', t: 9 + rand() * 4, x: 0, z: 0 },
  };
}

const len = (x, z) => Math.hypot(x, z);
export const radius = f => f.r * (f.big > 0 ? 1.25 : 1);
const real = m => m.fighters.filter(f => f.alive && !f.clone);

function nearestEnemy(m, f) {
  let best = null, bd = Infinity;
  for (const o of m.fighters) {
    if (!o.alive || o.owner === f.owner) continue;
    const d = len(o.x - f.x, o.z - f.z);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// Short lunge toward where you are heading; a nearby rival pulls the aim.
export function dash(m, f, power = 13, time = 0.24) {
  if (!f.alive || m.over || f.dashCool > 0 || f.stun > 0) return false;
  let { x, z } = f.face;
  const foe = nearestEnemy(m, f);
  if (foe) {
    const dx = foe.x - f.x, dz = foe.z - f.z, d = len(dx, dz) || 1;
    if (d < 3.6 && (dx * x + dz * z) / d > 0.35) { x = dx / d; z = dz / d; }
  }
  f.vx = x * power; f.vz = z * power; f.face = { x, z };
  f.dash = time; f.dashCool = DASH_COOL; f.windup = 0;
  m.events.push({ type: 'dash', f });
  return true;
}

export function jump(m, f) {
  if (!f.alive || m.over || f.jumpCool > 0 || f.stun > 0 || f.y > 0.05) return false;
  f.vy = 9; f.y = 0.06; f.jumpCool = JUMP_COOL; f.jumped = true;
  m.events.push({ type: 'jump', f });
  return true;
}

export function useSpecial(m, f) {
  if (!f.alive || f.clone || f.gauge < 100 || f.stun > 0 || m.over) return false;
  f.gauge = 0;
  if (f.kind === 'ebi') {
    const foe = nearestEnemy(m, f);
    if (foe) {
      const dx = foe.x - f.x, dz = foe.z - f.z, d = len(dx, dz) || 1;
      f.face = { x: dx / d, z: dz / d };
    }
    f.dashCool = 0; dash(m, f, 15, 0.5); f.super = true;
  } else if (f.kind === 'kuromame') {
    for (let i = 0; i < 3; i++) {
      const a = m.rand() * Math.PI * 2;
      m.fighters.push({
        ...f, id: m.fighters.length, clone: true, isPlayer: false,
        r: 0.46, mass: 0.7, speed: 6.5, vx: Math.cos(a) * 6, vz: Math.sin(a) * 6,
        move: { x: 0, z: 0 }, face: { x: Math.cos(a), z: Math.sin(a) },
        spin: 100, dash: 0, dashCool: 0.3, life: 5,
      });
    }
  } else if (f.kind === 'kamaboko') {
    f.guard = 1.8;
  } else if (f.kind === 'datemaki') {
    f.spin = Math.min(100, f.spin + 35); f.big = 4;
  }
  m.events.push({ type: 'special', f });
  return true;
}

// CPU: close in, telegraph, lunge, and sometimes hop out of trouble.
export function think(m, f, dt) {
  const foe = nearestEnemy(m, f);
  const skill = Math.min(1, 0.35 + 0.12 * (m.round - 1));
  let x = 0, z = 0;
  if (foe) {
    const dx = foe.x - f.x, dz = foe.z - f.z, d = len(dx, dz) || 1;
    const close = d < 1.9 ? -0.3 : 1;
    x = dx / d * close; z = dz / d * close;
    if (f.windup > 0) {
      f.windup -= dt; x = z = 0; f.face = { x: dx / d, z: dz / d };
      if (f.windup <= 0) dash(m, f);
    } else if (d < 3.4 && f.dashCool <= 0 && f.stun <= 0 && f.y <= 0.05) {
      f.think -= dt;
      if (f.think <= 0) {
        f.windup = 0.45 - skill * 0.2;
        f.think = 0.8 + m.rand() * (2.6 - skill * 1.6);
        m.events.push({ type: 'windup', f });
      }
    }
    if (foe.dash > 0 && d < 2.6 && m.rand() < skill * dt * 6) jump(m, f);
  }
  // stay off the walls and out from under the chopsticks
  for (const [p, set] of [[f.x, v => (x += v)], [f.z, v => (z += v)]])
    if (Math.abs(p) > 2.6) set(-Math.sign(p) * (Math.abs(p) - 2.6) * 1.4);
  const h = m.hashi;
  if (h.state === 'warn') {
    const dx = f.x - h.x, dz = f.z - h.z, d = len(dx, dz) || 1;
    if (d < 1.7) {
      x += dx / d * 2.5; z += dz / d * 2.5; f.windup = 0;
      if (h.t < 0.25 && m.rand() < skill) jump(m, f);
    }
  }
  const n = len(x, z);
  f.move = n > 1 ? { x: x / n, z: z / n } : { x, z };
  if (!f.clone && f.gauge >= 100 && m.rand() < dt * 1.2) useSpecial(m, f);
}

function eliminate(m, f, how) {
  f.alive = false;
  m.events.push({ type: how, f, x: f.x, z: f.z, vx: f.vx, vz: f.vz });
}

// Throw a fighter: less grip left means a longer flight.
function launch(m, f, nx, nz, force) {
  if (f.guard > 0) return;
  let k = force * (1 + (100 - f.spin) / 110) / f.mass;
  if (f.big > 0) k *= 0.6;
  f.vx = nx * k; f.vz = nz * k;
  f.vy = Math.min(9, 2 + k * 0.42); f.y = Math.max(f.y, 0.06);
  f.stun = 0.25 + k * 0.03; f.windup = 0; f.dash = 0;
  f.spin = Math.max(0, f.spin - 6 - force * 1.1);
}

function collide(m, a, b) {
  if (a.owner === b.owner || Math.abs(a.y - b.y) > 0.75) return;  // jumped clean over
  const dx = b.x - a.x, dz = b.z - a.z, d = len(dx, dz), min = radius(a) + radius(b);
  if (d >= min || d === 0) return;
  const nx = dx / d, nz = dz / d, overlap = min - d;
  a.x -= nx * overlap / 2; a.z -= nz * overlap / 2;
  b.x += nx * overlap / 2; b.z += nz * overlap / 2;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  const attacks = f => f.dash > 0 || f.guard > 0;
  if (!attacks(a) && !attacks(b)) {       // just jostling
    a.vx -= nx * closing * 0.6; a.vz -= nz * closing * 0.6;
    b.vx += nx * closing * 0.6; b.vz += nz * closing * 0.6;
    return;
  }
  const force = (f, victim) => (f.clone ? 6 : f.super ? 19 : f.guard > 0 && f.dash <= 0 ? 11 : 9.5)
    * (f.big > 0 ? 1.3 : 1) * (victim.guard > 0 ? 0 : 1);
  const aHits = attacks(a), bHits = attacks(b);
  const clash = aHits && bHits ? 0.7 : 1;
  const onB = aHits ? force(a, b) * clash : 0, onA = bHits ? force(b, a) * clash : 0;
  if (onB) launch(m, b, nx, nz, onB); else if (bHits) { b.vx *= 0.3; b.vz *= 0.3; }
  if (onA) launch(m, a, -nx, -nz, onA); else if (aHits) { a.vx *= 0.3; a.vz *= 0.3; }
  if (aHits && !onA) { a.dash = 0; a.super = false; }
  if (bHits && !onB) { b.dash = 0; b.super = false; }
  a.gauge = Math.min(100, a.gauge + (aHits ? 16 : 10)); b.gauge = Math.min(100, b.gauge + (bHits ? 16 : 10));
  m.events.push({ type: 'hit', x: a.x + nx * radius(a), z: a.z + nz * radius(a), power: Math.max(onA, onB) * 0.75, a, b });
}

// Landing from your own jump shoves whoever is underneath.
function stomp(m, f) {
  for (const o of m.fighters) {
    if (!o.alive || o.owner === f.owner || o.y > 0.3) continue;
    const dx = o.x - f.x, dz = o.z - f.z, d = len(dx, dz) || 1;
    if (d < radius(f) + radius(o) + 0.5) {
      launch(m, o, dx / d, dz / d, 8);
      f.gauge = Math.min(100, f.gauge + 12);
      m.events.push({ type: 'hit', x: o.x, z: o.z, power: 6, a: f, b: o });
    }
  }
}

function stepHashi(m, dt) {
  const h = m.hashi;
  h.t -= dt;
  if (h.state === 'idle') {
    if (h.t > 0) return;
    const alive = real(m);
    const target = alive[Math.floor(m.rand() * alive.length)];
    if (!target) return;
    h.state = 'warn'; h.t = 1.7; h.target = target; h.x = target.x; h.z = target.z;
    m.events.push({ type: 'warn' });
  } else if (h.state === 'warn') {
    // follows its prey, then stops so there is time to get away
    if (h.t > 0.75 && h.target.alive) {
      const k = Math.min(1, dt * 5);
      h.x += (h.target.x - h.x) * k; h.z += (h.target.z - h.z) * k;
    }
    if (h.t > 0) return;
    let caught = null, bd = 1.0;
    for (const f of m.fighters) {
      if (!f.alive || f.y > 0.7) continue;   // airborne food escapes
      const d = len(f.x - h.x, f.z - h.z);
      if (d < bd) { bd = d; caught = f; }
    }
    if (caught) eliminate(m, caught, 'grab');
    else m.events.push({ type: 'miss' });
    h.state = 'leave'; h.t = 1.0; h.caught = caught;
  } else if (h.t <= 0) {
    h.state = 'idle'; h.t = 8 + m.rand() * 5; h.caught = null;
  }
}

export function step(m, dt) {
  if (m.over) return;
  m.time += dt;
  const sudden = m.time > SUDDEN_DEATH;
  for (const f of m.fighters) {
    if (!f.alive) continue;
    for (const k of ['dash', 'guard', 'big', 'stun', 'dashCool', 'jumpCool']) f[k] -= dt;
    if (f.dash <= 0) f.super = false;
    if (f.clone) {
      f.life -= dt;
      if (f.life <= 0) { eliminate(m, f, 'vanish'); continue; }
    }
    if (!f.isPlayer) think(m, f, dt);
    f.gauge = Math.min(100, f.gauge + dt * 6);
    f.spin = Math.max(0, Math.min(100, f.spin + dt * (sudden ? -6 : 1.5)));

    const air = f.y > 0.05 || f.vy > 0;
    const free = f.stun <= 0 && f.dash <= 0;
    if (free) {
      const n = len(f.move.x, f.move.z);
      if (n > 0.1) f.face = { x: f.move.x / n, z: f.move.z / n };
      const k = 1 - Math.exp(-(air ? 5 : 11) * dt);
      const sp = f.speed * (f.windup > 0 ? 0 : 1);
      f.vx += (f.move.x * sp - f.vx) * k; f.vz += (f.move.z * sp - f.vz) * k;
    } else {
      const damp = Math.exp(-(air || f.dash > 0 ? 0.25 : 2.5) * dt);
      f.vx *= damp; f.vz *= damp;
    }
    const sp = len(f.vx, f.vz);
    if (sp > 22) { f.vx *= 22 / sp; f.vz *= 22 / sp; }
    if (air) {
      f.vy -= 24 * dt; f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = f.vy < -7 && f.stun > 0 ? -f.vy * 0.35 : 0;
        m.events.push({ type: 'land', x: f.x, z: f.z });
        if (f.jumped) { f.jumped = false; if (f.stun <= 0) stomp(m, f); }
      }
    }
    f.x += f.vx * dt; f.z += f.vz * dt;

    const lim = HALF - radius(f);
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) {
      if (Math.abs(f[p]) <= lim || f[p] * f[v] <= 0) continue;
      // only food that was thrown can leave the box
      const limit = ESCAPE_SPEED * (0.55 + f.spin / 130) * (sudden ? 0.7 : 1);
      if (f.stun > 0 && f.guard <= 0 && Math.abs(f[v]) > limit) { eliminate(m, f, 'ringout'); break; }
      f[p] = Math.sign(f[p]) * lim; f[v] *= f.stun > 0 ? -0.9 : 0;
    }
  }
  const live = m.fighters.filter(f => f.alive);
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) collide(m, live[i], live[j]);
  stepHashi(m, dt);

  const left = real(m);
  if (!m.fighters[0].alive) finish(m, null);
  else if (left.length === 1) finish(m, left[0]);
}

function finish(m, winner) {
  m.over = true; m.winner = winner;
  m.events.push({ type: 'over', winner });
}

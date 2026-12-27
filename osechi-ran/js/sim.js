// Battle rules only: no rendering, so balance can be tested in Node.
export const HALF = 4.5;          // half width of the box
export const ESCAPE_SPEED = 23;  // hitting a wall faster than this = ring out
export const BOOST_MAX = 50;     // percent
export const SUDDEN_DEATH = 32;   // seconds

export const KINDS = {
  ebi:      { name: '海老',   special: '腰曲がり突進', desc: '一直線に突っ込む。外すと自分が危ない', r: 0.68, mass: 1.31, drain: 1.38, seek: 3.2 },
  kuromame: { name: '黒豆',   special: 'まめ分身',     desc: '三粒に増えて、まめに働く',         r: 0.62, mass: 2.05, drain: 1.2, seek: 2.6 },
  kamaboko: { name: '蒲鉾',   special: 'ぷるん返し',   desc: '当たってきた相手をはじき返す',     r: 0.70, mass: 1.13, drain: 1.55, seek: 2.4 },
  datemaki: { name: '伊達巻', special: '大回転',       desc: 'ひと回り太くなって、押し勝つ',       r: 0.72, mass: 1.59, drain: 1.7, seek: 2.3 },
};
export const ORDER = ['ebi', 'kuromame', 'kamaboko', 'datemaki'];

export const TIMING_SPECIAL = {
  ebi: 'すぐに勝負の輪を出す', kuromame: '一度だけ失敗を身代わりする',
  kamaboko: '次の「ぴったり」が広くなる', datemaki: '次の輪がゆっくりになる',
};

export function createMatch(playerKind, round = 1, rand = Math.random, mode = 'mash') {
  const others = ORDER.filter(k => k !== playerKind);
  const spots = [[0, 2.9], [-2.9, 0], [0, -2.9], [2.9, 0]];
  const fighters = [playerKind, ...others].map((kind, i) => {
    const k = KINDS[kind];
    const boost = i === 0 ? 1 : Math.min(1.45, 1 + 0.07 * (round - 1));
    return {
      id: i, kind, isPlayer: i === 0, clone: false, owner: i,
      x: spots[i][0], z: spots[i][1], vx: 0, vz: 0,
      r: k.r, mass: k.mass * boost, drain: k.drain / boost, seek: k.seek * boost,
      spin: 100, gauge: 20, alive: true, y: 0, vy: 0, boost: 0,
      dash: 0, guard: 0, big: 0, life: 0, think: rand() * 1.5,
    };
  });
  return {
    fighters, time: 0, round, rand, over: false, winner: null, events: [],
    hashi: { state: 'idle', t: 9 + rand() * 4, x: 0, z: 0 },
    steer: null, mode, cue: null, cueWait: 1, shield: false, wide: false, lazy: false, skips: 0,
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

// CPUs start moving when the player launches.
export function launch(m, vx, vz) {
  const p = m.fighters[0];
  p.vx = vx; p.vz = vz;
  for (const f of m.fighters.slice(1)) {
    const a = Math.atan2(-f.z, -f.x) + (m.rand() - 0.5) * 1.4;
    const s = 4 + m.rand() * 3;
    f.vx = Math.cos(a) * s; f.vz = Math.sin(a) * s;
  }
}

// One tap: +3% until 30%, then +2%, up to 50%.
export function tap(m, f) {
  if (!f.alive || m.over) return;
  f.boost = Math.min(BOOST_MAX, f.boost + (f.boost < 30 ? 3 : 2));
  const foe = nearestEnemy(m, f);
  if (foe && f.y <= 0.05) {
    const dx = foe.x - f.x, dz = foe.z - f.z, d = len(dx, dz) || 1;
    f.vx += dx / d * 0.45; f.vz += dz / d * 0.45;
  }
}

// ---- "just tap" mode: a ring closes on a clash, and one tap decides it ----

function startCue(m, foe) {
  const p = m.fighters[0];
  let dur = Math.max(0.65, 1.15 - 0.08 * (m.round - 1)) + (m.rand() - 0.5) * 0.3;
  let window = Math.max(0.07, 0.12 - 0.008 * (m.round - 1));
  if (m.lazy) { dur *= 1.6; m.lazy = false; }
  if (m.wide) { window *= 2; m.wide = false; }
  const dx = foe.x - p.x, dz = foe.z - p.z, d = len(dx, dz) || 1, nx = dx / d, nz = dz / d;
  const lim = HALF - 1.6, mx = Math.max(-lim, Math.min(lim, (p.x + foe.x) / 2)), mz = Math.max(-lim, Math.min(lim, (p.z + foe.z) / 2));
  p.locked = foe.locked = true;
  p.y = p.vy = foe.y = foe.vy = 0;
  m.cue = {
    foe, t: 0, dur, window, tapped: null, done: false, nx, nz,
    // from round 2 the ring sometimes hesitates
    feint: m.round > 1 && m.rand() < 0.5 ? 0.3 + m.rand() * 0.2 : 0,
    from: [[p.x, p.z], [foe.x, foe.z]],
    to: [[mx - nx * radius(p), mz - nz * radius(p)], [mx + nx * radius(foe), mz + nz * radius(foe)]],
    x: mx, z: mz, progress: 0,
  };
  m.events.push({ type: 'cue' });
}

function endCue(m) {
  const c = m.cue;
  m.fighters[0].locked = c.foe.locked = false;
  m.cue = null; m.cueWait = 0.9 + m.rand() * 1.2;
}

function fling(m, f, nx, nz, speed, how) {
  f.vx = nx * speed; f.vz = nz * speed;
  eliminate(m, f, how);
}

function fail(m, why) {
  const c = m.cue, p = m.fighters[0];
  if (m.shield) {
    m.shield = false;
    m.events.push({ type: 'saved', f: p });
    bounce(m);
    return;
  }
  p.lost = why;
  m.events.push({ type: why, x: c.x, z: c.z });
  endCue(m);
  fling(m, p, -c.nx, -c.nz, 18, 'ringout');
}

function bounce(m) {
  const c = m.cue, p = m.fighters[0];
  p.vx = -c.nx * 6; p.vz = -c.nz * 6; c.foe.vx = c.nx * 6; c.foe.vz = c.nz * 6;
  p.vy = c.foe.vy = 4;
  m.events.push({ type: 'hit', x: c.x, z: c.z, power: 4, a: p, b: c.foe });
  endCue(m);
}

// Runs on real time, so the slow motion around it never changes the rhythm.
export function stepCue(m, dt) {
  if (m.mode !== 'timing' || m.over) return;
  const c = m.cue, p = m.fighters[0];
  if (!c) {
    m.cueWait -= dt;
    if (m.cueWait > 0 || !p.alive || p.y > 0.3) return;
    const foes = real(m).filter(f => f !== p && f.y < 0.3);
    if (!foes.length) return;
    foes.sort((a, b) => len(a.x - p.x, a.z - p.z) - len(b.x - p.x, b.z - p.z));
    startCue(m, foes[0]);
    return;
  }
  if (!c.foe.alive) { endCue(m); return; }
  const stall = c.feint;
  c.t += dt;
  // time with the hesitation taken out
  const hold = c.dur * 0.55;
  const run = c.t < hold ? c.t : Math.max(hold, c.t - stall);
  c.progress = Math.min(1, run / c.dur);
  const k = c.progress * c.progress;
  [p, c.foe].forEach((f, i) => {
    f.x = c.from[i][0] + (c.to[i][0] - c.from[i][0]) * k;
    f.z = c.from[i][1] + (c.to[i][1] - c.from[i][1]) * k;
  });
  c.error = c.t - (c.dur + stall);
  if (c.error > c.window) {
    if (c.tapped !== null) fail(m, 'early');
    else {
      bounce(m); m.late = 0.25;
      if (++m.skips >= 3) {   // no nerve, no New Year: the chopsticks take you
        m.hashi = { state: 'leave', t: 1, x: p.x, z: p.z, caught: p };
        eliminate(m, p, 'grab');
      }
    }
  }
}

// One tap per ring: on the beat the rival flies, otherwise you do.
export function justTap(m) {
  if (m.over || !m.fighters[0].alive) return;
  const c = m.cue;
  if (!c) {
    if (m.late > 0) {
      m.late = 0;
      const p = m.fighters[0];
      p.lost = 'late';
      m.events.push({ type: 'late', x: p.x, z: p.z });
      if (m.shield) { m.shield = false; m.events.push({ type: 'saved', f: p }); }
      else fling(m, p, Math.sign(p.vx) || 1, Math.sign(p.vz) || 1, 13, 'ringout');
    }
    return;
  }
  if (c.tapped !== null) return;
  const error = c.t - (c.dur + c.feint);
  c.tapped = error;
  m.skips = 0;
  if (error < -c.window) { m.events.push({ type: 'tooSoon' }); return; }  // settled on impact
  const foe = c.foe, p = m.fighters[0];
  m.events.push({ type: 'just', x: c.x, z: c.z });
  p.vx = -c.nx * 3; p.vz = -c.nz * 3; p.gauge = Math.min(100, p.gauge + 40);
  endCue(m);
  fling(m, foe, c.nx, c.nz, 20, 'ringout');
}

export function useSpecial(m, f) {
  if (m.mode === 'timing' && f.isPlayer) {
    if (f.gauge < 100 || m.over || !f.alive || m.cue) return false;
    f.gauge = 0;
    if (f.kind === 'ebi') m.cueWait = 0;
    else if (f.kind === 'kuromame') m.shield = true;
    else if (f.kind === 'kamaboko') m.wide = true;
    else m.lazy = true;
    m.events.push({ type: 'special', f });
    return true;
  }
  if (!f.alive || f.clone || f.gauge < 100 || m.over) return false;
  f.gauge = 0;
  const foe = nearestEnemy(m, f);
  if (f.kind === 'ebi' && foe) {
    const dx = foe.x + foe.vx * 0.12 - f.x, dz = foe.z + foe.vz * 0.12 - f.z, d = len(dx, dz) || 1;
    f.vx = dx / d * 12; f.vz = dz / d * 12; f.dash = 0.6;
  } else if (f.kind === 'kuromame') {
    for (let i = 0; i < 3; i++) {
      const a = m.rand() * Math.PI * 2;
      m.fighters.push({
        ...f, id: m.fighters.length, clone: true, isPlayer: false,
        r: 0.46, mass: 0.75, vx: Math.cos(a) * 6, vz: Math.sin(a) * 6,
        spin: 100, drain: 0, seek: 5, life: 5,
      });
    }
  } else if (f.kind === 'kamaboko') {
    f.guard = 2.4;
  } else if (f.kind === 'datemaki') {
    f.big = 3.5;
  }
  m.events.push({ type: 'special', f });
  return true;
}

function eliminate(m, f, how) {
  f.alive = false;
  m.events.push({ type: how, f, x: f.x, z: f.z, vx: f.vx, vz: f.vz });
}

function collide(m, a, b) {
  if (a.owner === b.owner || a.locked || b.locked) return;
  const dx = b.x - a.x, dz = b.z - a.z, d = len(dx, dz), min = radius(a) + radius(b);
  if (d >= min || d === 0) return;
  const nx = dx / d, nz = dz / d, overlap = min - d;
  a.x -= nx * overlap / 2; a.z -= nz * overlap / 2;
  b.x += nx * overlap / 2; b.z += nz * overlap / 2;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  // Spinning bodies kick each other harder than plain billiard balls.
  const kick = closing * 1.5 + 5.8 + (a.spin + b.spin) / 60;
  const total = a.mass + b.mass;
  const push = (f, other, sign) => {
    let k = kick * other.mass / total * (1 + other.boost / 100 * 0.6);
    if (f.big > 0) k *= 0.65;            // too big to be thrown far
    if (other.big > 0) k *= 1.2;
    if (other.guard > 0) k *= 2.0;
    if (other.dash > 0) k *= 2.1;
    if (f.guard > 0 || f.dash > 0) k *= 0.6;   // the attacker bounces too
    f.vx += sign * nx * k - sign * nz * 0.7;
    f.vz += sign * nz * k + sign * nx * 0.7;
    f.gauge = Math.min(100, f.gauge + 9);
    // knocked into the air: the harder the hit, the higher the flight
    if (f.y <= 0.05) f.vy = Math.min(9, 2 + k * 0.42);
  };
  push(a, b, -1); push(b, a, 1);
  m.events.push({ type: 'hit', x: a.x + nx * radius(a), z: a.z + nz * radius(a), power: closing, a, b });
}

function stepHashi(m, dt) {
  const h = m.hashi;
  h.t -= dt;
  if (h.state === 'idle') {
    if (h.t > 0) return;
    const alive = real(m);
    const prey = m.mode === 'timing' ? alive.filter(f => !f.isPlayer && !f.locked) : alive;
    const target = prey[Math.floor(m.rand() * prey.length)];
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
      if (!f.alive || f.locked || (m.mode === 'timing' && f.isPlayer)) continue;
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
  m.late -= dt;
  const sudden = m.time > SUDDEN_DEATH;
  for (const f of m.fighters) {
    if (!f.alive || f.locked) continue;
    f.dash -= dt; f.guard -= dt; f.big -= dt;
    if (f.clone) {
      f.life -= dt;
      if (f.life <= 0) { eliminate(m, f, 'vanish'); continue; }
    }
    f.gauge = Math.min(100, f.gauge + dt * 7);
    let ax = -f.x * 0.75 - f.z * 0.4, az = -f.z * 0.75 + f.x * 0.4;  // bowl + swirl
    const foe = nearestEnemy(m, f);
    if (foe && f.dash <= 0) {
      const d = len(foe.x - f.x, foe.z - f.z) || 1;
      ax += (foe.x - f.x) / d * f.seek; az += (foe.z - f.z) / d * f.seek;
    }
    if (f.isPlayer && m.steer) {
      const dx = m.steer.x - f.x, dz = m.steer.z - f.z, d = len(dx, dz);
      if (d > 0.2) { ax += dx / d * 8; az += dz / d * 8; }
    }
    const air = f.y > 0.05 || f.vy > 0;
    if (air) { ax = 0; az = 0; }
    const damp = Math.exp(-(air || f.dash > 0 ? 0.25 : 1.1) * dt);
    f.vx = (f.vx + ax * dt) * damp; f.vz = (f.vz + az * dt) * damp;
    const sp = len(f.vx, f.vz);
    if (sp > 22) { f.vx *= 22 / sp; f.vz *= 22 / sp; }
    if (air) {
      f.vy -= 24 * dt; f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = f.vy < -5 ? -f.vy * 0.4 : 0;  // bounce once or twice
        m.events.push({ type: 'land', x: f.x, z: f.z });
      }
    }
    const fast = 1 + f.boost / 100;
    f.x += f.vx * dt * fast; f.z += f.vz * dt * fast;

    const lim = HALF - radius(f);
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) {
      if (Math.abs(f[p]) <= lim || f[p] * f[v] <= 0) continue;
      const limit = (f.guard > 0 ? 99 : f.dash > 0 ? 22 : f.y > 0.7 ? ESCAPE_SPEED * 0.72 : ESCAPE_SPEED) * (sudden ? Math.max(0.35, 0.75 - (m.time - SUDDEN_DEATH) * 0.025) : 1);
      if (m.mode !== 'timing' && Math.abs(f[v]) > limit) { eliminate(m, f, 'ringout'); break; }
      f[p] = Math.sign(f[p]) * lim; f[v] *= -0.92;
    }
  }
  const live = m.fighters.filter(f => f.alive);
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) collide(m, live[i], live[j]);

  for (const f of m.fighters) {
    if (f.isPlayer || f.clone || !f.alive) continue;
    if (m.rand() < Math.min(4, 1.2 + 0.4 * (m.round - 1)) * dt) tap(m, f);
    if (f.gauge >= 100) {
      f.think -= dt;
      if (f.think <= 0) { useSpecial(m, f); f.think = 0.4 + m.rand() * 1.8; }
    }
  }
  if (m.mode !== 'timing') stepHashi(m, dt);
  else if (m.hashi.state === 'leave') m.hashi.t -= dt;

  const left = real(m);
  if (!m.fighters[0].alive) finish(m, null);
  else if (left.length === 1) finish(m, left[0]);
}

function finish(m, winner) {
  m.over = true; m.winner = winner;
  m.events.push({ type: 'over', winner });
}

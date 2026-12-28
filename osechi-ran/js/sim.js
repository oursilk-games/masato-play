// Battle rules only: no rendering, so balance can be tested in Node.
export const HALF = 4.5;          // half width of the box
export const ESCAPE_SPEED = 27;  // hitting a wall faster than this = ring out
export const BOOST_MAX = 50;     // percent
export const BOSS_ODDS = 1 / 60;  // how often the Ise lobster crashes a match
export const FADE_EVERY = 0.3;   // CPUs: boost drops 1% this often between taps
export const LET_GO = 0.25;      // a person's taps closer than this count as still tapping
export const LET_GO_RATE = 20;   // then boost drains by this much a second (15% after one idle second)
export const SUDDEN_DEATH = 32;   // seconds
// People get some slack against the computer's dishes, so a match is not over in a blink.
export const GRIP = 0.78;         // share of a knockback a person takes
export const FOOTING = 1.25;     // how much harder a person is to throw out
export const GRACE = 5;           // seconds at the start when nobody a person holds can fall out
const STICK_PUSH = 13;            // how hard the stick drives
const person = (m, f) => !f.clone && (m.online ? f.human : f.isPlayer);
const grip = (m, f) => person(m, f) ? GRIP : 1;
// the stick, each way from -1 to 1
export function move(f, x, z) {
  const d = Math.hypot(x, z) || 1, k = d > 1 ? 1 / d : 1;
  f.stick = Number.isFinite(d) && d > 0.12 ? [x * k, z * k] : null;
}

export const KINDS = {
  ebi:       { name: '海老',     special: '腰曲がりの猛進', luck: '長寿', color: '#ff6a26', desc: '炎をまとって一直線に突っ込む',       r: 0.68, mass: 1.43, seek: 3.2 },
  kuromame:  { name: '黒豆',     special: 'まめまめの爆撃', luck: '健康で勤勉',       color: '#b56bff', desc: '小豆が四粒。ぶつかると爆発する',     r: 0.62, mass: 2.19, seek: 2.6 },
  kamaboko:  { name: '蒲鉾',     special: '魔よけの波動', luck: '魔よけ',     color: '#ff5f93', desc: '周りを弾き、しばらくはね返す。発動中はほぼ吹っ飛ばない',       r: 0.70, mass: 1.60, seek: 2.4 },
  datemaki:  { name: '伊達巻',   special: '知恵巻きの旋風', luck: '学問成就',     color: '#ffc21f', desc: '太くなって、竜巻で押し勝つ',         r: 0.72, mass: 2.19, seek: 2.3 },
  gomame:    { name: 'ごまめ',   special: '豊作の連撃', luck: '五穀豊穣',   color: '#ff3b2f', desc: '群れで三回、続けて突き刺さる',       r: 0.64, mass: 1.10, seek: 3.0 },
  kinton:    { name: '栗きんとん', special: '黄金の隕石', luck: '金運', color: '#ffe45c', desc: '高く跳んで、落ちた衝撃で吹っ飛ばす', r: 0.72, mass: 1.37, seek: 2.4 },
  kazunoko:  { name: '数の子',   special: '子だくさんの乱舞', luck: '子孫繁栄', color: '#fff27a', desc: '黄金の粒を二連射。当たれば大きく吹っ飛ぶ',             r: 0.68, mass: 1.86, seek: 2.7 },
  konbu:     { name: '昆布巻き', special: 'よろこびの渦潮', luck: '喜びごと',   color: '#3fe0a0', desc: '引き寄せてから、まとめて吹っ飛ばす', r: 0.68, mass: 1.41, seek: 2.6 },
  tai:       { name: '鯛',       special: 'おめでたの祝砲', luck: 'めでたさ',   color: '#ff5468', desc: '特大の祝い玉で相手を撃ち抜く',     r: 0.72, mass: 1.91, seek: 2.5 },
  renkon:    { name: 'れんこん', special: '見通しの落雷',   luck: '先の見通し', color: '#6fd8ff', desc: '相手の頭上に雷を落とす',           r: 0.70, mass: 1.42, seek: 2.6 },
  yatsu:     { name: '八頭',     special: '八つ頭の出世',   luck: '立身出世',   color: '#d9a06a', desc: '大きくなって、何でも弾き返す',     r: 0.70, mass: 1.53, seek: 2.6 },
  namasu:    { name: '紅白なます', special: '水引きの早業', luck: '家内安全',   color: '#ff9a8a', desc: '瞬時に回り込んで、外へ突き出す',   r: 0.66, mass: 1.05, seek: 2.6 },
};
export const ORDER = Object.keys(KINDS);

// Online: four seats, some held by people, the rest by the computer.
export function createOnline(kinds, humans, rand = Math.random) {
  const m = createMatch(kinds[0], 1, rand, kinds.slice(1));
  m.online = true;
  m.fighters.forEach((f, i) => {
    f.human = humans[i];
    f.mass = KINDS[f.kind].mass; f.seek = KINDS[f.kind].seek;  // nobody gets a handicap
  });
  return m;
}

export function createMatch(playerKind, round = 1, rand = Math.random, rivals = null) {
  // three rivals drawn from the rest of the box
  const others = rivals || ORDER.filter(k => k !== playerKind).map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]);
  const spots = [[0, 2.9], [-2.9, 0], [0, -2.9], [2.9, 0]];
  const fighters = [playerKind, ...others].map((kind, i) => {
    const k = KINDS[kind];
    const boost = i === 0 ? 1 : Math.min(1.45, 1 + 0.07 * (round - 1));
    return {
      id: i, kind, isPlayer: i === 0, human: i === 0, clone: false, owner: i,
      x: spots[i][0], z: spots[i][1], vx: 0, vz: 0,
      r: k.r, mass: k.mass * boost, seek: k.seek * boost, slam: false, combo: 0, comboWait: 0, volley: 0, volleyWait: 0, vortex: 0, giant: 0, blink: 0, blinkWait: 0,
      stick: null, spin: 100, gauge: 20, alive: true, y: 0, vy: 0, boost: 0, idle: 0,
      dash: 0, guard: 0, big: 0, bonk: 0, life: 0, think: rand() * 1.5,
    };
  });
  return {
    fighters, time: 0, round, rand, over: false, winner: null, events: [],
    hashi: [0, 1, 2].map(() => ({ state: 'idle', t: 0, x: 0, z: 0 })), hashiWait: rig.hashi ? 2 : 9 + rand() * 4, hashiSkip: rig.hashi,
    shots: [], bolts: [],
    raided: 0, boss: { hp: BOSS_HP, beaten: false, state: rig.boss || rand() < BOSS_ODDS ? 'wait' : 'gone', t: 0, x: 0, z: 0, vx: 0, vz: 0, y: 0, phase: 'walk', move: '', mt: 0, tx: 0, tz: 0, queue: [], waves: 0 },
  };
}

const len = (x, z) => Math.hypot(x, z);
export const radius = f => f.r * (f.giant > 0 ? 1.6 : f.big > 0 ? 1.25 : 1);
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
  f.idle = 0;
  hurt(m, 0.6);  // mashing wears the lobster down too
  const foe = nearestEnemy(m, f);
  if ((foe || f.stick) && f.y <= 0.05) {
    // each tap shoves the way the stick points, or at the nearest rival
    const dx = f.stick ? f.stick[0] : foe.x - f.x, dz = f.stick ? f.stick[1] : foe.z - f.z, d = len(dx, dz) || 1;
    f.vx += dx / d * 0.45; f.vz += dz / d * 0.45;
  }
}

const ANCHOR = 0.1;  // share of a knockback that 魔よけの波動 lets through

// Everything within reach is thrown outward from (x, z).
function blast(m, x, z, owner, radiusOf, speed) {
  if (owner !== -1 && raid(m)) return;
  for (const f of m.fighters) {
    if (!f.alive || f.owner === owner) continue;
    const dx = f.x - x, dz = f.z - z, d = len(dx, dz) || 1;
    if (d > radiusOf + radius(f)) continue;
    const k = grip(m, f) * speed / Math.sqrt(f.mass) * (f.anchor > 0 ? ANCHOR : 1) * (f.guard > 0 ? 0.3 : 1) * (f.giant > 0 ? 0.4 : f.big > 0 ? 0.65 : 1);
    f.vx = dx / d * k; f.vz = dz / d * k; f.vy = Math.min(9, 3 + k * 0.3); f.y = Math.max(f.y, 0.06);
    f.dash = 0; f.combo = 0; f.volley = 0; f.blink = 0; f.slam = false;
  }
}

function lunge(m, f, speed, time) {
  const foe = nearestEnemy(m, f);
  if (!foe) return;
  const dx = foe.x + foe.vx * 0.1 - f.x, dz = foe.z + foe.vz * 0.1 - f.z, d = len(dx, dz) || 1;
  f.vx = dx / d * speed; f.vz = dz / d * speed; f.dash = time;
}

export function useSpecial(m, f) {
  if (!f.alive || f.clone || f.gauge < 100 || f.y > 0.05 || m.over) return false;
  f.gauge = 0;
  hurt(m, 14);
  if (f.kind === 'ebi') {
    lunge(m, f, 16, 0.7);
  } else if (f.kind === 'kuromame') {
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + m.rand();
      m.fighters.push({
        ...f, id: m.fighters.length, clone: true, isPlayer: false, human: false,
        r: 0.42, mass: 0.7, stick: null, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, y: 0, vy: 0,
        seek: 7, life: 8, dash: 0, guard: 0, big: 0, bonk: 0, slam: false,
      });
    }
  } else if (f.kind === 'kamaboko') {
    blast(m, f.x, f.z, f.owner, 2.4, 15); f.guard = 2.4; f.anchor = 2.4;
  } else if (f.kind === 'datemaki') {
    blast(m, f.x, f.z, f.owner, 2.0, 14); f.big = 4;
  } else if (f.kind === 'gomame') {
    f.combo = 3; f.comboWait = 0;
  } else if (f.kind === 'kinton') {
    // leap over the box and come down on the nearest rival
    const foe = nearestEnemy(m, f), air = 0.95;
    f.slam = true; f.guard = 1.6; f.y = 0.06; f.vy = 11.4;
    if (foe) { f.vx = (foe.x - f.x) / air * 1.1; f.vz = (foe.z - f.z) / air * 1.1; }
  } else if (f.kind === 'kazunoko') {
    f.volley = 2; f.volleyWait = 0; f.guard = 1.4;
  } else if (f.kind === 'tai') {
    f.guard = 1;
    for (const o of m.fighters) {
      if (!o.alive || o.clone || o.owner === f.owner) continue;
      const a = Math.atan2(o.z - f.z, o.x - f.x);
      m.shots.push({ x: f.x, z: f.z, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, owner: f.owner, life: 1.4, power: 32, size: 2.6 });
    }
  } else if (f.kind === 'renkon') {
    f.guard = 1;
    for (const o of m.fighters) if (o.alive && !o.clone && o.owner !== f.owner) m.bolts.push({ x: o.x, z: o.z, t: 0.6, owner: f.owner, target: o });
  } else if (f.kind === 'yatsu') {
    blast(m, f.x, f.z, f.owner, 2.0, 14); f.giant = 4.5;
  } else if (f.kind === 'namasu') {
    f.blink = 1; f.blinkWait = 0; f.guard = 0.6;
  } else if (f.kind === 'konbu') {
    f.vortex = 1.3; f.guard = 1.3;
  }
  m.events.push({ type: 'special', f, x: f.x, z: f.z });
  return true;
}

// specials that play out over time
function stepSpecials(m, dt) {
  for (const f of m.fighters) {
    if (!f.alive || f.clone) continue;
    if (f.combo > 0) {
      f.comboWait -= dt;
      if (f.comboWait <= 0) {
        f.combo--; f.comboWait = 0.42; lunge(m, f, 15, 0.3);
        m.events.push({ type: 'strike', f, x: f.x, z: f.z });
      }
    }
    if (f.volley > 0) {
      f.volleyWait -= dt;
      if (f.volleyWait <= 0) {
        f.volley--; f.volleyWait = 0.4;
        const shoot = a => m.shots.push({ x: f.x, z: f.z, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, owner: f.owner, life: 1.1 });
        for (let i = 0; i < 18; i++) shoot(i / 18 * Math.PI * 2 + f.volley * 0.12);
        // and some straight at every rival
        for (const o of m.fighters) if (o.alive && !o.clone && o.owner !== f.owner) shoot(Math.atan2(o.z - f.z, o.x - f.x));
        m.events.push({ type: 'volley', x: f.x, z: f.z });
      }
    }
    if (f.blink > 0) {
      f.blinkWait -= dt;
      const foe = nearestEnemy(m, f);
      if (f.blinkWait <= 0 && foe) {
        f.blink--; f.blinkWait = 0.5;
        // appear on the inner side of the rival and drive it outward
        const d = len(foe.x, foe.z), ox = d > 0.1 ? foe.x / d : 1, oz = d > 0.1 ? foe.z / d : 0;
        const gap = radius(f) + radius(foe) + 0.25;
        m.events.push({ type: 'blink', x: f.x, z: f.z });
        f.x = foe.x - ox * gap; f.z = foe.z - oz * gap; f.y = 0; f.vy = 0;
        f.vx = ox * 13; f.vz = oz * 13; f.dash = 0.3;
        m.events.push({ type: 'blink', x: f.x, z: f.z });
      }
    }
    if (f.vortex > 0) {
      f.vortex -= dt;
      for (const o of m.fighters) {
        if (!o.alive || o.owner === f.owner) continue;
        const dx = f.x - o.x, dz = f.z - o.z, d = len(dx, dz) || 1;
        if (d > 1.3) { o.vx += dx / d * 22 * dt; o.vz += dz / d * 22 * dt; }
      }
      if (f.vortex <= 0) {
        blast(m, f.x, f.z, f.owner, 3.4, 29);
        m.events.push({ type: 'wave', f, x: f.x, z: f.z });
      }
    }
  }
  for (const b of m.bolts) {
    b.t -= dt;
    if (b.t > 0.22 && b.target.alive) { b.x = b.target.x; b.z = b.target.z; }   // then it stops: a chance to slip away
    if (b.t > 0) continue;
    // struck slightly from the middle, so the victim goes outward
    const d = len(b.x, b.z) || 1;
    blast(m, b.x - b.x / d * 0.3, b.z - b.z / d * 0.3, b.owner, 0.7, 30);
    m.events.push({ type: 'bolt', x: b.x, z: b.z });
  }
  m.bolts = m.bolts.filter(b => b.t > 0);
  for (const s of m.shots) {
    s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt;
    if (Math.abs(s.x) > HALF || Math.abs(s.z) > HALF) s.life = 0;
    if (s.life > 0 && s.owner !== -1 && m.boss.state === 'rampage' && len(s.x - m.boss.x, s.z - m.boss.z) < BOSS_R) { s.life = 0; hurt(m, 3); }
    for (const f of m.fighters) {
      if (s.life <= 0 || !f.alive || f.owner === s.owner || f.y > 0.8) continue;
      if (len(f.x - s.x, f.z - s.z) > radius(f) + 0.22 * (s.size || 1)) continue;
      if (raid(m) && s.owner !== -1) break;
      const k = grip(m, f) * (s.power || 24) / Math.sqrt(f.mass) * (f.anchor > 0 ? ANCHOR : 1) * (f.guard > 0 ? 0.3 : 1) * (f.big > 0 ? 0.65 : 1);
      f.vx = s.vx / 9 * k; f.vz = s.vz / 9 * k; f.vy = 6; f.y = Math.max(f.y, 0.06); s.life = 0;
      m.events.push({ type: 'pip', x: s.x, z: s.z });
    }
  }
  m.shots = m.shots.filter(s => s.life > 0);
}

function eliminate(m, f, how) {
  f.alive = false;
  m.events.push({ type: how, f, x: f.x, z: f.z, vx: f.vx, vz: f.vz });
}

// A small bean goes off on contact: the rival flies, the bean is gone.
function explode(m, bean, target) {
  const x = bean.x, z = bean.z;
  eliminate(m, bean, 'vanish');
  blast(m, x, z, bean.owner, 0.9, target.guard > 0 ? 9 : 24);
  m.events.push({ type: 'boom', x, z });
}

function collide(m, a, b) {
  if (!a.alive || !b.alive || a.owner === b.owner || a.slam || b.slam) return;
  const dx = b.x - a.x, dz = b.z - a.z, d = len(dx, dz), min = radius(a) + radius(b);
  if (d >= min || d === 0) return;
  if (raid(m)) {  // allies only jostle
    const push = (min - d) / 2 / d;
    a.x -= dx * push; a.z -= dz * push; b.x += dx * push; b.z += dz * push;
    return;
  }
  if (a.clone) return explode(m, a, b);
  if (b.clone) return explode(m, b, a);
  const nx = dx / d, nz = dz / d, overlap = min - d;
  a.x -= nx * overlap / 2; a.z -= nz * overlap / 2;
  b.x += nx * overlap / 2; b.z += nz * overlap / 2;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing <= 0) return;
  // Spinning bodies kick each other harder than plain billiard balls.
  const kick = closing * 1.5 + 9.1;
  const push = (f, other, sign) => {
    let k = kick * other.mass / (f.mass + other.mass) * (1 + other.boost / 100 * 0.6);
    if (f.big > 0) k *= 0.65;            // too big to be thrown far
    if (other.big > 0) k *= 1.2;
    if (f.giant > 0) k *= 0.4;
    if (other.giant > 0) k *= 1.6;
    if (other.guard > 0) k *= 2.0;
    if (other.dash > 0) k *= 2.1;
    if (f.guard > 0 || f.dash > 0) k *= 0.6;   // the attacker bounces too
    if (f.anchor > 0) k *= ANCHOR;
    k *= grip(m, f);
    f.vx += sign * nx * k - sign * nz * 0.7;
    f.vz += sign * nz * k + sign * nx * 0.7;
    f.gauge = Math.min(100, f.gauge + 9);
    // knocked into the air: the harder the hit, the higher the flight
    if (f.y <= 0.05) f.vy = Math.min(9, 2 + k * 0.42);
  };
  push(a, b, -1); push(b, a, 1);
  m.events.push({ type: 'hit', x: a.x + nx * radius(a), z: a.z + nz * radius(a), power: closing, a, b });
}

// A giant Ise lobster drops in the moment a rare raid match starts: everyone takes it on together.
export const BOSS_R = 1.5;
export const BOSS_HP = 460;
export const rig = { boss: false, hashi: 0 };  // for the owner's test matches: force the raid, or skip ahead for chopsticks
export const raid = m => m.boss.state !== 'wait' && m.boss.state !== 'gone' && m.boss.state !== 'leave';

function hurt(m, amount) {
  const b = m.boss;
  if (b.state !== 'rampage') return;
  b.hp = Math.max(0, b.hp - amount);
  if (b.hp > 0) return;
  b.state = 'down'; b.t = 2.2; b.beaten = true; b.y = 0; b.move = ''; b.phase = 'walk';
  m.shots = [];
  m.events.push({ type: 'boss-down', x: b.x, z: b.z });
}

// Its four moves. Each is announced by a wind-up, so it can be dodged.
export const BOSS_MOVES = { dash: '突進', press: 'のしかかり', spin: '大回転', bubble: '泡の乱れ撃ち' };
const WIND = { dash: 0.9, press: 0.6, spin: 0.9, bubble: 0.7 };
const ACT = { dash: 1.0, press: 1.1, spin: 1.2, bubble: 1.1 };

function fling(m, f, x, z, power) {
  if (!f.alive || f.bonk > 0 || f.y > 1.4) return false;
  const d = len(f.x - x, f.z - z) || 1;
  const k = power / Math.sqrt(f.mass) * (f.anchor > 0 ? ANCHOR : 1);
  f.vx = (f.x - x) / d * k; f.vz = (f.z - z) / d * k; f.vy = 7; f.y = Math.max(f.y, 0.06);
  f.dash = 0; f.slam = false; f.bonk = 0.9;
  m.events.push({ type: 'boss-hit', x: f.x, z: f.z });
  return true;
}

function bossPrey(m, b) {
  let prey = null, bd = Infinity;
  for (const f of m.fighters) {
    if (!f.alive || f.bonk > 0) continue;  // go for someone it has not just hit
    const d = len(f.x - b.x, f.z - b.z);
    if (d < bd) { bd = d; prey = f; }
  }
  return prey;
}

function stepRampage(m, dt) {
  const b = m.boss, lim = HALF - BOSS_R;
  for (const f of m.fighters) f.bonk -= dt;
  b.mt -= dt;
  const prey = bossPrey(m, b);
  if (b.phase === 'walk') {
    if (prey) { const d = len(prey.x - b.x, prey.z - b.z) || 1; b.vx += (prey.x - b.x) / d * 14 * dt; b.vz += (prey.z - b.z) / d * 14 * dt; }
    const sp = len(b.vx, b.vz);
    if (sp > 4.5) { b.vx *= 4.5 / sp; b.vz *= 4.5 / sp; }
    if (b.mt <= 0) {
      if (!b.queue.length) {  // all four, in a fresh order each round
        b.queue = Object.keys(BOSS_MOVES).map(k => [m.rand(), k]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
      }
      b.move = b.queue.shift(); b.phase = 'wind'; b.mt = WIND[b.move]; b.waves = 0;
      const t = prey || { x: 0, z: 0 };
      b.tx = Math.max(-lim, Math.min(lim, t.x)); b.tz = Math.max(-lim, Math.min(lim, t.z));
      m.events.push({ type: 'boss-move', move: b.move });
    }
  } else if (b.phase === 'wind') {
    b.vx *= Math.exp(-8 * dt); b.vz *= Math.exp(-8 * dt);
    if (b.mt <= 0) {
      b.phase = 'act'; b.mt = ACT[b.move];
      const dx = b.tx - b.x, dz = b.tz - b.z, d = len(dx, dz) || 1;
      if (b.move === 'dash') { b.vx = dx / d * 13; b.vz = dz / d * 13; }
      if (b.move === 'press') { b.vx = dx / ACT.press; b.vz = dz / ACT.press; }
    }
  } else {
    if (b.move === 'press') b.y = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - b.mt / ACT.press))) * 6;
    if (b.move === 'spin') for (const f of m.fighters) {
      if (len(f.x - b.x, f.z - b.z) < 3.4 + radius(f)) fling(m, f, b.x, b.z, 19);
    }
    if (b.move === 'bubble' && b.waves < 3 && b.mt <= ACT.bubble - b.waves * 0.4) {
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 + b.waves * 0.31;
        m.shots.push({ x: b.x + Math.cos(a), z: b.z + Math.sin(a), vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, owner: -1, life: 1.2, power: 17, size: 1.9 });
      }
      b.waves++;
      m.events.push({ type: 'boss-bubble', x: b.x, z: b.z });
    }
    if (b.mt <= 0) {
      if (b.move === 'press') {
        b.y = 0; b.vx = b.vz = 0;
        for (const f of m.fighters) if (len(f.x - b.x, f.z - b.z) < 3.2 + radius(f)) fling(m, f, b.x, b.z, 22);
        m.events.push({ type: 'boss-press', x: b.x, z: b.z });
      }
      b.phase = 'walk'; b.mt = 1.3; b.move = '';
    }
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
  if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; b.vx *= -1; }
  if (Math.abs(b.z) > lim) { b.z = Math.sign(b.z) * lim; b.vz *= -1; }
  if (b.y < 1.4) for (const f of m.fighters) {
    if (len(f.x - b.x, f.z - b.z) > BOSS_R + radius(f)) continue;
    if (fling(m, f, b.x, b.z, b.move === 'dash' && b.phase === 'act' ? 23 : 17)) hurt(m, 6 + Math.min(8, f.boost * 0.16));  // the faster you spin, the harder you hit it
  }
}

function stepBoss(m, dt) {
  const b = m.boss;
  if (b.state === 'gone') return;
  b.t -= dt;
  if (b.state === 'wait') {
    if (b.t > 0) return;
    b.state = 'warn'; b.t = 3.2; b.x = 0; b.z = -0.8;
    m.shots = []; m.bolts = [];
    m.events.push({ type: 'boss-warn' });
  } else if (b.state === 'warn') {
    if (b.t > 0) return;
    blast(m, b.x, b.z, -1, 3, 18);
    b.state = 'roar'; b.t = 1.5; b.vx = b.vz = 0;
    m.events.push({ type: 'boss-land', x: b.x, z: b.z });
  } else if (b.state === 'roar') {
    if (b.t > 0) return;
    b.state = 'rampage'; b.t = 35; b.phase = 'walk'; b.mt = 1.5;
    m.events.push({ type: 'boss-fight' });
  } else if (b.state === 'rampage') {
    stepRampage(m, dt);
    if (b.state === 'rampage' && b.t <= 0) { b.state = 'leave'; b.t = 1.2; b.y = 0; b.move = ''; b.phase = 'walk'; m.shots = []; m.events.push({ type: 'boss-leave', x: b.x, z: b.z }); }
  } else if (b.t <= 0) b.state = 'gone';
}

const BUSY_HASHI = 20;  // seconds; after this the chopsticks come far more often

// Up to three people reach at once: one until 20s, two from then, three from 35s.
const HASHI_WAVES = [0, BUSY_HASHI, 35];  // seconds at which each extra pair of chopsticks joins

function stepHashi(m, dt) {
  const clock = m.time - m.raided + m.hashiSkip;
  if (m.hashi.every(h => h.state === 'idle')) {
    m.hashiWait -= dt;
    if (clock > BUSY_HASHI) m.hashiWait = Math.min(m.hashiWait, 3);
    if (m.hashiWait > 0) return;
    const prey = real(m);
    const hands = Math.min(HASHI_WAVES.filter(t => clock >= t).length, prey.length);
    if (!hands) return;
    for (let i = 0; i < hands; i++) {
      const target = prey.splice(Math.floor(m.rand() * prey.length), 1)[0];
      Object.assign(m.hashi[i], { state: 'warn', t: 1.7, target, x: target.x, z: target.z });
    }
    m.events.push({ type: 'warn', hands });
    return;
  }
  for (const h of m.hashi) if (h.state !== 'idle') stepHand(m, h, dt);
  if (m.hashi.every(h => h.state === 'idle')) m.hashiWait = clock > BUSY_HASHI ? 1.5 + m.rand() * 1.5 : 8 + m.rand() * 5;
}

function stepHand(m, h, dt) {
  h.t -= dt;
  if (h.state === 'warn') {
    // follows its prey, then stops so there is time to get away
    if (h.t > 0.75 && h.target.alive) {
      const k = Math.min(1, dt * 5);
      h.x += (h.target.x - h.x) * k; h.z += (h.target.z - h.z) * k;
    }
    if (h.t > 0) return;
    let caught = null, bd = 1.0;
    for (const f of m.fighters) {
      if (!f.alive) continue;
      const d = len(f.x - h.x, f.z - h.z);
      if (d < bd && d < (person(m, f) ? 0.8 : 1.0)) { bd = d; caught = f; }
    }
    if (caught) eliminate(m, caught, 'grab');
    else m.events.push({ type: 'miss' });
    h.state = 'leave'; h.t = 1.0; h.caught = caught;
  } else if (h.t <= 0) { h.state = 'idle'; h.caught = null; }
}

export function step(m, dt) {
  if (m.over) return;
  m.time += dt;
  const co = raid(m);
  if (co) m.raided += dt;
  const clock = m.time - m.raided;  // the raid does not count toward overtime
  const sudden = clock > SUDDEN_DEATH;
  for (const f of m.fighters) {
    if (!f.alive) continue;
    f.dash -= dt; f.guard -= dt; if (f.anchor > 0) f.anchor -= dt; f.big -= dt; f.giant -= dt;
    if (f.clone) {
      f.life -= dt;
      if (f.life <= 0) { eliminate(m, f, 'vanish'); continue; }
    }
    f.gauge = Math.min(100, f.gauge + dt * 7);
    let ax = -f.x * 0.75 - f.z * 0.4, az = -f.z * 0.75 + f.x * 0.4;  // bowl + swirl
    const foe = co ? (m.boss.state === 'rampage' ? m.boss : null) : nearestEnemy(m, f);
    if (co && !foe) { const calm = Math.exp(-3 * dt); f.vx *= calm; f.vz *= calm; }  // hold still for the entrance
    if (foe && f.dash <= 0) {
      const d = len(foe.x - f.x, foe.z - f.z) || 1;
      const pull = f.stick ? f.seek * 0.2 : f.seek;  // the stick has the say
      ax += (foe.x - f.x) / d * pull; az += (foe.z - f.z) / d * pull;
    }
    if (f.stick) { ax += f.stick[0] * STICK_PUSH; az += f.stick[1] * STICK_PUSH; }
    const air = f.y > 0 || f.vy > 0;  // anything above the floor still has to come down
    if (air) { ax = 0; az = 0; }
    const damp = Math.exp(-(air || f.dash > 0 ? 0.25 : 1.1) * dt);
    f.vx = (f.vx + ax * dt) * damp; f.vz = (f.vz + az * dt) * damp;
    const sp = len(f.vx, f.vz);
    if (sp > 28) { f.vx *= 28 / sp; f.vz *= 28 / sp; }
    if (air) {
      f.vy -= 24 * dt; f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = f.vy < -5 ? -f.vy * 0.4 : 0;  // bounce once or twice
        if (f.slam) {
          f.slam = false; f.vy = 0; f.vx *= 0.2; f.vz *= 0.2;
          blast(m, f.x, f.z, f.owner, 3.4, 31);
          m.events.push({ type: 'slam', f, x: f.x, z: f.z });
        } else m.events.push({ type: 'land', x: f.x, z: f.z });
      }
    }
    if (person(m, f) || (!m.online && f.isPlayer)) {
      f.idle += dt;
      if (f.idle > LET_GO) f.boost = Math.max(0, f.boost - LET_GO_RATE * Math.min(dt, f.idle - LET_GO));
    } else for (f.idle += dt; f.idle >= FADE_EVERY; f.idle -= FADE_EVERY) f.boost = Math.max(0, f.boost - 1);
    const fast = 1 + f.boost / 100;
    f.x += f.vx * dt * fast; f.z += f.vz * dt * fast;

    const lim = HALF - radius(f);
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) {
      if (Math.abs(f[p]) <= lim || f[p] * f[v] <= 0) continue;
      const limit = co ? 99 : (f.guard > 0 ? 99 : f.dash > 0 ? 22 : f.y > 0.7 ? ESCAPE_SPEED * 0.72 : ESCAPE_SPEED) * (sudden ? Math.max(0.35, 0.75 - (clock - SUDDEN_DEATH) * 0.025) : 1);
      const hold = person(m, f) ? (clock < GRACE ? 99 : FOOTING) : 1;
      if (Math.abs(f[v]) > limit * hold) { eliminate(m, f, 'ringout'); break; }
      f[p] = Math.sign(f[p]) * lim; f[v] *= -0.92;
    }
  }
  stepSpecials(m, dt);
  const live = m.fighters.filter(f => f.alive);
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) collide(m, live[i], live[j]);

  for (const f of m.fighters) {
    if (f.human || f.clone || !f.alive) continue;
    if (m.rand() < Math.min(4, 1.2 + 0.4 * (m.round - 1)) * dt) tap(m, f);
    if (f.gauge >= 100) {
      f.think -= dt;
      if (f.think <= 0) { useSpecial(m, f); f.think = 0.4 + m.rand() * 1.8; }
    }
  }
  if (co) { for (const h of m.hashi) { h.state = 'idle'; h.caught = null; } m.hashiWait = Math.max(m.hashiWait, 4); }
  else stepHashi(m, dt);
  stepBoss(m, dt);
  // beating the lobster ends the match, and everyone wins it
  if (m.boss.beaten && m.boss.state === 'gone') return finish(m, m.online ? null : m.fighters[0]);

  const left = real(m);
  if (m.online) {
    if (left.length <= 1 || !left.some(f => f.human)) finish(m, left.length === 1 ? left[0] : null);
  } else if (!m.fighters[0].alive) finish(m, null);
  else if (left.length === 1) finish(m, left[0]);
}

function finish(m, winner) {
  m.over = true; m.winner = winner;
  m.events.push({ type: 'over', winner });
}

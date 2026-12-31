// Battle rules only: no rendering, so balance can be tested in Node.
export const HALF = 4.5;          // half width of the box
export const RIM = 2;            // the walls only reach this high; above it you can fly out
export const ESCAPE_SPEED = 27;  // hitting a wall faster than this = ring out
export const BOOST_MAX = 50;     // percent
export const BOSS_ODDS = 1 / 60;  // how often the Ise lobster crashes a match
export const HEAT_MAX = 8;       // momentum steps, one for each time you drive into a rival
const HEAT_HOLD = 4;             // seconds without a hit before it starts to cool
const HEAT_COOL = 1.2;           // then one step goes this often
const HEAT_GAP = 0.45;           // one clash cannot count twice
const FLICK = 0.35;              // how long a snap of the stick stays "just now"
export const SUDDEN_DEATH = 32;   // seconds
// People get some slack against the computer's dishes, so a match is not over in a blink.
export const GRIP = 0.78;         // share of a knockback a person takes
export const FOOTING = 1.25;     // how much harder a person is to throw out
export const GRACE = 5;           // seconds at the start when nobody a person holds can fall out
const STICK_PUSH = 13;            // how hard the stick drives
const person = (m, f) => !f.clone && (m.online ? f.human : f.isPlayer);
const grip = (m, f) => person(m, f) ? GRIP : 1;
// The stick, each way from -1 to 1. Snapping it hard over is what lands a critical hit.
export function move(f, x, z) {
  const d = Math.hypot(x, z) || 1, k = d > 1 ? 1 / d : 1;
  const on = Number.isFinite(d) && d > 0.12, [px, pz] = f.lean || [0, 0], before = Math.hypot(px, pz);
  if (on && d * k > 0.8 && f.flickWait <= 0 && (before < 0.45 || (x * px + z * pz) / (d * before) < 0.3)) { f.flick = FLICK; f.flickWait = 0.9; }
  f.lean = on ? [x * k, z * k] : null;
  f.stick = f.lean;
}
function heatUp(m, f) {
  if (m.time - f.gainAt < HEAT_GAP) return;
  f.gainAt = m.time; f.coolAt = m.time + HEAT_HOLD;
  if (f.heat >= HEAT_MAX) return;
  f.heat++; f.boost = f.heat / HEAT_MAX * BOOST_MAX;
  if (f.heat === HEAT_MAX) m.events.push({ type: 'fever', f, x: f.x, z: f.z });
}
const setHeat = (f, n) => { f.heat = n; f.boost = n / HEAT_MAX * BOOST_MAX; };
const struck = (m, f, by) => { if (by >= 0) { f.lastHit = by; f.hitAt = m.time; } };
// How good the computer's dishes are, 1 (gentle) to 5 (fierce). 3 is the everyday one.
// drive: how hard they use the stick / react: seconds between choices / care: keeping off the edge and
// away from chopsticks / crit: chance a clash is a clean hit / hunt: how often they pick on a person
export const LEVELS = [null,
  { weight: 0.9,  drive: 0,    react: 0.6,  care: 0,   crit: 0.02, hunt: 0,   wait: 2.4 },
  { weight: 0.97, drive: 0.3,  react: 0.45, care: 0.3, crit: 0.05, hunt: 0,   wait: 1.9 },
  { weight: 1.05, drive: 0.65, react: 0.28, care: 0.7, crit: 0.12, hunt: 0.2, wait: 1.2 },
  { weight: 1.15, drive: 0.82, react: 0.18, care: 0.85, crit: 0.22, hunt: 0.5, wait: 0.7 },
  { weight: 1.28, drive: 1,    react: 0.1,  care: 1,   crit: 0.34, hunt: 0.75, wait: 0.3 },
];
export const levelFor = streak => streak >= 4 ? 5 : streak >= 2 ? 4 : streak <= -5 ? 1 : streak <= -3 ? 2 : 3;  // wins (+) or losses (-) in a row

export const KINDS = {
  ebi:       { name: 'えび',     special: '腰曲がりの猛進', luck: '長寿', color: '#ff6a26', desc: '炎をまとって一直線に突っ込む',       r: 0.68, mass: 1.75, seek: 3.2 },
  kuromame:  { name: 'くろまめ',     special: 'まめまめの爆撃', luck: '健康で勤勉',       color: '#b56bff', desc: '小豆が四粒。ぶつかると爆発する',     r: 0.62, mass: 2.19, seek: 2.6 },
  kamaboko:  { name: 'かまぼこ',     special: '魔よけの波動', luck: '魔よけ',     color: '#ff5f93', desc: '周りを弾き、しばらくはね返す。発動中はほぼ吹っ飛ばない',       r: 0.70, mass: 1.60, seek: 2.4 },
  datemaki:  { name: 'だてまき',   special: '知恵巻きの旋風', luck: '学問成就',     color: '#ffc21f', desc: '太くなって、竜巻で押し勝つ',         r: 0.72, mass: 2.19, seek: 2.3 },
  gomame:    { name: 'ごまめ',   special: '豊作の連撃', luck: '五穀豊穣',   color: '#ff3b2f', desc: '群れで三回、続けて突き刺さる',       r: 0.64, mass: 1.10, seek: 3.0 },
  kinton:    { name: 'くりきんとん', special: '小判の雨', luck: '金運', color: '#ffe45c', desc: '相手の頭上に、小判を何枚も降らせる', r: 0.72, mass: 1.37, seek: 2.4 },
  kazunoko:  { name: 'かずのこ',   special: '子だくさんの乱舞', luck: '子孫繁栄', color: '#fff27a', desc: '黄金の粒を二連射。当たれば大きく吹っ飛ぶ',             r: 0.68, mass: 1.86, seek: 2.7 },
  konbu:     { name: 'こぶまき', special: 'よろこびの渦潮', luck: '喜びごと',   color: '#3fe0a0', desc: '引き寄せてから、まとめて吹っ飛ばす', r: 0.68, mass: 1.41, seek: 2.6 },
  tai:       { name: 'たい',       special: 'おめでたの祝砲', luck: 'めでたさ',   color: '#ff5468', desc: '特大の祝い玉で相手を撃ち抜く',     r: 0.72, mass: 1.91, seek: 2.5 },
  renkon:    { name: 'れんこん', special: '見通しの落雷',   luck: '先の見通し', color: '#6fd8ff', desc: '相手の頭上に雷を落とす',           r: 0.70, mass: 1.42, seek: 2.6 },
  yatsu:     { name: 'やつがしら',     special: '七転び八起き',   luck: '立身出世',   color: '#d9a06a', desc: '大きくなる。場外に落ちても一度だけ戻る',     r: 0.70, mass: 1.53, seek: 2.6, like: ['revive'] },
  namasu:    { name: 'こうはくなます', special: '水引きの早業', luck: '家内安全',   color: '#ff9a8a', desc: '瞬時に回り込んで、外へ突き出す',   r: 0.66, mass: 1.05, seek: 2.6 },
  // seasonal dishes, won from the capsule toy
  kagami:    { name: 'かがみもち',     special: '鏡開きの大震撼', luck: '円満',     color: '#ffe9c0', desc: '高く跳んで落ち、そのまま大きくなる', r: 0.74, mass: 1.85, seek: 2.4 },
  shiruko:   { name: 'おしるこ', special: '湯けむりの大波', luck: 'ほっこり', color: '#e0705a', desc: '周りを弾いて、熱々の粒を飛ばす',     r: 0.70, mass: 1.50, seek: 2.5 },
  sakura:    { name: 'はなびらもち', special: '初釜の花吹雪',   luck: 'ご縁',     color: '#ff9ac2', desc: '花びらで引き寄せて、吹き飛ばす',     r: 0.66, mass: 1.30, seek: 2.8 },
  oden:      { name: 'おでん',   special: '縮み汁',   luck: 'ぬくもり', color: '#e8a63a', desc: '相手を小さく、軽くする',   r: 0.72, mass: 1.45, seek: 2.8, like: ['shrink'] },
  tsukimi:   { name: 'きんかん',     special: '金運の三つ子',   luck: '金冠',     color: '#ffa21f', desc: '三つに分かれて、ぶつかるとはじける', r: 0.68, mass: 1.60, seek: 2.6 },
  ehou:      { name: 'えほうまき',   special: '恵方の一本道',   luck: '福招き',   color: '#7ad06a', desc: '速く、長く、まっすぐ突き抜ける',     r: 0.70, mass: 1.55, seek: 3.0 },
  ozoni:     { name: 'おぞうに',     special: '雲隠れ',   luck: '家族団らん', color: '#f3e3b5', desc: 'しばらく姿を消して、強くぶつかる', r: 0.70, mass: 1.45, seek: 2.6, like: ['hide'] },
  soba:      { name: 'としこしそば', special: 'お箸召喚', luck: '長寿延命',   color: '#c9a878', desc: '箸を呼んで、狙った相手をつまませる',     r: 0.70, mass: 1.40, seek: 2.8, like: ['tongs'] },
  nanakusa:  { name: 'ななくさがゆ',   special: '七草の大回し',   luck: '無病息災',   color: '#a8d86a', desc: '引き寄せながら、どっしり踏ん張る',     r: 0.72, mass: 1.55, seek: 2.4, like: ['konbu', 'kamaboko'] },
  mikan:     { name: 'みかん',     special: 'つるつる氷',   luck: '子宝',       color: '#ff8a12', desc: '相手の足元を凍らせて、滑らせる',       r: 0.66, mass: 1.35, seek: 2.9, like: ['ice'] },
  kuwai:     { name: 'くわい',     special: '置き土産', luck: '立身出世',   color: '#8fb0c8', desc: '床に地雷を置く。踏んだ相手が吹っ飛ぶ',             r: 0.68, mass: 1.50, seek: 2.6, like: ['mine'] },
  chorogi:   { name: 'ちょろぎ',   special: 'ものまね', luck: '長生き',     color: '#ff5a6e', desc: '相手が最後に使った技をまねる',             r: 0.62, mass: 1.20, seek: 3.2, like: ['copy'] },
  nishiki:   { name: 'にしきたまご',   special: 'ちゃぶ台返し',     luck: '財宝',       color: '#ffe266', desc: '重箱を跳ね上げて、みんなを宙に飛ばす',           r: 0.70, mass: 1.50, seek: 2.4, like: ['quake'] },
  hamaguri:  { name: 'はまぐり',         special: '仕切り板', luck: '良縁',       color: '#d9b8a0', desc: '板を立てて、身を守り、相手を跳ね返す',         r: 0.68, mass: 1.75, seek: 2.3, like: ['wall'] },
  buri:      { name: 'ぶり',         special: '一本釣り', luck: '出世',       color: '#7a9ad8', desc: '近くの相手を引っかけ、後ろへ放り投げる',   r: 0.74, mass: 1.70, seek: 2.6, like: ['hook'] },
  awabi:     { name: 'あわび',     special: '倍返し',     luck: '不老長寿',   color: '#6fe0c8', desc: '構えている間にぶつかった相手を、倍の力で弾く',         r: 0.72, mass: 1.60, seek: 2.4, like: ['counter'] },
};
export const ORDER = Object.keys(KINDS);

// Online: four seats, some held by people, the rest by the computer.
export function createOnline(kinds, humans, rand = Math.random) {
  const m = createMatch(kinds[0], 1, rand, kinds.slice(1), 3);
  m.online = true;
  m.fighters.forEach((f, i) => {
    f.human = humans[i];
    f.mass = KINDS[f.kind].mass; f.seek = KINDS[f.kind].seek;  // nobody gets a handicap
  });
  return m;
}

export function createMatch(playerKind, round = 1, rand = Math.random, rivals = null, level = 3) {
  // three rivals drawn from the rest of the box
  const others = rivals || ORDER.filter(k => k !== playerKind).map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]);
  const spots = [[0, 2.9], [-2.9, 0], [0, -2.9], [2.9, 0]];
  const fighters = [playerKind, ...others].map((kind, i) => {
    const k = KINDS[kind];
    const boost = i === 0 ? 1 : LEVELS[level].weight;
    return {
      id: i, kind, isPlayer: i === 0, human: i === 0, clone: false, owner: i,
      x: spots[i][0], z: spots[i][1], vx: 0, vz: 0,
      r: k.r, mass: k.mass * boost, seek: k.seek * boost, slam: false, combo: 0, comboWait: 0, volley: 0, volleyWait: 0, vortex: 0, giant: 0, blink: 0, blinkWait: 0,
      stick: null, frozen: 0, spin: 100, gauge: 20, alive: true, y: 0, vy: 0, boost: 0, heat: 0, coolAt: 0, gainAt: -9, flick: 0, flickWait: 0, lean: null, lastHit: -1, hitAt: -9,
      dash: 0, guard: 0, big: 0, bonk: 0, life: 0, think: rand() * 1.5,
      hidden: 0, counter: 0, small: 0, again: 0, revived: false,
    };
  });
  return {
    fighters, level, time: 0, round, rand, over: false, winner: null, events: [],
    hashi: [0, 1, 2].map(() => ({ state: 'idle', t: 0, x: 0, z: 0 })), hashiWait: rig.hashi ? 2 : 9 + rand() * 4, hashiSkip: rig.hashi,
    shots: [], bolts: [], coins: [], traps: [], ice: [], walls: [], casts: {}, kos: [0, 0, 0, 0], mochi: { on: false, t: 0, x: 0, z: 0, y: 0 }, mochiWait: 6,
    raided: 0, boss: { hp: BOSS_HP, beaten: false, state: rig.boss || rand() < BOSS_ODDS ? 'wait' : 'gone', t: 0, x: 0, z: 0, vx: 0, vz: 0, y: 0, phase: 'walk', move: '', mt: 0, tx: 0, tz: 0, queue: [], waves: 0, kx: 0, kz: 0, hop: 0, vhop: 0 },
  };
}

const len = (x, z) => Math.hypot(x, z);
export const radius = f => f.r * (f.giant > 0 ? 1.6 : f.big > 0 ? 1.25 : 1) * (f.small > 0 ? 0.65 : 1);
const frail = f => (f.small > 0 ? 1.6 : 1);  // shrunk dishes fly further
const real = m => m.fighters.filter(f => f.alive && !f.clone);

function nearestEnemy(m, f) {
  let best = null, bd = Infinity;
  for (const o of m.fighters) {
    if (!o.alive || o.owner === f.owner || o.hidden > 0) continue;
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

const ANCHOR = 0.1;  // share of a knockback that 魔よけの波動 lets through

// Everything within reach is thrown outward from (x, z).
function blast(m, x, z, owner, radiusOf, speed, lift) {
  if (owner !== -1 && raid(m)) return;
  for (const f of m.fighters) {
    if (!f.alive || f.owner === owner) continue;
    const dx = f.x - x, dz = f.z - z, d = len(dx, dz) || 1;
    if (d > radiusOf + radius(f)) continue;
    const k = grip(m, f) * frail(f) * speed / Math.sqrt(f.mass) * (f.anchor > 0 ? ANCHOR : 1) * (f.guard > 0 ? 0.3 : 1) * (f.giant > 0 ? 0.4 : f.big > 0 ? 0.65 : 1);
    struck(m, f, owner);
    f.vx = dx / d * k; f.vz = dz / d * k; f.vy = lift || Math.min(9, 3 + k * 0.3); f.y = Math.max(f.y, 0.06);
    f.dash = 0; f.combo = 0; f.volley = 0; f.blink = 0; f.slam = false;
  }
}

function lunge(m, f, speed, time) {
  const foe = nearestEnemy(m, f);
  if (!foe) return;
  const dx = foe.x + foe.vx * 0.1 - f.x, dz = foe.z + foe.vz * 0.1 - f.z, d = len(dx, dz) || 1;
  f.vx = dx / d * speed; f.vz = dz / d * speed; f.dash = time;
}

const rivals = (m, f) => m.fighters.filter(o => o.alive && !o.clone && o.owner !== f.owner);

function perform(m, f, how) {
  if (how === 'ebi') {
    lunge(m, f, 16, 0.7);
  } else if (how === 'kuromame') {
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + m.rand();
      m.fighters.push({
        ...f, id: m.fighters.length, clone: true, isPlayer: false, human: false,
        r: 0.42, mass: 0.7, stick: null, lean: null, heat: 0, boost: 0, flick: 0, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, y: 0, vy: 0,
        seek: 7, life: 8, dash: 0, guard: 0, big: 0, bonk: 0, slam: false,
      });
    }
  } else if (how === 'kamaboko') {
    blast(m, f.x, f.z, f.owner, 2.4, 15); f.guard = 2.4; f.anchor = 2.4;
  } else if (how === 'datemaki') {
    blast(m, f.x, f.z, f.owner, 2.0, 14); f.big = 4;
  } else if (how === 'gomame') {
    f.combo = 3; f.comboWait = 0;
  } else if (how === 'kinton') {
    f.rain = 5; f.rainWait = 0; f.guard = 1.4;
  } else if (how === 'kazunoko') {
    f.volley = 2; f.volleyWait = 0; f.guard = 1.4;
  } else if (how === 'tai') {
    f.guard = 1;
    for (const o of m.fighters) {
      if (!o.alive || o.clone || o.owner === f.owner) continue;
      const a = Math.atan2(o.z - f.z, o.x - f.x);
      m.shots.push({ x: f.x, z: f.z, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, owner: f.owner, life: 1.4, power: 32, size: 2.6 });
    }
  } else if (how === 'renkon') {
    f.guard = 1;
    for (const o of m.fighters) if (o.alive && !o.clone && o.owner !== f.owner) m.bolts.push({ x: o.x, z: o.z, t: 0.6, owner: f.owner, target: o });
  } else if (how === 'yatsu') {
    blast(m, f.x, f.z, f.owner, 2.0, 14); f.giant = 4.5;
  } else if (how === 'namasu') {
    f.blink = 1; f.blinkWait = 0; f.guard = 0.6;
  } else if (how === 'konbu' || how === 'sakura') {
    f.vortex = 1.3; f.guard = 1.3;
  } else if (how === 'kagami') {
    const foe = nearestEnemy(m, f), air = 0.95;
    f.slam = true; f.guard = 1.6; f.big = 4.5; f.y = 0.06; f.vy = 11.4;
    if (foe) { f.vx = (foe.x - f.x) / air * 1.1; f.vz = (foe.z - f.z) / air * 1.1; }
  } else if (how === 'shiruko') {
    blast(m, f.x, f.z, f.owner, 2.4, 17); f.guard = 1;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      m.shots.push({ x: f.x, z: f.z, vx: Math.cos(a) * 8, vz: Math.sin(a) * 8, owner: f.owner, life: 1.1 });
    }
  } else if (how === 'freeze') {
    f.guard = 1.2;
    if (!raid(m)) for (const o of m.fighters) {
      if (!o.alive || o.owner === f.owner || len(o.x - f.x, o.z - f.z) > 4) continue;
      o.frozen = 2.2; o.vx *= 0.2; o.vz *= 0.2; o.dash = 0; o.combo = 0;
      m.events.push({ type: 'freeze', x: o.x, z: o.z });
    }
  } else if (how === 'tsukimi') {
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + m.rand();
      m.fighters.push({
        ...f, id: m.fighters.length, clone: true, isPlayer: false, human: false, stick: null, lean: null, heat: 0, boost: 0, flick: 0,
        r: 0.45, mass: 0.8, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, y: 0, vy: 0, seek: 7, life: 8, dash: 0, guard: 0, big: 0, frozen: 0, slam: false,
      });
    }
  } else if (how === 'ehou') {
    lunge(m, f, 20, 0.9); f.guard = 0.9;
  } else if (how === 'mine') {
    // one where you stand, one on the way to each rival
    const spots = [[f.x, f.z]];
    for (const o of rivals(m, f)) { const dx = o.x - f.x, dz = o.z - f.z, d = len(dx, dz) || 1; spots.push([f.x + dx / d * Math.min(1.6, d * 0.6), f.z + dz / d * Math.min(1.6, d * 0.6)]); }
    for (const [x, z] of spots) m.traps.push({ x, z, owner: f.owner, t: 9, arm: 0.6 });
    m.traps = m.traps.slice(-10); f.guard = 1;
  } else if (how === 'ice') {
    for (const o of rivals(m, f)) m.ice.push({ x: o.x * 0.9, z: o.z * 0.9, r: 1.8, t: 6, owner: f.owner });
    m.ice = m.ice.slice(-6); f.guard = 1;
  } else if (how === 'wall') {
    // one towards the nearest rival, one at your back so you cannot be pushed out that way
    const foe = nearestEnemy(m, f);
    const a = foe ? Math.atan2(foe.z - f.z, foe.x - f.x) : Math.atan2(-f.z, -f.x), back = Math.atan2(f.z, f.x);
    for (const [dir, gap] of [[a, 1.3], [back, 1.2]]) {
      const lim = HALF - 0.3, x = Math.max(-lim, Math.min(lim, f.x + Math.cos(dir) * gap)), z = Math.max(-lim, Math.min(lim, f.z + Math.sin(dir) * gap));
      m.walls.push({ x, z, a: dir + Math.PI / 2, half: 1.3, t: 6, owner: f.owner });
    }
    m.walls = m.walls.slice(-6); f.guard = 1;
  } else if (how === 'hook') {
    const foe = nearestEnemy(m, f);
    f.guard = 1.2;
    if (foe && !raid(m)) {
      const dx = f.x - foe.x, dz = f.z - foe.z, d = len(dx, dz) || 1;
      const k = grip(m, foe) * frail(foe) * 21 / Math.sqrt(foe.mass) * (foe.anchor > 0 ? ANCHOR : 1);
      m.events.push({ type: 'hook', x: foe.x, z: foe.z, tx: f.x, tz: f.z });
      struck(m, foe, f.owner);
      foe.vx = dx / d * k; foe.vz = dz / d * k; foe.vy = 10; foe.y = Math.max(foe.y, 0.8);
      foe.dash = 0; foe.combo = 0; foe.volley = 0; foe.blink = 0; foe.slam = false;
    }
  } else if (how === 'hide') {
    f.hidden = 4.5;
  } else if (how === 'counter') {
    f.counter = 3;
  } else if (how === 'shrink') {
    f.guard = 1;
    if (!raid(m)) for (const o of rivals(m, f)) { o.small = 5; m.events.push({ type: 'shrink', x: o.x, z: o.z }); }
  } else if (how === 'quake') {
    f.guard = 1.4;
    if (!raid(m)) for (const o of m.fighters) {
      if (!o.alive || o.owner === f.owner) continue;
      const d = len(o.x, o.z), a = m.rand() * Math.PI * 2, ox = d > 0.3 ? o.x / d : Math.cos(a), oz = d > 0.3 ? o.z / d : Math.sin(a);
      const k = grip(m, o) * frail(o) * 15 / Math.sqrt(o.mass) * (o.anchor > 0 ? ANCHOR : 1);
      struck(m, o, f.owner);
      o.vx = ox * k * 0.15; o.vz = oz * k * 0.15; o.vy = 18; o.y = Math.max(o.y, 0.06); o.dash = 0; o.combo = 0; o.slam = false;
    }
    m.events.push({ type: 'quake' });
  } else if (how === 'tongs') {
    // two pairs at once, each dropping straight onto a rival
    const near = o => len(o.x - f.x, o.z - f.z);
    const foes = rivals(m, f).filter(o => !(o.hidden > 0)).sort((a, b) => near(a) - near(b));
    const hands = m.hashi.filter(h => h.state === 'idle');
    const n = raid(m) ? 0 : Math.min(2, foes.length, hands.length);
    f.guard = 1;
    for (let i = 0; i < n; i++) {
      const foe = foes[i];
      Object.assign(hands[i], { state: 'warn', t: 0.65, lock: 0.1, target: foe, x: foe.x, z: foe.z, by: f.owner });
      m.events.push({ type: 'summon', x: foe.x, z: foe.z });
    }
    if (!n) lunge(m, f, 16, 0.7);
  } else if (how === 'revive') {
    blast(m, f.x, f.z, f.owner, 2.0, 14); f.giant = 4.5;
    if (!f.revived) f.again = 1;
  }
}
export function useSpecial(m, f) {
  if (!f.alive || f.clone || f.gauge < 100 || f.y > 0.05 || m.over) return false;
  f.gauge = 0;
  hurt(m, 14);
  // the seasonal dishes are made of one or two of these moves
  let hows = KINDS[f.kind].like || [f.kind];
  if (hows.includes('copy')) {
    const last = Object.entries(m.casts).filter(([who]) => +who !== f.owner).map(e => e[1]).sort((a, b) => b.at - a.at)[0];
    hows = last ? last.hows : ['ebi'];  // nothing to copy yet: just charge
  } else m.casts[f.owner] = { hows, at: m.time };
  for (const how of hows) perform(m, f, how);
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
    if (f.rain > 0) {
      f.rainWait -= dt;
      if (f.rainWait <= 0) {  // one coin over every rival, a little off so it can be slipped
        f.rain--; f.rainWait = 0.35;
        for (const o of rivals(m, f)) m.coins.push({ x: o.x + (m.rand() - 0.5) * 0.4, z: o.z + (m.rand() - 0.5) * 0.4, t: 0.45, owner: f.owner, target: o });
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
        f.vx = ox * 16; f.vz = oz * 16; f.dash = 0.3; f.punch = 0.45;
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
  for (const t of m.traps) {
    t.t -= dt; t.arm -= dt;
    if (t.arm > 0 || t.t <= 0 || raid(m)) continue;
    if (!m.fighters.some(o => o.alive && o.owner !== t.owner && o.y < 0.3 && len(o.x - t.x, o.z - t.z) < radius(o) + 0.3)) continue;
    const d = len(t.x, t.z) || 1;
    blast(m, t.x - t.x / d * 0.3, t.z - t.z / d * 0.3, t.owner, 1.1, 29, 9.5);
    m.events.push({ type: 'boom', x: t.x, z: t.z }); t.t = 0;
  }
  m.traps = m.traps.filter(t => t.t > 0);
  for (const p of m.ice) p.t -= dt;
  m.ice = m.ice.filter(p => p.t > 0);
  for (const w of m.walls) {
    w.t -= dt;
    const ux = Math.cos(w.a), uz = Math.sin(w.a);
    const near = (x, z) => { const u = Math.max(-w.half, Math.min(w.half, (x - w.x) * ux + (z - w.z) * uz)); return [x - w.x - ux * u, z - w.z - uz * u]; };
    for (const o of m.fighters) {
      if (!o.alive || o.y > 0.9) continue;
      const [dx, dz] = near(o.x, o.z), d = len(dx, dz), min = radius(o) + 0.12;
      if (d >= min || d === 0) continue;
      const nx = dx / d, nz = dz / d, vn = o.vx * nx + o.vz * nz;
      o.x += nx * (min - d); o.z += nz * (min - d);
      if (vn >= 0) continue;
      const extra = o.owner === w.owner ? 0 : 5;
      o.vx += nx * (-2 * vn + extra); o.vz += nz * (-2 * vn + extra); o.dash = 0;
      m.events.push({ type: 'land', x: o.x, z: o.z });
    }
    for (const sh of m.shots) if (sh.owner !== w.owner && len(...near(sh.x, sh.z)) < 0.3) sh.life = 0;
  }
  m.walls = m.walls.filter(w => w.t > 0);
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
  for (const c of m.coins) {
    c.t -= dt;
    if (c.t > 0.2 && c.target.alive) { c.x += (c.target.x - c.x) * Math.min(1, dt * 8); c.z += (c.target.z - c.z) * Math.min(1, dt * 8); }
    if (c.t > 0) continue;
    const d = len(c.x, c.z) || 1;
    blast(m, c.x - c.x / d * 0.3, c.z - c.z / d * 0.3, c.owner, 0.7, 24);
    m.events.push({ type: 'coin', x: c.x, z: c.z });
  }
  m.coins = m.coins.filter(c => c.t > 0);
  for (const s of m.shots) {
    s.life -= dt; s.x += s.vx * dt; s.z += s.vz * dt;
    if (Math.abs(s.x) > HALF || Math.abs(s.z) > HALF) s.life = 0;
    if (s.life > 0 && s.owner !== -1 && m.boss.state === 'rampage' && len(s.x - m.boss.x, s.z - m.boss.z) < BOSS_R) { s.life = 0; knock(m, s.x, s.z, 4, 0); hurt(m, 3); }
    for (const f of m.fighters) {
      if (s.life <= 0 || !f.alive || f.owner === s.owner || f.y > 0.8) continue;
      if (len(f.x - s.x, f.z - s.z) > radius(f) + 0.22 * (s.size || 1)) continue;
      if (raid(m) && s.owner !== -1) break;
      const k = grip(m, f) * frail(f) * (s.power || 24) / Math.sqrt(f.mass) * (f.anchor > 0 ? ANCHOR : 1) * (f.guard > 0 ? 0.3 : 1) * (f.big > 0 ? 0.65 : 1);
      struck(m, f, s.owner);
      f.vx = s.vx / 9 * k; f.vz = s.vz / 9 * k; f.vy = 6; f.y = Math.max(f.y, 0.06); s.life = 0;
      m.events.push({ type: 'pip', x: s.x, z: s.z });
    }
  }
  m.shots = m.shots.filter(s => s.life > 0);
}

function eliminate(m, f, how) {
  if (how === 'ringout' && f.again && !f.clone) {  // 七転び八起き: back in from above, once
    f.again = 0; f.revived = true;
    m.events.push({ type: 'revive', f, x: f.x, z: f.z });
    f.x = 0; f.z = 0; f.vx = 0; f.vz = 0; f.y = 5; f.vy = 0; f.guard = 2; f.dash = 0; f.slam = false;
    return;
  }
  f.alive = false;
  // whoever hit it last, not long ago, gets the credit
  const by = how === 'ringout' && !f.clone && m.time - f.hitAt < 3 ? f.lastHit : -1;
  if (by >= 0) m.kos[by]++;
  m.events.push({ type: how, f, x: f.x, z: f.z, vx: f.vx, vz: f.vz, by, n: by >= 0 ? m.kos[by] : 0 });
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
  // who is driving into whom, and whether either of them timed it
  const va = a.vx * nx + a.vz * nz, vb = -(b.vx * nx + b.vz * nz), lead = va > vb ? a : b;
  const timed = (f, ex, ez) => person(m, f) ? f.flick > 0 && !!f.stick && (f.stick[0] * ex + f.stick[1] * ez) / len(...f.stick) > 0.55 : m.rand() < LEVELS[m.level].crit;
  const critA = timed(a, nx, nz), critB = timed(b, -nx, -nz);
  const smash = lead.heat >= HEAT_MAX;
  const force = f => ((f === a ? critA : critB) ? 1.7 : 1) * (smash && f === lead ? 1.7 : 1);
  const push = (f, other, sign) => {
    let k = kick * other.mass / (f.mass + other.mass) * (1 + other.boost / 100 * 0.6);
    if (f.big > 0) k *= 0.65;            // too big to be thrown far
    if (other.big > 0) k *= 1.2;
    if (f.giant > 0) k *= 0.4;
    if (other.giant > 0) k *= 1.6;
    if (other.guard > 0) k *= 2.0;
    if (other.dash > 0) k *= 2.1;
    if (other.hidden > 0) k *= 1.7;     // hit out of nowhere
    if (other.small > 0) k *= 0.6;
    k *= frail(f);
    if (other.counter > 0) k = Math.max(k, kick) * 2.4;
    if (f.counter > 0) k = 0;
    if (f.guard > 0 || f.dash > 0) k *= 0.6;   // the attacker bounces too
    if (f.anchor > 0) k *= ANCHOR;
    if (other.punch > 0) k *= 1.9;      // 水引きの早業
    k *= grip(m, f) * force(other);
    if (force(f) > 1) k *= 0.6;          // a clean hit barely bounces back
    struck(m, f, other.owner);
    f.vx += sign * nx * k - sign * nz * 0.7;
    f.vz += sign * nz * k + sign * nx * 0.7;
    f.gauge = Math.min(100, f.gauge + 9);
    // knocked into the air: the harder the hit, the higher the flight
    if (f.y <= 0.05) f.vy = other.punch > 0 ? 10 : Math.min(9, 2 + k * 0.42);
  };
  push(a, b, -1); push(b, a, 1);
  for (const f of [a, b]) if (f.counter > 0) { f.counter = 0; f.hidden = 0; m.events.push({ type: 'countered', x: f.x, z: f.z }); }
  a.hidden = Math.min(a.hidden, 0.4); b.hidden = Math.min(b.hidden, 0.4);  // a hit gives you away
  const hx = a.x + nx * radius(a), hz = a.z + nz * radius(a);
  m.events.push({ type: 'hit', x: hx, z: hz, power: closing, a, b });
  if (critA) { a.flick = 0; m.events.push({ type: 'crit', f: a, x: hx, z: hz }); }
  if (critB) { b.flick = 0; m.events.push({ type: 'crit', f: b, x: hx, z: hz }); }
  if (smash) { setHeat(lead, 2); lead.gainAt = m.time; lead.coolAt = m.time + HEAT_HOLD; m.events.push({ type: 'smash', f: lead, x: hx, z: hz }); }
  else heatUp(m, lead);
}

// A giant Ise lobster drops in the moment a rare raid match starts: everyone takes it on together.
export const BOSS_R = 1.5;
export const BOSS_HP = 1150;
const BOSS_STAY = 75;  // seconds before it goes home unbeaten
const enraged = b => b.hp < BOSS_HP / 2;  // at half strength it stops holding back
export const rig = { boss: false, hashi: 0 };  // for the owner's test matches: force the raid, or skip ahead for chopsticks
export const raid = m => m.boss.state !== 'wait' && m.boss.state !== 'gone' && m.boss.state !== 'leave';

function hurt(m, amount) {
  const b = m.boss;
  if (b.state !== 'rampage') return;
  const calm = !enraged(b);
  b.hp = Math.max(0, b.hp - amount);
  if (calm && enraged(b) && b.hp > 0) m.events.push({ type: 'boss-rage', x: b.x, z: b.z });
  if (b.hp > 0) return;
  b.state = 'down'; b.t = 2.2; b.beaten = true; b.y = 0; b.move = ''; b.phase = 'walk';
  m.shots = [];
  m.events.push({ type: 'boss-down', x: b.x, z: b.z });
}

// Its four moves. Each is announced by a wind-up, so it can be dodged.
export const BOSS_MOVES = { dash: '突進', press: 'のしかかり', spin: '大回転', bubble: '泡の乱れ撃ち' };
const WIND = { dash: 0.75, press: 0.55, spin: 0.75, bubble: 0.6 };
const ACT = { dash: 1.0, press: 1.1, spin: 1.2, bubble: 1.1 };

// A blow sends the lobster flying away from whoever landed it. It only moves it: damage and its own moves are as before.
function knock(m, x, z, power, lift) {
  const b = m.boss, d = len(b.x - x, b.z - z) || 1;
  b.kx = (b.x - x) / d * power; b.kz = (b.z - z) / d * power;
  b.vhop = Math.max(b.vhop, lift);
}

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
  const b = m.boss, lim = HALF - BOSS_R, rage = enraged(b), pace = rage ? 7 : 5.5;
  for (const f of m.fighters) f.bonk -= dt;
  b.mt -= dt;
  const prey = bossPrey(m, b);
  if (b.phase === 'walk') {
    if (prey) { const d = len(prey.x - b.x, prey.z - b.z) || 1; b.vx += (prey.x - b.x) / d * 20 * dt; b.vz += (prey.z - b.z) / d * 20 * dt; }
    const sp = len(b.vx, b.vz);
    if (sp > pace) { b.vx *= pace / sp; b.vz *= pace / sp; }
    if (b.mt <= 0) {
      if (!b.queue.length) {  // all four, in a fresh order each round
        b.queue = Object.keys(BOSS_MOVES).map(k => [m.rand(), k]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
      }
      b.move = b.queue.shift(); b.phase = 'wind'; b.mt = WIND[b.move] * (rage ? 0.8 : 1); b.waves = 0;
      const t = prey || { x: 0, z: 0 };
      b.tx = Math.max(-lim, Math.min(lim, t.x)); b.tz = Math.max(-lim, Math.min(lim, t.z));
      m.events.push({ type: 'boss-move', move: b.move });
    }
  } else if (b.phase === 'wind') {
    b.vx *= Math.exp(-8 * dt); b.vz *= Math.exp(-8 * dt);
    if (b.mt <= 0) {
      b.phase = 'act'; b.mt = ACT[b.move];
      const dx = b.tx - b.x, dz = b.tz - b.z, d = len(dx, dz) || 1;
      if (b.move === 'dash') { b.vx = dx / d * 18; b.vz = dz / d * 18; }
      if (b.move === 'press') { b.vx = dx / ACT.press; b.vz = dz / ACT.press; }
    }
  } else {
    if (b.move === 'press') b.y = Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - b.mt / ACT.press))) * 6;
    if (b.move === 'spin') for (const f of m.fighters) {
      if (len(f.x - b.x, f.z - b.z) < 3.4 + radius(f)) fling(m, f, b.x, b.z, 25);
    }
    if (b.move === 'bubble' && b.waves < 3 && b.mt <= ACT.bubble - b.waves * 0.4) {
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2 + b.waves * 0.31;
        m.shots.push({ x: b.x + Math.cos(a), z: b.z + Math.sin(a), vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, owner: -1, life: 1.2, power: 23, size: 1.9 });
      }
      b.waves++;
      m.events.push({ type: 'boss-bubble', x: b.x, z: b.z });
    }
    if (b.mt <= 0) {
      if (b.move === 'press') {
        b.y = 0; b.vx = b.vz = 0;
        for (const f of m.fighters) if (len(f.x - b.x, f.z - b.z) < 3.2 + radius(f)) fling(m, f, b.x, b.z, 28);
        m.events.push({ type: 'boss-press', x: b.x, z: b.z });
      }
      b.phase = 'walk'; b.mt = rage ? 0.45 : 0.9; b.move = '';
    }
  }
  b.x += (b.vx + b.kx) * dt; b.z += (b.vz + b.kz) * dt;
  const fade = Math.exp(-4 * dt); b.kx *= fade; b.kz *= fade;
  b.vhop -= 32 * dt; b.hop = Math.max(0, b.hop + b.vhop * dt); if (!b.hop && b.vhop < 0) b.vhop = 0;
  if (Math.abs(b.x) > lim && Math.abs(b.kx) > 1) b.kx *= -0.6;  // off the walls of the box
  if (Math.abs(b.z) > lim && Math.abs(b.kz) > 1) b.kz *= -0.6;
  if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; b.vx *= -1; }
  if (Math.abs(b.z) > lim) { b.z = Math.sign(b.z) * lim; b.vz *= -1; }
  if (b.y < 1.4) for (const f of m.fighters) {
    if (len(f.x - b.x, f.z - b.z) > BOSS_R + radius(f)) continue;
    const charge = b.move === 'dash' && b.phase === 'act';
    if (!fling(m, f, b.x, b.z, charge ? 30 : 20)) continue;
    if (charge) continue;  // run over by its charge: that is its hit, not yours
    // momentum, a full flame and a well-timed snap all hit it harder
    const crit = f.flick > 0, smash = f.heat >= HEAT_MAX;
    const big = (crit ? 1 : 0) + (smash ? 1 : 0);
    knock(m, f.x - f.vx * 0.05, f.z - f.vz * 0.05, [9, 20, 27][big], [3, 9, 12][big]);
    hurt(m, (9 + Math.min(10, f.boost * 0.2)) * (crit ? 1.7 : 1) * (smash ? 1.7 : 1));
    if (crit) { f.flick = 0; m.events.push({ type: 'crit', f, x: f.x, z: f.z }); }
    if (smash) { setHeat(f, 2); m.events.push({ type: 'smash', f, x: f.x, z: f.z }); } else heatUp(m, f);
  }
}

function stepBoss(m, dt) {
  const b = m.boss;
  if (b.state === 'gone') return;
  b.t -= dt;
  if (b.state === 'wait') {
    if (b.t > 0) return;
    b.state = 'warn'; b.t = 3.2; b.x = 0; b.z = -0.8;
    m.shots = []; m.bolts = []; m.coins = []; m.traps = []; m.ice = []; m.walls = [];
    m.events.push({ type: 'boss-warn' });
  } else if (b.state === 'warn') {
    if (b.t > 0) return;
    blast(m, b.x, b.z, -1, 3, 18);
    b.state = 'roar'; b.t = 1.5; b.vx = b.vz = 0;
    m.events.push({ type: 'boss-land', x: b.x, z: b.z });
  } else if (b.state === 'roar') {
    if (b.t > 0) return;
    b.state = 'rampage'; b.t = BOSS_STAY; b.phase = 'walk'; b.mt = 1.5;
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
    const prey = real(m).filter(f => !(f.hidden > 0));
    const hands = Math.min(HASHI_WAVES.filter(t => clock >= t).length, prey.length);
    if (!hands) return;
    for (let i = 0; i < hands; i++) {
      const target = prey.splice(Math.floor(m.rand() * prey.length), 1)[0];
      Object.assign(m.hashi[i], { state: 'warn', t: 1.7, lock: 0, target, x: target.x, z: target.z, by: -1 });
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
    if (h.t > (h.lock || 0.75) && h.target.alive) {
      const k = Math.min(1, dt * (h.lock ? 24 : 5));
      h.x += (h.target.x - h.x) * k; h.z += (h.target.z - h.z) * k;
    }
    if (h.t > 0) return;
    let caught = null, bd = 1.0;
    for (const f of m.fighters) {
      if (!f.alive || f.owner === h.by) continue;
      const d = len(f.x - h.x, f.z - h.z);
      if (d < bd && d < (person(m, f) ? 0.8 : 1.0)) { bd = d; caught = f; }
    }
    if (caught) eliminate(m, caught, 'grab');
    else m.events.push({ type: 'miss' });
    h.state = 'leave'; h.t = 1.0; h.caught = caught;
  } else if (h.t <= 0) { h.state = 'idle'; h.caught = null; }
}

// A golden rice cake drops in now and then: first to touch it gets big, or a full gauge.
function stepMochi(m, dt, co) {
  const o = m.mochi;
  if (co) { o.on = false; return; }
  if (!o.on) {
    m.mochiWait -= dt;
    if (m.mochiWait > 0) return;
    Object.assign(o, { on: true, t: 8, y: 6, x: (m.rand() - 0.5) * 4, z: (m.rand() - 0.5) * 4 });
    m.events.push({ type: 'mochi-drop', x: o.x, z: o.z });
    return;
  }
  o.t -= dt; o.y = Math.max(0, o.y - 7 * dt);
  const f = o.y > 0.6 ? null : m.fighters.find(f => f.alive && !f.clone && f.y < 0.8 && len(f.x - o.x, f.z - o.z) < radius(f) + 0.45);
  if (f) {
    const gift = f.gauge < 60 ? 'gauge' : 'big';
    if (gift === 'gauge') f.gauge = 100; else f.big = 4.5;
    m.events.push({ type: 'mochi-get', f, gift, x: o.x, z: o.z });
  }
  if (f || o.t <= 0) { o.on = false; m.mochiWait = 9 + m.rand() * 5; }
}

// The computer's stick: get away from chopsticks and the edge, else come at a rival from the
// middle side so the hit sends it outward.
function steerCpu(m, f, dt) {
  const L = LEVELS[m.level];
  f.brain = (f.brain || 0) - dt;
  if (f.brain > 0) return;
  f.brain = L.react * (0.7 + m.rand() * 0.6);
  if (!L.drive) return;
  let x = 0, z = 0;
  const hand = m.hashi.find(h => h.state === 'warn' && len(h.x - f.x, h.z - f.z) < 1.5);
  if (hand && m.rand() < L.care) { x = f.x - hand.x || 0.1; z = f.z - hand.z; }
  else if (!raid(m) && Math.max(Math.abs(f.x), Math.abs(f.z)) > 3 && m.rand() < L.care) { x = -f.x; z = -f.z; }
  else if (raid(m)) { x = m.boss.x - f.x; z = m.boss.z - f.z; }
  else {
    const people = m.fighters.filter(o => o.alive && o.owner !== f.owner && !(o.hidden > 0) && person(m, o));
    const foe = people.length && m.rand() < L.hunt ? people[0] : nearestEnemy(m, f);
    if (foe) {
      const out = len(foe.x, foe.z) || 1, lined = len(foe.x - f.x, foe.z - f.z) < 1.8 || m.level < 3;
      x = foe.x - (lined ? 0 : foe.x / out * 0.9) - f.x; z = foe.z - (lined ? 0 : foe.z / out * 0.9) - f.z;
    }
  }
  const d = len(x, z);
  f.stick = d > 0.05 ? [x / d * L.drive, z / d * L.drive] : null;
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
    f.dash -= dt; if (f.punch > 0) f.punch -= dt; f.guard -= dt; if (f.anchor > 0) f.anchor -= dt; f.big -= dt; f.giant -= dt; f.hidden -= dt; f.counter -= dt; f.small -= dt;
    if (f.clone) {
      f.life -= dt;
      if (f.life <= 0) { eliminate(m, f, 'vanish'); continue; }
    }
    f.gauge = Math.min(100, f.gauge + dt * 7);
    if (!f.clone && !f.dummy && !person(m, f) && !f.isPlayer && m.boss.state !== 'warn' && m.boss.state !== 'roar') steerCpu(m, f, dt);
    f.flick -= dt; f.flickWait -= dt; if (f.frozen > 0) f.frozen -= dt;
    if (f.heat > 0 && m.time > f.coolAt) { setHeat(f, f.heat - 1); f.coolAt = m.time + HEAT_COOL; }
    let ax = -f.x * 0.75 - f.z * 0.4, az = -f.z * 0.75 + f.x * 0.4;  // bowl + swirl
    const foe = co ? (m.boss.state === 'rampage' ? m.boss : null) : nearestEnemy(m, f);
    if (co && !foe) { const calm = Math.exp(-3 * dt); f.vx *= calm; f.vz *= calm; }  // hold still for the entrance
    if (foe && f.dash <= 0) {
      const d = len(foe.x - f.x, foe.z - f.z) || 1;
      const pull = f.stick ? f.seek * 0.2 : f.seek;  // the stick has the say
      ax += (foe.x - f.x) / d * pull; az += (foe.z - f.z) / d * pull;
    }
    if (f.stick && !(f.frozen > 0)) { ax += f.stick[0] * STICK_PUSH; az += f.stick[1] * STICK_PUSH; }
    if (m.mochi.on && !person(m, f) && !f.clone && !f.isPlayer) {  // the computer wants the rice cake too
      const d = len(m.mochi.x - f.x, m.mochi.z - f.z) || 1;
      ax += (m.mochi.x - f.x) / d * 4; az += (m.mochi.z - f.z) / d * 4;
    }
    const slip = m.ice.some(p => p.owner !== f.owner && len(f.x - p.x, f.z - p.z) < p.r);
    if (slip) { ax = ax * 0.25 + f.x * 0.5; az = az * 0.25 + f.z * 0.5; }  // little grip, and drifting outward
    if (f.frozen > 0) { ax = 0; az = 0; }  // iced: no steering
    const air = f.y > 0 || f.vy > 0;  // anything above the floor still has to come down
    if (air) { ax = 0; az = 0; }
    const damp = Math.exp(-(f.frozen > 0 && !air ? 3 : air || f.dash > 0 ? 0.25 : slip ? 0.05 : 1.1) * dt);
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
    const fast = 1 + f.boost / 100;
    f.x += f.vx * dt * fast; f.z += f.vz * dt * fast;

    const lim = HALF - radius(f);
    const held = co || f.guard > 0 || f.dummy === 'held' || (person(m, f) && clock < GRACE);  // these never leave the box
    for (const [p, v] of [['x', 'vx'], ['z', 'vz']]) {
      if (!held) {
        if (f.y > RIM) continue;  // nothing up here to stop it
        if (Math.abs(f[p]) > HALF) { eliminate(m, f, 'ringout'); break; }  // came down outside
      }
      if (Math.abs(f[p]) <= lim || f[p] * f[v] <= 0) continue;
      const limit = co || f.dummy === 'held' ? 99 : f.dummy === 'open' ? 3 : (f.guard > 0 ? 99 : f.dash > 0 ? 22 : f.y > 0.7 ? ESCAPE_SPEED * 0.72 : ESCAPE_SPEED) * (sudden ? Math.max(0.35, 0.75 - (clock - SUDDEN_DEATH) * 0.025) : 1);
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
    if (f.human || f.dummy || f.clone || !f.alive) continue;
    if (f.gauge >= 100) {
      f.think -= dt;
      if (f.think <= 0) { useSpecial(m, f); f.think = 0.2 + m.rand() * LEVELS[m.level].wait; }
    }
  }
  stepMochi(m, dt, co);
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

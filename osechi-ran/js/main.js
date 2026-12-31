// Screens, input and the frame loop.
import { track } from './stats.js';
import { createScene, makeFighter, portrait, dispose } from './scene.js';
import * as S from './sim.js';
import * as G from './gacha.js';
import * as A from './audio.js';
import * as R from './rank.js';
import { renderFeast } from './feast.js';
import './account.js';
import { countMatch } from './mypage.js';
import { showBoard, publish } from './ranking.js';
import { reveal } from './reveal.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const store = {
  get: () => { try { return Number(localStorage.getItem('osechi-best')) || 0; } catch { return 0; } },
  set: v => { try { localStorage.setItem('osechi-best', v); } catch { /* private mode */ } },
};

// wait briefly for the brush font so canvas textures use it
try {
  await Promise.race([document.fonts.load('800 100px "Shippori Mincho B1"', '寿重箱福春謹賀新年迎おせちバトルロワイヤル一念発起日進月歩切磋琢磨勇猛果敢百戦錬磨一騎当千天下無双'), new Promise(r => setTimeout(r, 2500))]);
} catch { /* system mincho is fine */ }

const world = createScene(canvas);
// mouse and keyboard machines get the key list on screen
// draws the picture of the feast (once), ready for the result screen
function feastPicture() {
  try { const img = $('feast-img'); if (!img.getAttribute('src')) img.src = renderFeast(); return true; } catch { return false; }
}
if (location.hostname.endsWith('.netlify.app')) document.body.classList.add('badge');
const isPC = matchMedia('(hover: hover) and (pointer: fine)').matches;
document.body.classList.toggle('pc', isPC);
// online state: the net module, my room and what came in from the host
let net = null, room = null, seats = {}, roomState = 'wait', roomMode = '';
let startsAt = 0, feed = null, outbox = [], seq = 0, heard = 0, sent = { n: 0, t: 0, s: 0 }, heardInput = [], timers = [], lastSnap = 0;
const seat = () => (room && match?.online ? room.seat : 0);
const me = () => match.fighters[seat()];
let choosing = false;  // on the title, or picking a dish
let ready = false;     // past the home screen: ratings, dish and the two fight buttons
let phase = 'title', pick = 0, round = 1, match = null, meshes = [], drag = null;
let time = 0, freeze = 0, slow = 0, focus = null, overAt = 0, excited = 0, captionT = 0, popT = 0;
let tally = { hits: 0, big: 0 }, resultText = '', countdown = 0, said = 4, settle = 0;

const show = name => {
  for (const id of ['title', 'hud', 'result', 'online']) $(id).hidden = id !== name;
  $('keys').hidden = !isPC || name === 'result';
  A.theme(name === 'title' || name === 'online');
};
const caption = (html, sec = 1.8) => { $('caption').innerHTML = html; $('caption').style.opacity = 1; captionT = sec; };
function pop(text) {
  const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); popT = 0.9;
}

// 3, 2, 1 and the call to fight, big in the middle of the screen
function count(text, sec) {
  const c = $('countdown');
  c.querySelector('b').textContent = text;
  c.classList.toggle('call', !Number(text)); c.style.setProperty('--beat', sec + 's');
  c.hidden = false; c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
}

const spare = {};
function syncMeshes() {
  while (meshes.length < match.fighters.length) {
    const f = match.fighters[meshes.length];
    const gold = !!match.golds?.[f.owner];
    const key = f.kind + (f.isPlayer ? '*' : '') + (gold ? '+' : '');
    const m = spare[key]?.pop() || makeFighter(f.kind, f.isPlayer, gold);
    m.userData.key = key; m.visible = true; m.scale.setScalar(1); m.position.set(f.x, 0, f.z); m.rotation.set(0, 0, 0);
    if (f.clone) m.scale.setScalar(0.68);
    world.scene.add(m); meshes.push(m);
  }
}
let idle = 0;
// wins (+) or losses (-) in a row on this device: it sets how hard the computer plays
const streak = {
  get: () => { try { return Number(localStorage.getItem('osechi-streak')) || 0; } catch { return 0; } },
  add: won => { const n = streak.get(); try { localStorage.setItem('osechi-streak', won ? Math.max(0, n) + 1 : Math.min(0, n) - 1); } catch { /* private mode */ } },
};
// Every dish model carries its own textures: keep only a few spares, or the phone slows down as they pile up.
const SPARES = 6;
function trimSpare() {
  let n = Object.values(spare).reduce((a, list) => a + list.length, 0);
  for (const key of Object.keys(spare)) {
    while (n > SPARES && spare[key].length) { dispose(spare[key].shift()); n--; }
    if (!spare[key].length) delete spare[key];
  }
}
function newMatch(made) {
  falling.length = 0;
  for (const t of nameTags.splice(0)) { t.removeFromParent(); dispose(t); }
  meshes.forEach(m => { world.scene.remove(m); m.userData.toppled = false; m.userData.grabbed = false; const list = spare[m.userData.key] || []; delete spare[m.userData.key]; list.push(m); spare[m.userData.key] = list; }); meshes = [];
  // the view behind the box follows your winning run (?wins=50 previews it on this computer)
  const tried = ['localhost', '127.0.0.1'].includes(location.hostname) ? Number(new URLSearchParams(location.search).get('wins')) || 0 : 0;
  const wins = Math.max(made ? 0 : round - 1, tried);
  world.scenery(wins >= 50 ? 3 : wins >= 10 ? 2 : wins >= 3 ? 1 : 0);
  match = made || S.createMatch(S.ORDER[pick], round, Math.random, null, S.levelFor(streak.get()));
  if (!made) match.golds = [G.isGold(S.ORDER[pick])];
  match.fighters.forEach((f, i) => { f.isPlayer = i === (made && room ? room.seat : 0); });
  $('tut').hidden = true; $('count').hidden = false;
  syncMeshes();
  trimSpare();
  focus = null; slow = freeze = excited = overAt = 0; drag = null;
  world.setShots([]); world.setCoins([]); $('cutin').classList.remove('go'); $('countdown').hidden = true;
  world.serve(null, 0); for (const r of world.dangers) r.visible = false; world.boss(null); world.plate(null); $('alarm').hidden = $('raid').hidden = true; $('result').classList.remove('served', 'photo'); $('feast').hidden = true; 
}

const nameTags = [];
const clean = s => String(s || '').replace(/[<>&"'`\n]/g, '').trim().slice(0, 8);
let nick = ''; try { nick = clean(localStorage.getItem('osechi-name')); } catch { /* private mode */ }
// the nickname of the person playing a dish, if they gave one
const nameOf = f => (match.online && f.human ? match.names?.[f.owner] || '' : '');
function toTitle() {
  quitRoom();
  phase = 'title'; round = 1; A.bgm(false); newMatch(); show('title');
  $('title').classList.toggle('choosing', choosing);
  $('title').classList.toggle('ready', ready);
  $('soundhint').hidden = !A.locked();
  const k = S.KINDS[S.ORDER[pick]];
  $('name').textContent = k.name; $('name').classList.toggle('long', k.name.length > 6);
  $('skill').innerHTML = `ご利益「${k.luck}」<br>必殺「${k.special}」<br>${k.desc}`;
  const pt = R.points();
  $('best').innerHTML = `${R.card(pt)}<span class="more">ランク・ランキングを見る ›</span>`;
}
function toAim() {
  phase = 'ready'; newMatch(); show('hud'); tally = { hits: 0, big: 0 };
  $('pad').hidden = false;
  $('hint').innerHTML = 'スティックで体当たり<br>直前にグッと倒すと会心';
  $('hint').hidden = false;
  countdown = 3; said = 4; settle = 3;
  updateCount();
  caption(`<b>第${'一二三四五六七八九十'[round - 1] || round}番</b>${round === 1 ? '' : '相手の目つきが変わった。'}`, 2.2);
}
// チュートリアル: one still partner, four things to try. Nothing here is rated or counted.
const TUTORIAL = [
  '<span class="sp">下のスティックを倒して</span><span class="kb">WASDか矢印キーで</span><br><b>動いてみよう</b>',
  '<b>相手に3回ぶつかろう</b><br>ぶつかる直前にグッと倒すと「会心」',
  '<b>必殺技を使おう</b><br><span class="sp">下の「腰曲がりの猛進」を押す</span><span class="kb">Spaceキーを押す</span>',
  '<b>相手を箱の外に落とそう</b><br>勢いをつけて、体当たり',
];
let tutStep = 0, tutProgress = 0;
const learned = () => { try { localStorage.setItem('osechi-tutorial', '1'); } catch { /* this visit only */ } };
// someone who has never played is taken through it first
const beginner = () => { try { return !['osechi-tutorial', 'osechi-record', 'osechi-best', 'osechi-rate'].some(k => localStorage.getItem(k)); } catch { return false; } };
function tutShow(html) { $('tut-text').innerHTML = html; $('tut').hidden = false; }
function startTutorial() {
  A.unlock(); A.taiko(); round = 1; ready = false; quitRoom();
  const m = S.createMatch('ebi', 1, Math.random, ['kamaboko'], 1);
  m.tutorial = m.test = true; m.golds = [G.isGold('ebi')];
  m.hashiWait = m.mochiWait = 1e9; m.boss.state = 'gone';
  Object.assign(m.fighters[1], { x: 0, z: -0.8, seek: 0, mass: 0.8, dummy: 'held' });
  newMatch(m); show('hud'); $('keys').hidden = true;
  phase = 'fight'; tally = { hits: 0, big: 0 }; tutStep = tutProgress = 0;
  $('pad').hidden = false; $('hint').hidden = true; $('count').hidden = true; $('round').textContent = 'チュートリアル';
  $('tut-end').textContent = 'とばす'; $('tut-end').className = 'plain';
  tutShow(TUTORIAL[0]);
  A.bgm(true);
  track('tutorial_start');
}
function tutNext() {
  tutProgress = 0; tutStep++; A.count(true); pop('よし！');
  if (tutStep === 2) match.fighters[0].gauge = 100;
  if (tutStep === 3) match.fighters[1].dummy = 'open';
  tutShow(TUTORIAL[tutStep]);
}
// called every frame of the tutorial, before the battle moves on
function tutTick(g) {
  const [p, foe] = match.fighters;
  match.raided = match.time;  // no overtime, and you cannot fall out
  p.spin = foe.spin = 100;
  if (tutStep < 2) p.gauge = Math.min(p.gauge, 50);
  if (tutStep === 3) p.gauge = Math.min(100, p.gauge + g * 25);
  if (tutStep === 0 && p.stick && Math.hypot(...p.stick) > 0.3 && (tutProgress += g) > 1) tutNext();
}
function tutSaw(e) {
  if (tutStep === 1 && e.type === 'hit' && (e.a.isPlayer || e.b.isPlayer) && ++tutProgress >= 3) tutNext();
  else if (tutStep === 2 && e.type === 'special' && e.f.isPlayer) setTimeout(() => { if (match.tutorial && tutStep === 2) tutNext(); }, 1200);
}
function tutDone() {
  track('tutorial_done');
  learned(); phase = 'result'; $('pad').hidden = true;
  tutShow('<b>これで準備万端！</b><br>最後の一品になれば勝ち');
  $('tut-end').textContent = 'ホームへ'; $('tut-end').className = 'red';
  A.win();
}
function special() {
  if (phase !== 'fight') return;
  if (match.online && !room.host) { if (me().gauge >= 100) send('s'); } else S.useSpecial(match, me());
}
function flash() { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
function cutIn(kind, mine) {
  const c = $('cutin');
  c.querySelector('b').textContent = kind.special;
  c.querySelector('small').textContent = `${kind.name}のご利益「${kind.luck}」`;
  // long names shrink to stay on one line
  c.querySelector('b').style.fontSize = Math.min(46, stage.clientWidth * 0.9 / (kind.special.length * 1.1)) + 'px';
  c.style.setProperty('--c', kind.color);
  c.classList.remove('go', 'mine'); void c.offsetWidth;
  c.classList.add('go'); c.classList.toggle('mine', mine);
}
function updateCount() {
  $('count').innerHTML = `<small>残り</small>${match.fighters.filter(f => f.alive && !f.clone).length}`;
  $('round').textContent = match.tutorial ? 'チュートリアル' : match.online ? 'ネット対戦' : `${round === 1 ? '第一番' : `${round - 1}連勝中`}　CPU ${'★'.repeat(match.level)}${'☆'.repeat(5 - match.level)}`;
}

// the springy ones wobble more
const SOFT = new Set(['kamaboko', 'datemaki', 'kinton', 'kagami', 'sakura', 'shiruko', 'awabi', 'oden']);
const falling = [];
function handle(e) {
  if (e.type === 'land') {
    world.burst(e.x, 0.1, e.z, 8, 2, '#ffb060'); A.taiko(0.25);
  } else if (e.type === 'hit') {
    const big = e.power > 6.5;
    tally.hits++;
    for (const f of [e.a, e.b]) if (meshes[f.id]) meshes[f.id].userData.wob = SOFT.has(f.kind) ? 1 : 0.45;  // プルン
    world.burst(e.x, 0.5, e.z, Math.min(50, 6 + e.power * 4), 2 + e.power * 0.5, big ? '#fff2b0' : '#ff9a3c');
    A.clash(e.power);
    if (e.a.isPlayer || e.b.isPlayer || big) world.shake(Math.min(0.8, 0.12 + e.power * 0.05));
    if (big && popT <= 0) { tally.big++; freeze = 0.08; excited = 0.8; pop(e.power > 9 ? '超激突' : '大激突'); }
  } else if (e.type === 'special') {
    const k = S.KINDS[e.f.kind], mine = e.f.isPlayer;
    A.special();
    cutIn(k, mine);
    world.burst(e.x, 0.6, e.z, mine ? 90 : 40, 9, k.color);
    world.fx('pillar', e.x, e.z, k.color, mine ? 1.4 : 0.9);
    world.fx('ring', e.x, e.z, k.color, mine ? 1.8 : 1.2);
    world.fx('ring', e.x, e.z, '#ffffff', mine ? 1.1 : 0.7);
    world.shake(mine ? 0.9 : 0.4); excited = 1.5;
    if (mine) { freeze = 0.3; slow = 0.55; focus = { x: e.x, z: e.z }; flash(); A.taiko(1); }
  } else if (e.type === 'slam') {
    A.boom(); A.taiko(1); freeze = 0.16; world.shake(1.4); excited = 1.4; pop('ドーン！');
    world.burst(e.x, 0.2, e.z, 110, 12, '#ffd21f');
    world.fx('ball', e.x, e.z, '#ffc400', 1.8);
    world.fx('ring', e.x, e.z, '#ffe45c', 2.4); world.fx('ring', e.x, e.z, '#ffffff', 1.4);
  } else if (e.type === 'boom') {
    world.burst(e.x, 0.5, e.z, 140, 10, '#ff8a2a');
    world.fx('ball', e.x, e.z, '#ff7a1c', 1.3);
    world.fx('ring', e.x, e.z, '#ffd166', 1.4);
    world.shake(0.8); A.boom(); freeze = 0.07; excited = 1;
    if (popT <= 0) pop('爆発！');
  } else if (e.type === 'strike') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#ff3b2f', 0.9); world.burst(e.x, 0.4, e.z, 40, 6, '#ff6a3a');
  } else if (e.type === 'wave') {
    A.boom(); world.fx('ball', e.x, e.z, '#3fe0a0', 2); world.fx('ring', e.x, e.z, '#b8ffe0', 2.2);
    world.burst(e.x, 0.5, e.z, 180, 11, '#7dffc4'); world.shake(0.9); freeze = 0.1;
  } else if (e.type === 'pip') {
    A.boom(); freeze = 0.06; world.shake(0.7); pop('命中！');
    world.burst(e.x, 0.5, e.z, 60, 8, '#ffe95a');
    world.fx('ball', e.x, e.z, '#ffd21f', 0.9); world.fx('ring', e.x, e.z, '#fff27a', 1.1);
  } else if (e.type === 'coin') {
    A.clash(7); world.shake(0.35); world.fx('ring', e.x, e.z, '#ffd23a', 0.9); world.burst(e.x, 0.4, e.z, 30, 7, '#ffe27a');
  } else if (e.type === 'bolt') {
    A.boom(); freeze = 0.08; world.shake(1); pop('落雷！'); flash();
    world.fx('pillar', e.x, e.z, '#bfefff', 2); world.fx('pillar', e.x, e.z, '#ffffff', 0.7);
    world.fx('ring', e.x, e.z, '#6fd8ff', 1.3); world.burst(e.x, 0.3, e.z, 70, 9, '#9fe6ff');
  } else if (e.type === 'blink') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#ff9a8a', 0.8); world.burst(e.x, 0.5, e.z, 30, 4, '#ffffff');
  } else if (e.type === 'volley') {
    A.whoosh(); A.taiko(0.6); world.fx('ring', e.x, e.z, '#fff27a', 1.6); world.burst(e.x, 0.5, e.z, 40, 7, '#fff27a');
  } else if (e.type === 'warn') {
    A.warn(); caption(`箸が、来る。${e.hands > 1 ? `<b>${e.hands}人同時！</b>` : '<br>'}<small>スティックで逃げろ</small>`, 1.6);
  } else if (e.type === 'boss-warn') {
    A.siren(); A.taiko(1); world.shake(0.6);
  } else if (e.type === 'boss-land') {
    A.boom(); A.taiko(1); freeze = 0.12; world.shake(1.6); pop('乱入！'); flash();
    world.fx('ring', e.x, e.z, '#ff3b1f', 3); world.fx('pillar', e.x, e.z, '#ffb347', 2); world.burst(e.x, 0.4, e.z, 120, 11, '#ff6a2a');
  } else if (e.type === 'boss-fight') {
    caption('<b>全員で倒せ！</b>体当たりと必殺技で削れ', 2.6); A.taiko(1); pop('協力戦');
  } else if (e.type === 'boss-down') {
    setTimeout(feastPicture, 400);
    A.boom(); A.win(); freeze = 0.25; slow = 1; focus = { x: e.x, z: e.z }; world.shake(1.8); flash(); pop('討伐成功！');
    caption('<b>いせえび、討伐！</b>全員の勝ち。', 2.6);
    for (const [c, n] of [['#ffd21f', 150], ['#ff4a2a', 90], ['#ffffff', 90]]) world.burst(e.x, 1, e.z, n, 13, c);
    world.fx('pillar', e.x, e.z, '#ffd27a', 2.6); world.fx('ring', e.x, e.z, '#ffd21f', 3.6);
  } else if (e.type === 'boss-move') {
    A.warn(); pop(S.BOSS_MOVES[e.move] + '！');
  } else if (e.type === 'boss-bubble') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#bfefff', 1.4); world.burst(e.x, 0.8, e.z, 30, 6, '#dff6ff');
  } else if (e.type === 'boss-press') {
    A.boom(); freeze = 0.1; world.shake(1.4);
    world.fx('ring', e.x, e.z, '#ff3b1f', 3); world.burst(e.x, 0.3, e.z, 80, 10, '#ffb347');
  } else if (e.type === 'boss-hit') {
    A.clash(9); freeze = 0.05; world.shake(0.8); pop('ドン！');
    world.fx('ring', e.x, e.z, '#ff8a3a', 1.2); world.burst(e.x, 0.6, e.z, 40, 8, '#ffd9a0');
  } else if (e.type === 'boss-rage') {
    A.siren(); A.boom(); freeze = 0.12; world.shake(1.6); flash(); pop('本気！');
    caption('<b>いせえび、激怒！</b>動きが速くなる', 2.4);
    world.fx('ring', e.x, e.z, '#ff3b1f', 3.4); world.fx('pillar', e.x, e.z, '#ff5a2a', 2.2); world.burst(e.x, 0.8, e.z, 110, 11, '#ff4a2a');
  } else if (e.type === 'boss-leave') {
    A.whoosh(); caption('<b>逃げられた…</b>いせえびは帰っていった。', 2);
  } else if (e.type === 'crit') {
    A.boom(); freeze = 0.14; world.shake(1.1); world.fx('ring', e.x, e.z, '#ffffff', 1.6); world.burst(e.x, 0.6, e.z, 90, 11, '#fff6a8');
    if (e.f === me()) { pop('会心！'); flash(); }
  } else if (e.type === 'smash') {
    A.boom(); A.taiko(1); freeze = 0.12; world.shake(1.4); world.fx('pillar', e.x, e.z, '#ff7a1a', 1.4); world.fx('ring', e.x, e.z, '#ff3b1f', 2); world.burst(e.x, 0.5, e.z, 120, 12, '#ff6a2a');
    if (e.f === me()) pop('炎の一撃！');
  } else if (e.type === 'fever') {
    world.fx('ring', e.x, e.z, '#ff7a1a', 1.4);
    if (e.f === me()) { A.special(); pop('勢い最高潮！'); }
  } else if (e.type === 'mochi-drop') {
    A.hop(); caption('<b>金のお餅！</b>取った者勝ち', 1.3);
  } else if (e.type === 'mochi-get') {
    A.special(); world.fx('pillar', e.x, e.z, '#ffd21f', 1.6); world.burst(e.x, 0.5, e.z, 90, 9, '#ffe27a');
    if (e.f === me()) pop(e.gift === 'big' ? '巨大化！' : '必殺、満タン！');
  } else if (e.type === 'freeze') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#bfeaff', 1.3); world.burst(e.x, 0.5, e.z, 50, 4, '#dff6ff');
  } else if (e.type === 'hook') {
    A.whoosh(); A.taiko(0.8); world.fx('ring', e.x, e.z, '#9ab8ff', 1.2); pop('一本釣り！');
    for (let i = 0; i <= 8; i++) world.burst(e.x + (e.tx - e.x) * i / 8, 0.6, e.z + (e.tz - e.z) * i / 8, 8, 1.5, '#cfe0ff');
  } else if (e.type === 'quake') {
    A.boom(); A.taiko(1); world.quake(); world.shake(1.5); freeze = 0.1; excited = 1.6; flash(); pop('ドンッ！');
  } else if (e.type === 'shrink') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#d8a0ff', 1.1); world.burst(e.x, 0.5, e.z, 40, 4, '#e6c2ff');
  } else if (e.type === 'countered') {
    A.boom(); A.taiko(1); freeze = 0.15; world.shake(1.2); pop('倍返し！'); world.fx('ring', e.x, e.z, '#ffe027', 2); world.burst(e.x, 0.6, e.z, 90, 11, '#fff07a');
  } else if (e.type === 'summon') {
    A.warn(); caption('<b>お箸召喚</b>狙われたら、逃げろ', 1.3);
  } else if (e.type === 'revive') {
    A.special(); flash(); pop('七転び八起き！'); world.fx('pillar', 0, 0, '#ffd21f', 2); world.burst(e.x, 0.6, e.z, 60, 8, '#ffe27a');
  } else if (e.type === 'miss') {
    A.taiko(0.6); world.shake(0.25);
  } else if (e.type === 'vanish') {
    meshes[e.f.id].visible = false;
  } else if (e.type === 'ringout' || e.type === 'grab' || e.type === 'stop') {
    const obj = meshes[e.f.id];
    obj.userData.ring.visible = obj.userData.shield.visible = false;
    if (!e.f.clone) {
      A.out_(); world.shake(0.35); excited = 1.4;
      const name = e.f.isPlayer ? 'あなた' : nameOf(e.f) || S.KINDS[e.f.kind].name + (e.f.human ? '（対戦相手）' : '');
      caption({ ringout: `${name}、場外。`, grab: `${name}は、つままれた。`, stop: `${name}の回転が、止まった。` }[e.type]);
      if (e.type === 'ringout') { slow = 0.7; focus = { x: e.x, z: e.z }; }
      // your own knock-out: the family roars
      if (e.type === 'ringout' && e.by === me().owner && e.f.owner !== me().owner) {
        slow = 1; excited = 2.6; A.win(); flash(); pop(e.n > 1 ? `${'二三四五'[e.n - 2] || e.n}品抜き！` : '落とした！');
        for (const c of ['#ffd21f', '#ff4a2a', '#ffffff']) world.burst(e.x, 1, e.z, 70, 12, c);
      }
    }
    if (e.type === 'ringout') falling.push({ obj, v: { x: e.vx * 0.8, y: 8, z: e.vz * 0.8 } });
    else if (e.type === 'stop') obj.userData.toppled = true;
    else obj.userData.grabbed = true;
    updateCount();
  } else if (e.type === 'over') {
    overAt = time + 1.7;
    A.bgm(false);
  }
}

function showResult() {
  const streakBefore = streak.get();
  if (!match.online && !match.test) streak.add(match.won || match.boss.beaten);
  const solo = !match.online && !match.test, gilded = solo && G.countRun(me().kind, match.winner === me() || match.boss.beaten);
  $('back').textContent = '具を選ぶ';
  phase = 'result'; show('result');
  const beaten = match.boss.beaten;
  const won = beaten || match.winner === me();
  const mine = S.KINDS[me().kind].name;
  if (match.online) {
    won ? A.win() : A.lose();
    $('verdict').textContent = won ? '勝' : '敗';
    const w = match.winner;
    $('story').textContent = won ? `「これ、うまいね。」\n言われたのは、${mine}。` : w ? `勝者は、${nameOf(w) || S.KINDS[w.kind].name}${w.human ? '' : '（CPU）'}。` : '勝ち残ったのは、CPUのおせちたち。';
    $('again').textContent = roomMode === 'random' ? '次の相手を探す' : '部屋にもどる（具も変えられる）';
    $('back').textContent = roomMode === 'random' ? '具を選ぶ' : '部屋を抜ける';
  } else if (won) {
    A.win();
    if (!match.test && !beaten && round > store.get()) store.set(round);
    $('verdict').textContent = `${round}連勝`;
    $('story').textContent = `「これ、うまいね。」\n${round >= 3 ? '親戚一同も、うなずいている。' : 'だが、お重はまだ荒れている。'}`;
    $('again').textContent = '次の番へ';
  } else {
    A.lose();
    $('verdict').textContent = '敗';
    const f = me();
    $('story').textContent = `${mine}は、無言で食べられました。\nテレビの音だけが、聞こえる。`;
    $('again').textContent = 'もう一番';
  }
  $('stats').textContent = match.online ? `激突 ${tally.hits}回` : `激突 ${tally.hits}回　大激突 ${tally.big}回　最高 ${store.get()}連勝`;
  resultText = match.online ? `おせちバトルロワイヤル：ネット対戦で${mine}が${won ? '勝った' : '散った'}。` : `おせちバトルロワイヤル：${mine}で${won ? `${round}連勝中` : `${round - 1}連勝で散った`}。大激突${tally.big}回。`;
  $('post').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(resultText + ' #おせちバトルロワイヤル');
  $('copy').textContent = '結果をコピー';
  if (beaten) {
    $('verdict').textContent = '討伐';
    $('story').textContent = `生まれつきの主役を、討ち取った。\n今年の「うまいね」は、全員のもの。`;
  }
  match.won = won;
  if (!match.test) track('play_end', { mode: match.online ? 'online' : 'cpu', dish: me().kind, won: won ? 1 : 0 });
  if (solo && won) {  // how far the dish is from turning golden
    const kind = me().kind;
    if (gilded) { $('story').textContent = `${mine}で${G.GOLD_WINS}連勝。\n${mine}が、金色になった。`; pop('金色！'); flash(); A.win(); }
    else if (!G.isGold(kind)) $('stats').textContent += `　金まであと${G.GOLD_WINS - G.goldRun(kind)}勝`;
  }
  offerKeep(won, streakBefore);
  // a loser's dish is served up, close and appetising
  // a won raid ends on a close-up of the feast
  const photo = beaten && feastPicture();
  $('feast').hidden = !photo;
  const img = $('feast-img');
  if (photo) { img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
  $('result').classList.toggle('photo', photo);
  $('result').classList.toggle('served', !won);
  world.plate(won ? null : me().kind, !!match.golds?.[me().owner]);
  if (!won && match.online) $('story').textContent = `${mine}は、無言で食べられました。`;
  $('alarm').hidden = $('raid').hidden = true;
  // friends' rooms don't move the rank, or two friends could trade wins up the ladder
  // beating the lobster is a team effort, so everyone is paid for it, friends' rooms too
  if (!match.test) countMatch(match.online ? 'online' : 'cpu', won);
  const ranked = !match.test && (beaten || !match.online || roomMode === 'random');
  const box = $('rank');
  if (!ranked) {
    // a friends' room keeps the rank still, but the winner is paid like any other win
    const paid = !match.test && won;
    if (paid) { G.earn(G.WIN_PAY); showPurse(); }
    box.innerHTML = match.test ? 'テストの試合は、ランクが変わりません' : `友達との対戦は、ランクが変わりません${paid ? `<span class="gift">+${G.WIN_PAY}文（${G.PRICE}文でガチャ1回・いま${G.mon()}文）</span>` : ''}`;
    return;
  }
  const humans = match.fighters.filter(f => f.human && !f.clone).length;
  const mode = match.online ? 'online' : 'cpu';
  const r = R.record(won, match.online && humans > 1 ? 'online' : 'solo', beaten ? 100 : 0, mode);
  publish(mode);
  const pay = won || beaten ? G.WIN_PAY : 0;
  G.earn(pay); showPurse();
  box.innerHTML = `${r.up > 0 ? '<em>昇格！</em>' : r.up < 0 ? '<em class="down">降格</em>' : ''}<span class="change">レート ${r.change >= 0 ? '+' : ''}${r.change}${r.bonus ? '（いせえび討伐）' : ''}</span>${pay ? `<span class="gift">+${pay}文（${G.PRICE}文でガチャ1回・いま${G.mon()}文）</span>` : ''}${R.card(r.after, mode)}`;
  resultText += `ランク「${R.rankName(r.after)}」`;
  $('post').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(resultText + ' #おせちバトルロワイヤル');
  if (r.up > 0) { pop('昇格！'); A.win(); }
}

// input: a stick to move and ram, plus one button for the special
canvas.addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); });
// the stick: drag from its middle. Up on the screen is away from the camera.
const stick = $('stick'), knob = stick.querySelector('b'), held = new Set();
let finger = null, tilt = [0, 0], nextSend = 0, sentTilt = '';
function lean(x, y) {
  const d = Math.hypot(x, y), k = d > 1 ? 1 / d : 1;
  tilt = [x * k, y * k];
  const reach = stick.clientWidth * 0.3;
  knob.style.transform = `translate(${tilt[0] * reach}px, ${tilt[1] * reach}px)`;
}
function grabStick(e) {
  const r = stick.getBoundingClientRect(), half = r.width * 0.34;
  lean((e.clientX - r.left - r.width / 2) / half, (e.clientY - r.top - r.height / 2) / half);
}
stick.addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); finger = e.pointerId; stick.setPointerCapture(finger); grabStick(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === finger) grabStick(e); });
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(type, e => { if (e.pointerId === finger) { finger = null; lean(0, 0); } });
const ARROWS = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1] };
const keyLean = () => { let x = 0, y = 0; for (const c of held) { x += ARROWS[c][0]; y += ARROWS[c][1]; } lean(x, y); };
addEventListener('keyup', e => { if (held.delete(e.code)) keyLean(); });
addEventListener('blur', () => { held.clear(); finger = null; lean(0, 0); });
// hand the tilt to the dish
function steer() {
  const f = me(), a = follow3 ? world.heading() : 0, [x, y] = tilt;
  const w = [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];  // screen to box
  if (!match.online || room.host) return S.move(f, w[0], w[1]);
  const now = performance.now(), sx = round2(w[0]), sy = round2(w[1]), key = `${sx},${sy}`;
  if (key === sentTilt || now < nextSend) return;
  sentTilt = key; nextSend = now + 90; sent.x = sx; sent.z = sy;
  room.set(`input/${room.seat}`, JSON.stringify(sent));
}
$('special').addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); special(); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (phase !== 'fight' && phase !== 'ready') return;
  if (e.code === 'Space') e.preventDefault();
  if (ARROWS[e.code]) { e.preventDefault(); held.add(e.code); keyLean(); return; }
  if (e.repeat) return;
  if (e.code === 'KeyK' || e.code === 'KeyE' || e.code === 'Space' || e.code === 'ShiftLeft') special();
});
// the next dish you own, going left or right
const stepPick = d => { const have = G.owned(); do { pick = (pick + d + S.ORDER.length) % S.ORDER.length; } while (!have.includes(S.ORDER[pick])); };
let follow3 = false; try { follow3 = localStorage.getItem('osechi-view') === 'follow'; } catch { /* private mode */ }
const showView = () => { $('stage').classList.toggle('topview', !follow3); $('viewbtn').textContent = follow3 ? '視点：三人称' : '視点：上から'; };
showView();
$('viewbtn').onclick = () => { $('viewbtn').blur(); follow3 = !follow3; try { localStorage.setItem('osechi-view', follow3 ? 'follow' : 'top'); } catch { /* private mode */ } showView(); };
// the capsule toy and the picture book
const label = (kind, gold) => `${gold ? '金の' : ''}${S.KINDS[kind].name}`;
function showGacha(got) {
  const rest = G.left();
  $('g-coins').textContent = G.mon(); $('g-tickets').textContent = G.isEndless() ? '∞' : G.tickets(); showPurse();
  $('g-have').textContent = `図鑑 ${G.owned().length}/${S.ORDER.length}　金 ${G.golds().length}`;
  $('g-result').innerHTML = !got ? `${G.PRICE}文かお年玉1枚で1回。勝つと+${G.WIN_PAY}文。<br>金色の姿は1/80（1.25％）で出ます。<br>${rest.length ? '全部そろうまで、同じ具は出ません。' : '全部そろいました。金色を狙えます（かぶりは200文戻る）。'}`
    : got.length === 1 ? `<img src="${portrait(got[0].kind, got[0].gold)}" alt=""><b>${label(got[0].kind, got[0].gold)}</b>必殺「${S.KINDS[got[0].kind].special}」<br>${got[0].fresh || got[0].gold ? S.KINDS[got[0].kind].desc : 'かぶり。200文戻りました'}`
    : `<ul>${got.map(x => `<li class="${x.gold ? 'gold' : x.fresh ? 'fresh' : ''}"><img src="${portrait(x.kind, x.gold)}" alt="">${label(x.kind, x.gold)}</li>`).join('')}</ul>`;
  $('g-draw').disabled = G.turns() < 1; $('g-ten').disabled = G.turns() < 10;
}
function spin(times) {
  const got = G.draw(times); if (!got) return;
  A.taiko(1);
  const best = got.find(x => x.gold) || got.find(x => x.fresh);
  if (best) pick = S.ORDER.indexOf(best.kind);
  showGacha(got);
  reveal(got, x => portrait(x.kind, x.gold), x => label(x.kind, x.gold));
}
// what is in the purse, and the invitation campaign while it lasts
function showPurse() {
  $('purse').textContent = G.isEndless() ? 'ガチャ無限（持ち主用）' : `${G.PRICE}文でガチャ1回　いま${G.mon()}文・お年玉${G.tickets()}枚`;
  for (const b of document.querySelectorAll('.invite')) {
    b.hidden = !G.inviteOpen();
    b.innerHTML = `LINEで共有　あと${G.inviteNeeds()}人でお年玉${G.INVITE_GIFT}枚<small>1月1日23:59まで・あと${G.giftsLeft()}回もらえる</small>`;
  }
}
for (const b of document.querySelectorAll('.invite')) b.onclick = () => {
  const url = location.origin + location.pathname + "?v=3";
  window.open('https://line.me/R/share?text=' + encodeURIComponent(`おせちバトルロワイヤルで勝負しよう！ ${url}`), '_blank', 'noopener');
  if (G.share()) { A.win(); flash(); }
  showPurse(); if (!$('gacha').hidden) showGacha();
};
showPurse();
$('gacha-open').onclick = () => { A.unlock(); showGacha(); $('gacha').hidden = false; offerGift(); };
$('g-close').onclick = () => { $('gacha').hidden = true; toTitle(); };
$('g-draw').onclick = () => spin(1);
$('g-ten').onclick = () => spin(10);
function showDex(sel = S.ORDER[pick]) {
  const have = G.owned(), k = S.KINDS[sel], mine = have.includes(sel), gold = G.isGold(sel);
  $('z-count').textContent = `${have.length}/${S.ORDER.length}　金 ${G.golds().length}`;
  $('z-one').innerHTML = mine ? `<img src="${portrait(sel, gold)}" alt=""><b>${label(sel, gold)}</b>ご利益「${k.luck}」<br>必殺「${k.special}」<br>${k.desc}` : '<b>？？？</b>まだ持っていません。ガチャで出ます。';
  $('z-use').hidden = !mine;
  $('z-use').onclick = () => { pick = S.ORDER.indexOf(sel); $('dex').hidden = true; ready = true; toTitle(); };
  if (!$('z-list').childElementCount) S.ORDER.forEach(kind => {
    const b = document.createElement('button'); b.dataset.kind = kind; b.onclick = () => showDex(kind); $('z-list').appendChild(b);
  });
  for (const b of $('z-list').children) {
    const kind = b.dataset.kind, got = have.includes(kind), shine = G.isGold(kind);
    b.className = `${got ? '' : 'none'}${shine ? ' gold' : ''}${kind === sel ? ' on' : ''}`;
    const want = got ? kind + (shine ? '*' : '') : '';
    if (b.dataset.shows !== want) { b.dataset.shows = want; b.innerHTML = got ? `<img src="${portrait(kind, shine)}" alt=""><span>${S.KINDS[kind].name}</span>` : '<span>？</span>'; }
  }
}
$('dex-open').onclick = () => { A.unlock(); $('dex').hidden = false; showDex(); };
$('z-close').onclick = () => { $('dex').hidden = true; };
const turn = d => { A.unlock(); stepPick(d); A.taiko(0.4); toTitle(); };
$('best').onclick = () => { A.unlock(); $('ladder-list').innerHTML = R.ladder(R.points()); $('ladder').hidden = false; };
$('ladder').onclick = () => { $('ladder').hidden = true; };
const toBoard = document.createElement('button');
toBoard.className = 'red'; toBoard.textContent = 'みんなのランキング';
toBoard.onclick = e => { e.stopPropagation(); $('ladder').hidden = true; showBoard(); };
$('ladder-list').after(toBoard);
// Browsers only allow sound after a tap: any first tap starts the menu music.
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => { A.unlock(); $('soundhint').hidden = true; });
A.loadMusic();
$('begin').onclick = () => { A.unlock(); A.taiko(); $('intro').hidden = false; };
$('intro-ok').onclick = () => { A.taiko(0.6); $('intro').hidden = true; choosing = true; ready = false; if (beginner()) startTutorial(); else toTitle(); };
$('menu-open').onclick = () => { A.unlock(); $('menu').hidden = false; };
$('menu-close').onclick = () => { $('menu').hidden = true; };
$('tutorial-open').onclick = () => { $('menu').hidden = true; startTutorial(); };
$('tut-end').onclick = () => { learned(); $('tut-end').blur(); toTitle(); };
$('go').onclick = () => { A.unlock(); A.taiko(0.6); ready = true; toTitle(); };
$('to-home').onclick = () => { ready = false; toTitle(); };
$('to-top').onclick = () => { choosing = false; toTitle(); };
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
$('start').onclick = () => { A.unlock(); A.taiko(); round = 1; endRun(); toAim(); };

// Test buttons for the owner only. They appear after opening the site once with ?test=<secret word>;
// the code holds just the word's hash, so reading it does not give the word away.
const TEST_HASH = '6ac5f66e01564a86265199679fce1f6208b5eb78c5fd7b08065f06c3cb725b01';
async function unlockTests() {
  let word = new URLSearchParams(location.search).get('test');
  if (word === 'off') { try { localStorage.removeItem('osechi-test'); } catch { /* private mode */ } return; }  // put the buttons away
  try { word ||= localStorage.getItem('osechi-test'); } catch { /* private mode */ }
  if (!word || !crypto.subtle) return;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(word));
  if ([...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('') !== TEST_HASH) return;
  try { localStorage.setItem('osechi-test', word); } catch { /* this visit only */ }
  $('tests').hidden = false;
  G.endless();  // the owner can turn the gacha as often as they like
  showPurse();
}
function testMatch(rig) {
  A.unlock(); A.taiko(); round = 1;
  Object.assign(S.rig, rig); toAim(); match.test = true;
  Object.assign(S.rig, { boss: false, hashi: 0 });
}
$('test-ebi').onclick = () => testMatch({ boss: true });
$('test-hashi').onclick = () => testMatch({ hashi: 35 });
unlockTests();
$('again').onclick = () => {
  A.unlock();
  if (match.online) return againOnline();
  if (!match.won && !match.saved) endRun();
  round = match.won ? round + 1 : match.saved ? round : 1; toAim();
};
$('back').onclick = () => { ready = true; toTitle(); };
// the key guide can be closed, and stays closed on this device
const closeKeys = () => $('keys').classList.add('closed');
try { if (localStorage.getItem('osechi-keys-closed')) closeKeys(); } catch { /* private mode */ }
$('keys-close').onclick = () => { closeKeys(); try { localStorage.setItem('osechi-keys-closed', '1'); } catch { /* private mode */ } };

// Keep a winning run after a loss by watching one rewarded video.
// Ad switches. Both stay false until the ads are approved.
// AD_PAGES: for each 320x50 banner space (title screen, result screen), the page that holds its ad tag.
// A space shows only once its page is named here. Never on the battle screen.
// REWARD_ON: turns on the two video rewards. ONLY after Google approves "H5 games ads" for this site.
const AD_PAGES = {
  title: 'ad-title.html',    // タイトル画面（最初の画面と、具を選ぶ画面）
  result: 'ad-result.html',  // 結果画面
};
const REWARD_ON = false;
const KEEP_WAIT = 12 * 60 * 60 * 1000;  // once per run, and not again within 12 hours
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const adTest = LOCAL && new URLSearchParams(location.search).has('adtest');  // placeholder ad, pretends three wins
const keepRec = () => { try { return JSON.parse(localStorage.getItem('osechi-keep')); } catch { return null; } };
const setKeepRec = r => { try { localStorage.setItem('osechi-keep', JSON.stringify(r)); } catch { /* private mode */ } };
const canKeep = () => { const r = keepRec(); return !r || (r.ended && Date.now() - r.at >= KEEP_WAIT); };
const endRun = () => { const r = keepRec(); if (r && !r.ended) setKeepRec({ ...r, ended: true }); };
if (adTest) try { localStorage.removeItem('osechi-keep'); } catch { /* private mode */ }  // reload to try again
if (REWARD_ON) window.adsbygoogle = window.adsbygoogle || [];
$('stage').classList.toggle('ads-on', adTest || Object.values(AD_PAGES).some(Boolean));
$('stage').classList.toggle('ads-result', adTest || !!AD_PAGES.result);  // the result screen only makes room when its banner exists
document.querySelectorAll('.ad-slot').forEach(slot => {
  const page = AD_PAGES[slot.dataset.ad];
  if (adTest) return;
  if (!page) { slot.style.display = 'none'; return; }
  // the tags write into the page they sit in, so each has a page of its own, loaded when first seen
  new IntersectionObserver((seen, watch) => {
    if (!seen.some(e => e.isIntersecting)) return;
    watch.disconnect();
    const frame = document.createElement('iframe');
    frame.width = 320; frame.height = 50; frame.title = '広告'; frame.scrolling = 'no'; frame.style.border = '0';
    frame.src = page;
    slot.replaceChildren(frame);
  }).observe(slot);
});

let adStreak = 0, adTimer = 0;
function offerKeep(won, streakBefore) {
  $('keep').hidden = true;
  if (adTest && !won && round === 1) { round = 4; streakBefore = 3; }
  adStreak = streakBefore;
  if (won || match.online || match.test || round <= 1 || !canKeep()) return;
  const lost = match;
  const offer = play => {
    $('keep').textContent = `動画広告を見て ${round - 1}連勝を守る`;
    $('keep').hidden = false;
    $('keep').onclick = () => { $('keep').hidden = true; play(); };
  };
  rewarded('keep-streak', '連勝を守れます', () => match === lost && phase === 'result', offer, () => keepRun(lost));
}
// offer(play) is called only when an ad is ready; reward() only when it was watched to the end
function rewarded(name, gain, valid, offer, reward) {
  if (REWARD_ON) {
    window.adsbygoogle.push({
      type: 'reward', name,
      beforeReward: showAdFn => { if (valid()) offer(showAdFn); },
      beforeAd: () => A.bgm(false),
      adViewed: reward,
      adDismissed: () => {},
    });
  } else if (adTest) offer(() => mockAd(gain, reward, () => offer(() => rewarded(name, gain, valid, offer, reward))));
}
// one more お年玉 for a video, up to GIFT_MAX a day
const GIFT_MAX = 3;
const giftRec = () => { const day = new Date().toDateString(); try { const r = JSON.parse(localStorage.getItem('osechi-adgift')); if (r?.day === day) return r; } catch { /* private mode */ } return { day, n: 0 }; };
function offerGift() {
  const b = $('g-ad'), left = GIFT_MAX - giftRec().n;
  b.hidden = true;
  if (left <= 0) return;
  rewarded('otoshidama', 'お年玉がもらえます', () => !$('gacha').hidden, play => {
    b.textContent = `動画を見て お年玉1枚（今日あと${left}回）`;
    b.hidden = false;
    b.onclick = () => { b.hidden = true; play(); };
  }, () => {
    try { localStorage.setItem('osechi-adgift', JSON.stringify({ day: giftRec().day, n: giftRec().n + 1 })); } catch { /* private mode */ }
    G.gift(1); A.win(); flash(); showGacha(); offerGift();
  });
}
function keepRun(lost) {
  if (match !== lost || phase !== 'result') return;
  match.saved = true;
  setKeepRec({ at: Date.now(), ended: false });
  try { localStorage.setItem('osechi-streak', adStreak); } catch { /* private mode */ }
  $('again').textContent = `${round - 1}連勝のまま再挑戦`;
}
// stand-in for the video, for trying the flow before the real ads are approved
function mockAd(gain, reward, closedEarly) {
  let left = 3;
  const count = () => { $('ad-left').textContent = left > 0 ? `あと${left}秒で${gain}` : '見終わりました。×で閉じてください'; };
  $('adwall').hidden = false; count();
  clearInterval(adTimer); adTimer = setInterval(() => { if (--left <= 0) clearInterval(adTimer); count(); }, 1000);
  $('ad-close').onclick = () => {
    clearInterval(adTimer); $('adwall').hidden = true;
    if (left <= 0) reward(); else closedEarly();  // closed early: no reward
  };
}
$('copy').onclick = () => {
  const done = ok => { $('copy').textContent = ok ? 'コピーした' : resultText; };
  try { navigator.clipboard.writeText(resultText).then(() => done(true), () => done(false)); } catch { done(false); }
};
$('mute').onclick = () => {
  A.unlock();
  if (A.toggle() && phase === 'fight' && !A.fighting()) A.bgm(true);
  showSound();
};
const showSound = () => { $('mute').textContent = ['音 なし', '音 小', '音 大'][A.soundLevel()]; };
showSound();

// ---- online ----
const note = text => { $('o-note').textContent = text; };
function openOnline(text = '') {
  phase = 'online'; A.bgm(false); show('online'); $('keys').hidden = true;
  $('o-menu').hidden = false; $('o-room').hidden = $('o-enter').hidden = true; $('o-title').textContent = 'ネット対戦';
  $('o-nick').value = nick; note(text);
  const pt = R.points('online');
  $('o-rate').innerHTML = `ネット対戦レート <strong>${pt}</strong>　${R.rankName(pt)}`;
}
function quitRoom() {
  timers.splice(0).forEach(clearInterval);
  const r = room; room = null; seats = {}; feed = null; outbox = []; heardInput = [];
  if (r) r.leave();
}
async function enter(how, code) {
  A.unlock(); quitRoom();
  note('接続しています…'); $('o-menu').hidden = $('o-enter').hidden = true;
  try {
    net ||= await import('./net.js');
    const kind = S.ORDER[pick], pt = R.points('online');
    const r = how === 'create' ? await net.create(kind, 'friend', pt, nick, G.isGold(kind)) : how === 'join' ? await net.join(code, kind, pt, nick, G.isGold(kind)) : await net.random(kind, pt, nick, G.isGold(kind));
    if (phase !== 'online') { r.leave(); return; }
    attach(r);
  } catch (e) {
    console.warn(e);
    openOnline({ none: 'その合言葉の部屋はありません', busy: '試合中です。少し待ってから入ってください', full: '部屋がいっぱいです' }[e.message]
      || 'このページではネット対戦につながりませんでした');
  }
}
function attach(r) {
  room = r; roomState = 'wait'; roomMode = ''; seats = {}; heard = 0;
  showRoom();
  r.watch('host', h => { if (room === r && !h) { quitRoom(); openOnline('部屋を作った人が抜けました'); } });
  r.watch('mode', v => { roomMode = v || roomMode; showRoom(); });
  r.watch('seats', v => { seats = v || {}; showRoom(); });
  r.watch('state', v => {
    if (!v) return;
    roomState = v;
    if (v === 'wait' && match.online && phase !== 'online') { phase = 'online'; show('online'); }
    showRoom();
  });
  if (r.host) hostLoop(r); else r.watch('snap', v => { if (v && room === r) receive(JSON.parse(v)); });
}
const people = () => Object.keys(seats).filter(i => seats[i]);
function showRoom() {
  if (!room || phase !== 'online') return;
  const random = roomMode === 'random';
  $('o-menu').hidden = true; $('o-room').hidden = false;
  $('o-title').textContent = random ? '相手を探しています' : '友達と対戦';
  $('o-key').innerHTML = random ? '' : `合言葉<b>${wordOf(room.code)}</b><small>友達には、この3つを順に伝えてください</small>`;
  $('o-kind').textContent = S.KINDS[S.ORDER[pick]].name; $('o-skill').textContent = `必殺「${S.KINDS[S.ORDER[pick]].special}」`;
  $('o-invite').hidden = random;
  $('o-start').hidden = random || !room.host;
  $('o-seats').innerHTML = [0, 1, 2, 3].map(i => {
    const p = seats[i], k = p && S.KINDS[p.kind];
    const who = k && clean(p.name);
    return `<li class="${i === room.seat ? 'me' : ''}">${k ? `${who ? `<b>${who}</b>　` : ''}${k.name}　${R.rankName(p.pt)}${i === room.seat ? '（あなた）' : ''}` : '空き（始まるとCPU）'}</li>`;
  }).join('');
  note(random ? '少し待っても来なければ、CPUと始めます' : room.host ? '友達がそろったら「はじめる」' : '部屋を作った人が始めるのを待っています');
}

// the host: collects people's taps, runs the match and reports it
function hostLoop(r) {
  let waited = 0, together = 0, last = performance.now(), since = 0, running = false, started = 0;
  const begin = () => {
    if (roomState !== 'wait') return;
    const spare = S.ORDER.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(a => a[1]).filter(k => !people().some(i => seats[i].kind === k));
    const humans = [0, 1, 2, 3].map(i => !!seats[i]);
    const kinds = [0, 1, 2, 3].map(i => (S.KINDS[seats[i]?.kind] ? seats[i].kind : spare.pop()));
    const n = Date.now();
    const names = [0, 1, 2, 3].map(i => clean(seats[i]?.name)), golds = [0, 1, 2, 3].map(i => !!seats[i]?.gold);
    r.closeLobby();
    r.set('input', null);
    heardInput = []; seq = 0; feed = { n, kinds, humans, names, golds, ev: [] };
    startMatch(feed);
    r.set('snap', JSON.stringify(snapshot()));
    r.set('state', 'play'); roomState = 'play';
    started = performance.now(); running = false; last = started;
  };
  r.begin = begin;
  r.watch('input', v => {
    if (!v || !match.online || roomState !== 'play') return;
    for (const i of Object.keys(v)) {
      let data;
      try { data = JSON.parse(v[i]); } catch { continue; }
      const f = match.fighters[i], had = heardInput[i] || { t: 0, s: 0 };
      if (!f || !f.human || data.n !== feed.n) continue;
      // no more than a few taps per message, however fast someone claims to be
      if (data.s > had.s) S.useSpecial(match, f);
      S.move(f, +data.x || 0, +data.z || 0);
      heardInput[i] = data;
    }
  });
  timers.push(setInterval(() => {
    const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (roomState === 'wait') {
      if (roomMode !== 'random') return;
      waited += dt;
      if (people().length > 1) together += dt;
      if (people().length === 4 || together > 8 || (people().length === 1 && waited > 20)) { waited = together = 0; begin(); }
      return;
    }
    if (!match.online) return;
    if (!running) {
      if (now - started < 2400) return;
      running = true;
      const a = Math.random() * Math.PI * 2;
      S.launch(match, Math.cos(a) * 6, Math.sin(a) * 6);
    }
    // someone who left is taken over by the computer
    match.fighters.forEach((f, i) => { if (i && f.human && !f.clone && !seats[i]) f.human = false; });
    const wasOver = match.over;
    for (let left = dt; left > 0.001; left -= 1 / 60) S.step(match, Math.min(left, 1 / 60));
    for (const e of match.events.splice(0)) {
      outbox.push(e);
      feed.ev.push({ i: ++seq, at: now, e: JSON.stringify(e, (key, val) => (val && val.kind && val.owner !== undefined && key !== '' ? { $f: val.id } : val)) });
    }
    since += dt;
    if (since < 0.066 && !(match.over && !wasOver)) return;
    since = 0;
    feed.ev = feed.ev.filter(x => now - x.at < 1500);
    if (!wasOver) r.set('snap', JSON.stringify(snapshot()));
  }, 33));
}
const FIELDS = ['x', 'z', 'y', 'vx', 'vz', 'boost', 'heat', 'gauge', 'dash', 'guard', 'big', 'giant', 'vortex', 'combo', 'frozen', 'hidden', 'counter', 'small'];
const round2 = v => Math.round(v * 100) / 100;
function snapshot() {
  return {
    n: feed.n, kinds: feed.kinds, humans: feed.humans, names: feed.names, golds: feed.golds, ev: feed.ev.map(x => [x.i, x.e]),
    time: round2(match.time), over: match.over, winner: match.winner ? match.winner.id : -1,
    f: match.fighters.map(f => [f.kind, f.owner, +f.clone, +f.alive, +f.human, ...FIELDS.map(k => round2(f[k]))]),
    shots: match.shots.map(s => ({ x: round2(s.x), z: round2(s.z), vx: round2(s.vx), vz: round2(s.vz), size: s.size })),
    bolts: match.bolts.map(b => ({ x: round2(b.x), z: round2(b.z) })),
    coins: match.coins.map(c => ({ x: round2(c.x), z: round2(c.z), t: round2(c.t) })),
    traps: match.traps.map(t => ({ x: round2(t.x), z: round2(t.z) })),
    ice: match.ice.map(p => ({ x: round2(p.x), z: round2(p.z), r: p.r })),
    walls: match.walls.map(w => ({ x: round2(w.x), z: round2(w.z), a: round2(w.a), half: w.half })),
    mochi: { on: match.mochi.on, x: round2(match.mochi.x), z: round2(match.mochi.z), y: round2(match.mochi.y), t: round2(match.mochi.t) },
    raided: round2(match.raided), boss: { y: round2(match.boss.y), phase: match.boss.phase, move: match.boss.move, mt: round2(match.boss.mt), tx: round2(match.boss.tx), tz: round2(match.boss.tz), hp: Math.ceil(match.boss.hp), beaten: match.boss.beaten, state: match.boss.state, t: round2(match.boss.t), x: round2(match.boss.x), z: round2(match.boss.z), vx: round2(match.boss.vx), vz: round2(match.boss.vz) },
    hashi: match.hashi.map(h => ({ state: h.state, t: round2(h.t), x: round2(h.x), z: round2(h.z), caught: h.caught ? h.caught.id : -1 })),
  };
}

function startMatch(game) {
  round = 1; roomState = 'play';
  phase = 'ready'; const made = S.createOnline(game.kinds, game.humans); made.golds = (game.golds || []).map(Boolean); newMatch(made); show('hud'); $('keys').hidden = !isPC;
  tally = { hits: 0, big: 0 }; outbox = [];
  $('pad').hidden = false;
  $('hint').innerHTML = 'スティックで体当たり<br>直前にグッと倒すと会心'; $('hint').hidden = false;
  countdown = 2.4; said = 4; startsAt = performance.now() + 2400;
  updateCount();
  match.names = (game.names || []).map(clean);
  match.fighters.forEach((f, i) => { if (i !== room.seat && nameOf(f)) { const t = world.nameTag(nameOf(f)); meshes[i].add(t); nameTags.push(t); } });
  caption('<b>ネット対戦</b>赤い「あなた」が、自分の具。', 2.2);
}
// a guest: take in the host's report
function receive(s) {
  lastSnap = performance.now();
  if (!match.online || sent.n !== s.n) {
    if (s.over) return;  // the end of a match we never saw
    sent = { n: s.n, t: 0, s: 0 }; heard = 0; sentTilt = '';
    startMatch(s);
  }
  s.f.forEach((row, i) => {
    const [kind, owner, clone, alive, human, ...v] = row;
    const fresh = !match.fighters[i];
    if (fresh) match.fighters[i] = { ...match.fighters[owner], id: i, isPlayer: false, x: v[0], z: v[1] };
    const f = match.fighters[i];
    Object.assign(f, { kind, owner, clone: !!clone, alive: !!alive, human: !!human });
    FIELDS.forEach((k, j) => { if (k !== 'x' && k !== 'z') f[k] = v[j]; });
    f.to = { x: v[0], z: v[1] };
  });
  match.time = s.time; match.shots = s.shots; match.bolts = s.bolts; match.coins = s.coins || []; match.traps = s.traps || []; match.ice = s.ice || []; match.walls = s.walls || []; match.boss = s.boss; match.raided = s.raided; match.mochi = s.mochi;
  match.hashi = s.hashi.map(h => ({ ...h, caught: match.fighters[h.caught] }));
  match.over = s.over; match.winner = match.fighters[s.winner] || null;
  for (const [i, text] of s.ev) {
    if (i <= heard) continue;
    heard = i;
    outbox.push(JSON.parse(text, (key, val) => (val && val.$f !== undefined ? match.fighters[val.$f] : val)));
  }
  updateCount();
}
// between reports, keep everything moving the way it was going
function follow(dt) {
  const age = Math.min(0.15, (performance.now() - lastSnap) / 1000), k = 1 - Math.exp(-18 * dt);
  for (const f of match.fighters) {
    if (!f.to || !f.alive) continue;
    f.x += (f.to.x + f.vx * age - f.x) * k; f.z += (f.to.z + f.vz * age - f.z) * k;
  }
}
function send(what) {
  sent[what]++;
  room.set(`input/${room.seat}`, JSON.stringify(sent));
}
function againOnline() {
  if (roomMode === 'random') { openOnline(); enter('random'); return; }
  phase = 'online'; show('online'); $('keys').hidden = true;
  $('o-menu').hidden = $('o-enter').hidden = true; $('o-room').hidden = false;
  room.update({ kind: S.ORDER[pick], pt: R.points('online'), gold: G.isGold(S.ORDER[pick]) });
  if (room.host) { room.set('state', 'wait'); roomState = 'wait'; }
  showRoom();
  if (!room.host && roomState !== 'wait') note('部屋を作った人を待っています');
}
$('online-open').onclick = () => { A.unlock(); ready = true; openOnline(); };
$('o-random').onclick = () => enter('random');
$('o-create').onclick = () => enter('create');
// A room's word is three osechi, picked by tapping: easy to say out loud, nothing to type.
const LETTERS = 'ABCDEFGHJKLM';
const dishOf = c => S.KINDS[S.ORDER[LETTERS.indexOf(c)]];
const wordOf = code => [...code.slice(1)].map(c => dishOf(c)?.name || c).join('・');
let word = '';
function showWord() {
  [...$('o-slots').children].forEach((slot, i) => { slot.textContent = word[i] ? dishOf(word[i]).name : '？'; });
  $('o-join').disabled = word.length < 3;
}
S.ORDER.slice(0, LETTERS.length).forEach((kind, i) => {
  const b = document.createElement('button');
  b.textContent = S.KINDS[kind].name; b.style.borderColor = S.KINDS[kind].color;
  b.onclick = () => { if (word.length < 3) { word += LETTERS[i]; A.taiko(0.3); showWord(); } };
  $('o-foods').append(b);
});
function openWord(code = '') {
  word = code; showWord();
  $('o-menu').hidden = true; $('o-enter').hidden = false;
}
$('o-word').onclick = () => openWord();
$('o-erase').onclick = () => { word = word.slice(0, -1); showWord(); };
$('o-join').onclick = () => enter('join', 'O' + word);
$('o-nick').oninput = () => {
  nick = clean($('o-nick').value);
  try { localStorage.setItem('osechi-name', nick); } catch { /* private mode */ }
  room?.update({ name: nick });
};
const swap = d => {
  stepPick(d); A.taiko(0.4);
  room?.update({ kind: S.ORDER[pick], gold: G.isGold(S.ORDER[pick]) }); showRoom();
};
$('o-prev').onclick = () => swap(-1);
$('o-next').onclick = () => swap(1);
$('o-start').onclick = () => { A.unlock(); A.taiko(); room?.begin?.(); };
$('o-back').onclick = () => (room ? (quitRoom(), openOnline()) : !$('o-enter').hidden ? openOnline() : toTitle());
// send the room invitation straight to a friend: the phone's share sheet (LINE and others), or LINE's share page
$('o-invite').onclick = () => {
  const url = `${location.origin}${location.pathname}?v=2&room=${room.code}`;
  const text = 'おせちバトルロワイヤルで対戦しよう！';
  const line = () => window.open('https://line.me/R/share?text=' + encodeURIComponent(`${text} ${url}`), '_blank', 'noopener');
  if (!navigator.share) return line();
  navigator.share({ text, url }).catch(e => { if (e.name !== 'AbortError') note(`送れませんでした。このURLを友達に送ってください ${url}`); });
};

// drawing
// 雲隠れ: rivals cannot see you at all; you see yourself as a ghost
function conceal(obj, hide, mine) {
  const u = obj.userData;
  if (!!u.hid === hide) return;
  u.hid = hide;
  if (!mine) { obj.visible = !hide; return; }
  u.spin.traverse(o => {
    for (const m of [].concat(o.material || [])) { m.transparent = hide; m.opacity = hide ? 0.35 : 1; m.needsUpdate = true; }
  });
}
function pose(dt) {
  syncMeshes();
  match.fighters.forEach((f, i) => {
    const obj = meshes[i], u = obj.userData;
    if (f.alive) {
      const rate = 24 + (f.dash > 0 ? 14 : 0);
      u.angle += rate * dt * (phase === 'fight' ? 1 : 0);
      u.spin.rotation.y = phase === 'fight' ? u.angle : 0;
      u.tilt.rotation.set(f.vz * 0.02, 0, -f.vx * 0.02);
      const still = phase === 'title' && choosing;  // hold everything steady while you pick
      u.wob = Math.max(0, (u.wob || 0) - dt * 1.6);
      const squash = still ? 0 : Math.sin(time * 14 + i * 2) * (SOFT.has(f.kind) ? 0.055 : 0.025) + Math.sin(u.wob * 22) * u.wob * 0.28;
      u.tilt.scale.set(1 + squash, 1 - squash, 1 + squash);
      obj.position.set(f.x, f.y, f.z);
      if (u.mark) {
        // the name tag introduces you, then gets out of the way and leaves a small arrow
        const intro = phase !== 'fight' || match.time < 2.5;
        u.mark.visible = !still;  // the name is written under the dish while you pick
        u.mark.children[2].visible = intro;
        u.mark.scale.setScalar(intro ? 1 : 0.55);
        u.mark.position.y = (intro ? 2 : 1.6) + (still ? 0 : Math.sin(time * 7) * (intro ? 0.12 : 0.06));
      }
      u.ring.position.y = 0.06 - f.y / obj.scale.y;  // the spin mark stays on the floor
      const size = (f.clone ? 0.68 : 1) * (f.giant > 0 ? 1.65 : f.big > 0 ? 1.3 : 1) * (f.small > 0 ? 0.65 : 1);
      conceal(obj, f.hidden > 0, f === me());
      obj.scale.setScalar(obj.scale.x + (size - obj.scale.x) * Math.min(1, dt * 10));
      u.ring.material.opacity = phase === 'fight' ? Math.min(1, 0.7 + f.boost / 80) : 0.15;
      if (!still) u.ring.rotation.z -= rate * dt * 0.8;
      u.ring.scale.setScalar(S.KINDS[f.kind].r / 0.66);
      u.shield.visible = (f.guard > 0 || f.vortex > 0 || f.counter > 0) && !(f.hidden > 0);
      if (u.shield.visible) u.shield.material.color.set(f.counter > 0 ? '#ffe027' : f.vortex > 0 ? '#2fe39a' : '#ff6f9a');
      if (phase === 'fight' && f.frozen > 0) { u.spin.rotation.y = u.angle = 0; world.burst(f.x, 0.5, f.z, 2, 1, '#cfefff'); }
      if (phase === 'fight' && f.combo > 0) world.burst(f.x, 0.4, f.z, 3, 2, '#ff3b2f');
      if (phase === 'fight' && f.vortex > 0) {
        const a = time * 16;
        for (const s of [0, 2.1, 4.2]) world.burst(f.x + Math.cos(a + s) * 2, 0.3, f.z + Math.sin(a + s) * 2, 2, 0.6, '#3fe0a0');
      }
      if (phase === 'fight' && f.dash > 0) world.burst(f.x, 0.4, f.z, 3, 1.5, '#ff7a30');
    } else if (u.toppled) {
      u.tilt.rotation.x += (1.45 - u.tilt.rotation.x) * Math.min(1, dt * 5);
      u.ring.visible = false;
      obj.position.y -= dt * 0.12;
      if (obj.position.y < -0.5) obj.visible = false;
    }
  });

  world.props(match.traps, match.ice, match.walls, time);
  world.boss(match.boss, time);
  world.mochi(match.mochi, time);
  if (phase === 'fight') for (const f of match.fighters) if (f.alive && f.heat >= S.HEAT_MAX && Math.random() < 0.7) world.burst(f.x, 0.3 + f.y, f.z, 4, 2.4, Math.random() < 0.5 ? '#ff4a12' : '#ffb020');
  const tips = world.serve(match.hashi, dt);
  match.hashi.forEach((h, i) => {
    const ring = world.dangers[i], tip = tips[i];
    ring.visible = h.state === 'warn';
    if (h.state === 'warn') {
      ring.position.set(h.x, 0.06 + i * 0.002, h.z);
      ring.material.opacity = 0.55 + 0.45 * Math.sin(time * 18);
      ring.scale.setScalar(1 + Math.max(0, h.t - 0.7) * 0.7);
    } else if (h.state === 'leave' && h.caught) {
      // carried to the mouth, then gone
      if (tip) meshes[h.caught.id].position.set(tip.x, tip.y - 0.2, tip.z);
      else meshes[h.caught.id].visible = false;
    }
  });
  if (match.hashi.every(h => h.state === 'idle')) match.fighters.forEach((f, i) => { if (meshes[i].userData.grabbed) meshes[i].visible = false; });

  for (let i = falling.length - 1; i >= 0; i--) {
    const d = falling[i];
    d.v.y -= 22 * dt;
    d.obj.position.x += d.v.x * dt; d.obj.position.y += d.v.y * dt; d.obj.position.z += d.v.z * dt;
    d.obj.rotation.x += dt * 9; d.obj.rotation.z += dt * 6;
    if (d.obj.position.y < -4 || !d.obj.parent) { d.obj.visible = false; falling.splice(i, 1); }
  }
}

function tick(dt, draw = true) {
  time += dt;
  captionT -= dt; if (captionT <= 0) $('caption').style.opacity = 0;
  popT -= dt; excited -= dt;
  let g = dt;
  if (freeze > 0) { freeze -= dt; g = 0; }
  else if (slow > 0) { slow -= dt; g = dt * 0.3; if (slow <= 0) focus = null; }

  // the first frames of a match are slow while the dishes are prepared: count once they run smoothly
  if (phase === 'ready' && !match.online && settle > 0) settle -= dt < 0.05 ? 1 : 0.25;
  else if (phase === 'ready') {
    // online everyone counts on the wall clock, so slow phones still start together
    countdown = match.online ? (startsAt - performance.now()) / 1000 : countdown - dt;
    const beat = match.online ? 0.8 : 1, n = Math.ceil(countdown / beat);
    if (n < said && n > 0) { said = n; count(n, beat); A.count(); }
    if (countdown <= 0) {
      phase = 'fight'; count('勝負！', 0.9); A.count(true); A.bgm(true);
      track('play_start', { mode: match.online ? 'online' : 'cpu', dish: me().kind });
      const f = match.fighters[0], a = Math.atan2(-f.z, -f.x) + (Math.random() - 0.5) * 1.2;
      if (!match.online) S.launch(match, Math.cos(a) * 6, Math.sin(a) * 6);
    }
  }
  if (phase === 'fight') {
    steer();
    if (match.time > 5) $('hint').hidden = true;
    // online the host's clock runs the match, so nobody's hit-stop slows the others
    if (match.tutorial && g) tutTick(g);
    if (!match.online) { if (g) S.step(match, g); }
    else if (!room.host) follow(dt);
    syncMeshes();
    world.setShots(match.shots);
    world.setCoins(match.coins || []);
    for (const b of match.bolts) if (Math.random() < 0.6) world.burst(b.x, 0.15, b.z, 2, 2.5, '#6fd8ff');
    for (const e of match.online ? outbox.splice(0) : match.events.splice(0)) {
      if (e.type === 'ringout' || e.type === 'grab' || e.type === 'stop') e.f.lost = e.type;
      handle(e);
      if (match.tutorial) tutSaw(e);
    }
    const bs = match.boss.state;
    $('alarm').hidden = bs !== 'warn';
    $('raid').hidden = bs !== 'roar' && bs !== 'rampage';
    $('raidbar').style.width = match.boss.hp / S.BOSS_HP * 100 + '%';
    const p = me(), btn = $('special');
    $('boostbar').style.width = p.boost / S.BOOST_MAX * 100 + '%';
    $('boost').textContent = p.heat >= S.HEAT_MAX ? 'MAX！' : `${p.heat}／${S.HEAT_MAX}`;
    $('meters').classList.toggle('max', p.heat >= S.HEAT_MAX);
    btn.querySelector('i').style.height = p.gauge + '%';
    const label = (p.gauge >= 100 ? '押せ！<br>' : '') + S.KINDS[p.kind].special;
    const span = btn.querySelector('span'); if (span.dataset.label !== label) { span.dataset.label = label; span.innerHTML = label; }
    btn.classList.toggle('ready', p.gauge >= 100);
    if (match.online && !room.host && performance.now() - lastSnap > 2500) caption('相手の通信を待っています…', 0.3);
    if (match.time - match.raided > S.SUDDEN_DEATH && !match.sudden) { match.sudden = true; caption('<b>延長戦</b>お重が、傾きはじめた。'); A.taiko(); }
    if (match.over && time > overAt) { if (match.tutorial) tutDone(); else showResult(); }
  }
  pose(match.online && phase === 'fight' ? dt : g);
  // nothing to draw while a full screen picture or menu hides the room
  const hidden = (phase === 'title' && !choosing) || ['intro', 'gacha', 'dex', 'ladder'].some(id => !$(id).hidden);
  idle += dt;
  if (draw && !hidden && idle >= (phase === 'title' ? 0.031 : 0.015)) {
    const p = me(), span = Math.min(0.1, idle);
    idle = 0;
    world.update(span, time, { calm: phase === 'title',
      title: phase === 'title' || phase === 'online', still: phase === 'title' && choosing, hero: phase === 'title' && choosing ? p : null, reach: match.hashi.some(h => h.state !== 'idle') || match.boss.state === 'rampage' || match.boss.state === 'down', cine: match.boss.state === 'warn' || match.boss.state === 'roar' ? match.boss : null, plate: phase === 'result' && !match.won, focus, excited: excited > 0 || phase === 'title',
      follow: follow3, watch: phase === 'title' || phase === 'online' ? null : p.alive ? p : match.fighters.find(f => f.alive),
    });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!window.__manual) tick(dt);
  requestAnimationFrame(frame);
}
new ResizeObserver(() => world.resize()).observe(stage);
world.resize();
toTitle();
// what changed: once for each update
const NEWS = '2026-12-30';
try { if (localStorage.getItem('osechi-news') !== NEWS && !beginner()) $('news').hidden = false; } catch { /* private mode */ }
$('news-ok').onclick = () => { $('news').hidden = true; try { localStorage.setItem('osechi-news', NEWS); } catch { /* this visit only */ } };
// an invitation link lands on the join screen with the code filled in
const invited = new URLSearchParams(location.search).get('room');
if (invited && /^O[A-M]{3}$/i.test(invited)) { openOnline('「この部屋に入る」で参加します'); openWord(invited.slice(1).toUpperCase()); }
window.__ready = true;
window.__game = { tick, special, get match() { return match; }, get phase() { return phase; } };
requestAnimationFrame(frame);

// Screens, input and the frame loop.
import { createScene, makeFighter } from './scene.js';
import * as S from './sim.js';
import * as A from './audio.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('view');
const store = {
  get: () => { try { return Number(localStorage.getItem('osechi-best')) || 0; } catch { return 0; } },
  set: v => { try { localStorage.setItem('osechi-best', v); } catch { /* private mode */ } },
};

// wait briefly for the brush font so canvas textures use it
try {
  await Promise.race([document.fonts.load('800 100px "Shippori Mincho B1"', '寿重箱福春謹賀新年迎おせちバトルロワイヤル'), new Promise(r => setTimeout(r, 2500))]);
} catch { /* system mincho is fine */ }

const world = createScene(canvas);
// mouse and keyboard machines get the key list on screen
const isPC = matchMedia('(hover: hover) and (pointer: fine)').matches;
document.body.classList.toggle('pc', isPC);
let phase = 'title', pick = 0, round = 1, match = null, meshes = [], drag = null;
let time = 0, freeze = 0, slow = 0, focus = null, overAt = 0, excited = 0, captionT = 0, popT = 0;
let tally = { hits: 0, big: 0 }, resultText = '', countdown = 0, said = 4;

const show = name => {
  for (const id of ['title', 'hud', 'result']) $(id).hidden = id !== name;
  $('keys').hidden = !isPC || name === 'result';
};
const caption = (html, sec = 1.8) => { $('caption').innerHTML = html; $('caption').style.opacity = 1; captionT = sec; };
function pop(text) {
  const p = $('pop'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); popT = 0.9;
}

const spare = {};
function syncMeshes() {
  while (meshes.length < match.fighters.length) {
    const f = match.fighters[meshes.length];
    const key = f.kind + (f.isPlayer ? '*' : '');
    const m = spare[key]?.pop() || makeFighter(f.kind, f.isPlayer);
    m.userData.key = key; m.visible = true; m.scale.setScalar(1); m.position.set(f.x, 0, f.z); m.rotation.set(0, 0, 0);
    if (f.clone) m.scale.setScalar(0.68);
    world.scene.add(m); meshes.push(m);
  }
}
function newMatch() {
  falling.length = 0;
  meshes.forEach(m => { world.scene.remove(m); m.userData.toppled = false; (spare[m.userData.key] ||= []).push(m); }); meshes = [];
  match = S.createMatch(S.ORDER[pick], round);
  syncMeshes();
  focus = null; slow = freeze = excited = overAt = 0; drag = null;
  world.setShots([]); $('cutin').classList.remove('go');
  world.hashi.visible = world.danger.visible = false;
}

function toTitle() {
  phase = 'title'; round = 1; A.bgm(false); newMatch(); show('title');
  const k = S.KINDS[S.ORDER[pick]];
  $('name').textContent = k.name;
  $('skill').innerHTML = `ご利益「${k.luck}」<br>必殺「${k.special}」<br>${k.desc}`;
  $('best').textContent = store.get() ? `最高 ${store.get()}連勝` : '最後の一つになれば勝ち';
}
function toAim() {
  phase = 'ready'; newMatch(); show('hud'); tally = { hits: 0, big: 0 };
  $('pad').hidden = false;
  $('hint').innerHTML = '画面を連打して加速';
  $('hint').hidden = false;
  countdown = 2.4; said = 4;
  updateCount();
  caption(`<b>第${'一二三四五六七八九十'[round - 1] || round}番</b>${round === 1 ? 'まだ、だれも本気ではない。' : '相手の目つきが変わった。'}`, 2.2);
}
function accel() {
  if (phase !== 'fight') return;
  const f = match.fighters[0];
  S.tap(match, f);
  A.tick(f.boost);
  world.burst(f.x, 0.3, f.z, 6, 1.6, '#ffd166');
}
function special() {
  if (phase === 'fight') S.useSpecial(match, match.fighters[0]);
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
  $('round').textContent = round === 1 ? '第一番' : `${round - 1}連勝中`;
}

const falling = [];
function handle(e) {
  if (e.type === 'land') {
    world.burst(e.x, 0.1, e.z, 8, 2, '#ffb060'); A.taiko(0.25);
  } else if (e.type === 'hit') {
    const big = e.power > 6.5;
    tally.hits++;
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
  } else if (e.type === 'bolt') {
    A.boom(); freeze = 0.08; world.shake(1); pop('落雷！'); flash();
    world.fx('pillar', e.x, e.z, '#bfefff', 2); world.fx('pillar', e.x, e.z, '#ffffff', 0.7);
    world.fx('ring', e.x, e.z, '#6fd8ff', 1.3); world.burst(e.x, 0.3, e.z, 70, 9, '#9fe6ff');
  } else if (e.type === 'blink') {
    A.whoosh(); world.fx('ring', e.x, e.z, '#ff9a8a', 0.8); world.burst(e.x, 0.5, e.z, 30, 4, '#ffffff');
  } else if (e.type === 'volley') {
    A.whoosh(); A.taiko(0.6); world.fx('ring', e.x, e.z, '#fff27a', 1.6); world.burst(e.x, 0.5, e.z, 40, 7, '#fff27a');
  } else if (e.type === 'warn') {
    A.warn(); caption('箸が、来る。<br><small>連打で逃げろ</small>', 1.6);
  } else if (e.type === 'miss') {
    A.taiko(0.6); world.shake(0.25);
  } else if (e.type === 'vanish') {
    meshes[e.f.id].visible = false;
  } else if (e.type === 'ringout' || e.type === 'grab' || e.type === 'stop') {
    const obj = meshes[e.f.id];
    obj.userData.ring.visible = obj.userData.shield.visible = false;
    if (!e.f.clone) {
      A.out_(); world.shake(0.35); excited = 1.4;
      const name = e.f.isPlayer ? 'あなた' : S.KINDS[e.f.kind].name;
      caption({ ringout: `${name}、場外。`, grab: `${name}は、つままれた。`, stop: `${name}の回転が、止まった。` }[e.type]);
      if (e.type === 'ringout') { slow = 0.7; focus = { x: e.x, z: e.z }; }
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
  phase = 'result'; show('result');
  const won = match.winner === match.fighters[0];
  const me = S.KINDS[S.ORDER[pick]].name;
  if (won) {
    A.win();
    if (round > store.get()) store.set(round);
    $('verdict').textContent = `${round}連勝`;
    $('story').textContent = `${me}、今年の主役。\n${round >= 3 ? '親戚一同が、こちらを見ている。' : 'だが、お重はまだ荒れている。'}`;
    $('again').textContent = '次の番へ';
  } else {
    A.lose();
    $('verdict').textContent = '敗';
    const f = match.fighters[0];
    $('story').textContent = f.lost === 'grab' ? `${me}は、おじさんの口へ。\nよく噛まれた。`
      : f.lost === 'ringout' ? `${me}、畳に落ちる。\n三秒ルールは、適用されなかった。`
      : `${me}、敗れる。\nそして誰も、箸をつけなかった。`;
    $('again').textContent = 'もう一番';
  }
  $('stats').textContent = `激突 ${tally.hits}回　大激突 ${tally.big}回　最高 ${store.get()}連勝`;
  resultText = `おせちバトルロワイヤル：${me}で${won ? `${round}連勝中` : `${round - 1}連勝で散った`}。大激突${tally.big}回。`;
  $('post').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(resultText + ' #おせちバトルロワイヤル');
  $('copy').textContent = '結果をコピー';
  match.won = won;
}

// input: tap the field to speed up, plus one button for the special
canvas.addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); accel(); });
$('special').addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); special(); });
addEventListener('keydown', e => {
  if (phase !== 'fight' && phase !== 'ready') return;
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyE' || e.code === 'Space') accel();
  if (e.code === 'KeyK' || e.code === 'ShiftLeft') special();
});
const turn = d => { A.unlock(); pick = (pick + d + S.ORDER.length) % S.ORDER.length; A.taiko(0.4); toTitle(); };
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
$('start').onclick = () => { A.unlock(); A.taiko(); round = 1; toAim(); };
$('again').onclick = () => { A.unlock(); round = match.won ? round + 1 : 1; toAim(); };
$('back').onclick = toTitle;
$('copy').onclick = () => {
  const done = ok => { $('copy').textContent = ok ? 'コピーした' : resultText; };
  try { navigator.clipboard.writeText(resultText).then(() => done(true), () => done(false)); } catch { done(false); }
};
$('mute').onclick = () => {
  A.unlock();
  const m = A.toggle(); $('mute').textContent = m ? '音 なし' : '音 あり';
  if (!m && phase === 'fight') A.bgm(true);
};

// drawing
function pose(dt) {
  syncMeshes();
  match.fighters.forEach((f, i) => {
    const obj = meshes[i], u = obj.userData;
    if (f.alive) {
      const rate = 24 + (f.dash > 0 ? 14 : 0);
      u.angle += rate * dt * (phase === 'fight' ? 1 : 0);
      u.spin.rotation.y = phase === 'fight' ? u.angle : 0;
      u.tilt.rotation.set(f.vz * 0.02, 0, -f.vx * 0.02);
      const squash = Math.sin(time * 14 + i * 2) * 0.025;
      u.tilt.scale.set(1 + squash, 1 - squash, 1 + squash);
      obj.position.set(f.x, f.y, f.z);
      if (u.mark) {
        // the name tag introduces you, then gets out of the way and leaves a small arrow
        const intro = phase !== 'fight' || match.time < 2.5;
        u.mark.children[2].visible = intro;
        u.mark.scale.setScalar(intro ? 1 : 0.55);
        u.mark.position.y = (intro ? 2 : 1.6) + Math.sin(time * 7) * (intro ? 0.12 : 0.06);
      }
      u.ring.position.y = 0.06 - f.y / obj.scale.y;  // the spin mark stays on the floor
      const size = (f.clone ? 0.68 : 1) * (f.giant > 0 ? 1.65 : f.big > 0 ? 1.3 : 1);
      obj.scale.setScalar(obj.scale.x + (size - obj.scale.x) * Math.min(1, dt * 10));
      u.ring.material.opacity = phase === 'fight' ? Math.min(1, 0.7 + f.boost / 80) : 0.15;
      u.ring.rotation.z -= rate * dt * 0.8;
      u.ring.scale.setScalar(S.KINDS[f.kind].r / 0.66);
      u.shield.visible = f.guard > 0 || f.vortex > 0;
      if (u.shield.visible) u.shield.material.color.set(f.vortex > 0 ? '#2fe39a' : '#ff6f9a');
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

  const h = match.hashi, g = world.hashi;
  world.danger.visible = h.state === 'warn';
  g.visible = h.state !== 'idle';
  if (h.state === 'warn') {
    world.danger.position.set(h.x, 0.06, h.z);
    world.danger.material.opacity = 0.55 + 0.45 * Math.sin(time * 18);
    world.danger.scale.setScalar(1 + Math.max(0, h.t - 0.7) * 0.7);
    g.position.set(h.x, 0.3 + Math.min(1, h.t / 0.45) * 2.6 + Math.max(0, h.t - 1.2) * 14, h.z);
    g.userData.s1.rotation.z = -0.16; g.userData.s0.rotation.z = 0.16;
  } else if (h.state === 'leave') {
    g.position.y += dt * 12 * Math.max(0, 0.8 - h.t);
    g.userData.s1.rotation.z = -0.04; g.userData.s0.rotation.z = 0.04;
    if (h.caught) meshes[h.caught.id].position.set(g.position.x, g.position.y - 0.2, g.position.z);
  }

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

  if (phase === 'ready') {
    countdown -= dt;
    const n = Math.ceil(countdown / 0.8);
    if (n < said && n > 0) { said = n; pop(['', '一', '二', '三'][n]); A.taiko(0.6); }
    if (countdown <= 0) {
      phase = 'fight'; pop('勝負'); A.taiko(1); A.bgm(true);
      const f = match.fighters[0], a = Math.atan2(-f.z, -f.x) + (Math.random() - 0.5) * 1.2;
      S.launch(match, Math.cos(a) * 6, Math.sin(a) * 6);
    }
  }
  if (phase === 'fight') {
    if (match.time > 5) $('hint').hidden = true;
    if (g) S.step(match, g);
    syncMeshes();
    world.setShots(match.shots);
    for (const b of match.bolts) if (Math.random() < 0.6) world.burst(b.x, 0.15, b.z, 2, 2.5, '#6fd8ff');
    for (const e of match.events.splice(0)) {
      if (e.type === 'ringout' || e.type === 'grab' || e.type === 'stop') e.f.lost = e.type;
      handle(e);
    }
    const p = match.fighters[0], btn = $('special');
    $('boostbar').style.width = p.boost / S.BOOST_MAX * 100 + '%';
    $('boost').textContent = `+${Math.round(p.boost)}%`;
    btn.querySelector('i').style.width = p.gauge + '%';
    btn.querySelector('span').textContent = p.gauge >= 100 ? `押せ！ ${S.KINDS[p.kind].special}` : S.KINDS[p.kind].special;
    btn.classList.toggle('ready', p.gauge >= 100);
    if (match.time > S.SUDDEN_DEATH && !match.sudden) { match.sudden = true; caption('<b>延長戦</b>お重が、傾きはじめた。'); A.taiko(); }
    if (match.over && time > overAt) showResult();
  }
  pose(g);
  if (draw) {
    const p = match.fighters[0];
    world.update(dt, time, {
      title: phase === 'title', focus, excited: excited > 0 || phase === 'title',
      watch: phase === 'title' ? null : p.alive ? p : match.fighters.find(f => f.alive),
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
window.__ready = true;
window.__game = { tick, accel, special, get match() { return match; }, get phase() { return phase; } };
requestAnimationFrame(frame);

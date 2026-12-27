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
  await Promise.race([document.fonts.load('800 100px "Shippori Mincho B1"', '寿重乱福春謹賀新年迎お'), new Promise(r => setTimeout(r, 2500))]);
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

function syncMeshes() {
  while (meshes.length < match.fighters.length) {
    const f = match.fighters[meshes.length];
    const m = makeFighter(f.kind, f.isPlayer);
    if (f.clone) m.scale.setScalar(0.68);
    world.scene.add(m); meshes.push(m);
  }
}
function newMatch() {
  meshes.forEach(m => world.scene.remove(m)); meshes = [];
  match = S.createMatch(S.ORDER[pick], round);
  syncMeshes();
  focus = null; slow = freeze = excited = overAt = 0; drag = null;
  world.hashi.visible = world.danger.visible = false;
}

function toTitle() {
  phase = 'title'; round = 1; A.bgm(false); newMatch(); show('title');
  const k = S.KINDS[S.ORDER[pick]];
  $('name').textContent = k.name;
  $('skill').innerHTML = `必殺「${k.special}」<br>${k.desc}`;
  $('best').textContent = store.get() ? `最高 ${store.get()}連勝` : '最後の一つになれば勝ち';
}
function toAim() {
  phase = 'ready'; newMatch(); show('hud'); tally = { hits: 0, big: 0 };
  $('pad').hidden = false;
  $('hint').innerHTML = 'なぞる：移動<br>タップ：体当たり<br>跳ぶ：よける';
  $('hint').hidden = false;
  countdown = 2.4; said = 4;
  updateCount();
  caption(`<b>第${'一二三四五六七八九十'[round - 1] || round}番</b>${round === 1 ? 'まだ、だれも本気ではない。' : '相手の目つきが変わった。'}`, 2.2);
}
const me = () => match.fighters[0];
const doDash = () => { if (phase === 'fight') S.dash(match, me()); };
const doJump = () => { if (phase === 'fight') S.jump(match, me()); };
function special() {
  if (phase === 'fight') S.useSpecial(match, match.fighters[0]);
}
function updateCount() {
  $('count').innerHTML = `<small>残り</small>${match.fighters.filter(f => f.alive && !f.clone).length}`;
  $('round').textContent = round === 1 ? '第一番' : `${round - 1}連勝中`;
}

const falling = [];
function handle(e) {
  if (e.type === 'dash') {
    A.whoosh();
    world.burst(e.f.x, 0.3, e.f.z, 10, 2, '#ffd9a0');
  } else if (e.type === 'jump') {
    A.hop();
  } else if (e.type === 'windup') {
    world.burst(e.f.x, 1.3, e.f.z, 14, 1.2, '#ff3018');
  } else if (e.type === 'land') {
    world.burst(e.x, 0.1, e.z, 8, 2, '#ffb060'); A.taiko(0.25);
  } else if (e.type === 'hit') {
    const big = e.power > 6.5;
    tally.hits++;
    world.burst(e.x, 0.5, e.z, Math.min(50, 6 + e.power * 4), 2 + e.power * 0.5, big ? '#fff2b0' : '#ff9a3c');
    A.clash(e.power);
    if (e.a.isPlayer || e.b.isPlayer || big) world.shake(Math.min(0.8, 0.12 + e.power * 0.05));
    if (big && popT <= 0) { tally.big++; freeze = 0.08; excited = 0.8; pop(e.power > 9 ? '超激突' : '大激突'); }
  } else if (e.type === 'special') {
    A.special();
    pop(S.KINDS[e.f.kind].special);
    world.burst(e.f.x, 0.6, e.f.z, 60, 5, e.f.kind === 'kamaboko' ? '#ff7aa8' : '#ffd166');
  } else if (e.type === 'warn') {
    A.warn(); caption('箸が、来る。<br><small>跳んでよけろ</small>', 1.6);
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
      : `${me}、力尽きた。\nそして誰も、箸をつけなかった。`;
    $('again').textContent = 'もう一番';
  }
  $('stats').textContent = `激突 ${tally.hits}回　大激突 ${tally.big}回　最高 ${store.get()}連勝`;
  resultText = `お重の乱：${me}で${won ? `${round}連勝中` : `${round - 1}連勝で散った`}。大激突${tally.big}回。`;
  $('post').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(resultText + ' #お重の乱');
  $('copy').textContent = '結果をコピー';
  match.won = won;
}

// input: the field is a floating stick, a quick tap on it is a lunge
const keys = new Set();
function steer() {
  if (!match) return;
  let x = 0, z = 0;
  if (drag) { x = drag.mx; z = drag.mz; }
  const k = (...c) => (c.some(v => keys.has(v)) ? 1 : 0);
  const kx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), kz = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
  if (kx || kz) { const n = Math.hypot(kx, kz); x = kx / n; z = kz / n; }
  me().move = { x, z };
}
canvas.addEventListener('pointerdown', e => {
  A.unlock();
  if (drag || phase === 'title') return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), far: 0, mx: 0, mz: 0 };
});
canvas.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const full = Math.max(34, canvas.clientWidth * 0.11);
  let dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  const d = Math.hypot(dx, dy);
  drag.far = Math.max(drag.far, d);
  if (d > full) {  // the stick follows the thumb, so turning back is instant
    drag.x += dx * (1 - full / d); drag.y += dy * (1 - full / d);
    dx *= full / d; dy *= full / d;
  }
  drag.mx = dx / full; drag.mz = dy / full;
});
const release = e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (e.type === 'pointerup' && drag.far < 10 && performance.now() - drag.at < 250) doDash();
  drag = null;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
for (const [id, act] of [['dash', doDash], ['jump', doJump], ['special', special]])
  $(id).addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); act(); });
addEventListener('keydown', e => {
  keys.add(e.code);
  if (phase !== 'fight' && phase !== 'ready') return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Space') doJump();
  if (e.code === 'KeyE' || e.code === 'KeyJ' || e.code === 'Enter') doDash();
  if (e.code === 'KeyK' || e.code === 'ShiftLeft') special();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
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
      const spinning = phase === 'fight' && (f.dash > 0 || f.stun > 0);
      const rate = f.stun > 0 ? 18 : 24;
      // the face keeps turning back to the camera often enough to be read
      // spin while attacking or flying, otherwise face where you are going
      if (spinning) u.angle += rate * dt;
      else {
        const want = phase === 'title' ? 0 : Math.atan2(f.face.x, f.face.z);
        u.angle += Math.atan2(Math.sin(want - u.angle), Math.cos(want - u.angle)) * Math.min(1, dt * 12);
      }
      u.spin.rotation.y = u.angle;
      const wobble = Math.max(0, 1 - f.spin / 40) * 0.2 + (f.windup > 0 ? 0.22 : 0);
      u.tilt.rotation.set(Math.sin(time * 9 + i) * wobble + f.vz * 0.02, 0, Math.cos(time * 9 + i) * wobble - f.vx * 0.02);
      const squash = Math.sin(time * 14 + i * 2) * 0.025;
      u.tilt.scale.set(1 + squash, 1 - squash, 1 + squash);
      obj.position.set(f.x, f.y, f.z);
      u.ring.position.y = 0.06 - f.y / obj.scale.y;  // the spin mark stays on the floor
      const size = (f.clone ? 0.68 : 1) * (f.big > 0 ? 1.3 : 1);
      obj.scale.setScalar(obj.scale.x + (size - obj.scale.x) * Math.min(1, dt * 10));
      u.ring.material.opacity = f.dash > 0 ? 1 : f.isPlayer ? 0.55 : 0.18;
      u.ring.rotation.z -= (f.dash > 0 ? 22 : 4) * dt;
      u.ring.scale.setScalar(S.KINDS[f.kind].r / 0.66);
      u.shield.visible = f.guard > 0;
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
    if (countdown <= 0) { phase = 'fight'; pop('勝負'); A.taiko(1); A.bgm(true); }
  }
  if (phase === 'fight') {
    if (match.time > 5) $('hint').hidden = true;
    steer();
    if (g) S.step(match, g);
    syncMeshes();
    for (const e of match.events.splice(0)) {
      if (e.type === 'ringout' || e.type === 'grab' || e.type === 'stop') e.f.lost = e.type;
      handle(e);
    }
    const p = match.fighters[0], btn = $('special');
    $('dash').classList.toggle('cool', p.dashCool > 0);
    $('jump').classList.toggle('cool', p.jumpCool > 0);
    $('grip').style.width = p.spin + '%';
    btn.querySelector('i').style.height = p.gauge + '%';
    btn.querySelector('span').textContent = p.gauge >= 100 ? '必殺！' : '必殺';
    btn.classList.toggle('ready', p.gauge >= 100);
    if (match.time > S.SUDDEN_DEATH && !match.sudden) { match.sudden = true; caption('<b>延長戦</b>踏ん張りが、効かなくなってきた。'); A.taiko(); }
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
window.__game = { tick, dash: doDash, jump: doJump, special, get match() { return match; }, get phase() { return phase; } };
requestAnimationFrame(frame);

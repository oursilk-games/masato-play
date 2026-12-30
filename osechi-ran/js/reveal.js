// The capsule-toy show: one of four New Year scenes in first person (see stage3d.js), worked by your own hand
// in three stages; then the dishes come out one at a time. The draw is already decided: the show only tells it.
import * as A from './audio.js';
import { createShow } from './stage3d.js';

// chances of each scene by the best thing inside: the rarer it is, the likelier the grander scene
const SCENE = { plain: [50, 30, 15, 5], fresh: [25, 30, 30, 15], gold: [5, 15, 30, 50] };
const pick = (weights, rand) => { let r = rand() * weights.reduce((a, b) => a + b); return weights.findIndex(w => (r -= w) < 0); };
export const plan = (best, rand = Math.random) => ['ju', 'kuji', 'kane', 'hinode'][pick(SCENE[best], rand)];

// each scene: title, what to do at each of three stages, and the hand movement that does it
const SCENES = {
  ju: { title: 'お重の玉手箱', calls: ['ふたを持ち上げる', '一の重を持ち上げる', '二の重を持ち上げる'], moves: ['pull', 'pull', 'pull'] },
  kuji: { title: '初詣のおみくじ', calls: ['箱を振る', 'もっと振る', '棒を引き抜く'], moves: ['shake', 'shake', 'pull'] },
  kane: { title: '除夜の鐘', calls: ['綱を引いて、はなす', 'もう一度、撞く', '渾身の一撞き'], moves: ['swing', 'swing', 'swing'] },
  hinode: { title: '初日の出', calls: ['日を呼ぶ', 'もう少し', '昇れ'], moves: ['pull', 'pull', 'pull'] },
};
const HINT = { pull: '指で上へ ↑', shake: '指を左右に ←→', swing: '下へ引いて、はなす ↓' };

const css = `
#reveal { position: absolute; inset: 0; z-index: 17; overflow: hidden; background: #0a0402; pointer-events: auto; text-align: center; touch-action: none; user-select: none; -webkit-user-select: none; }
#reveal [hidden] { display: none !important; }
#reveal .view, #reveal .play { position: absolute; inset: 0; }
#reveal .play { display: flex; flex-direction: column; align-items: center; justify-content: center; text-shadow: 0 2px 6px #000; }
#reveal h2 { position: absolute; top: 4%; left: 0; right: 0; margin: 0; font-size: 18px; letter-spacing: .3em; }
#reveal .words { position: absolute; bottom: 8%; left: 0; right: 0; } #reveal h3 { margin: 0 0 4px; font-size: 24px; letter-spacing: .1em; } #reveal .hint { font-size: 13px; opacity: .85; }
#reveal .bar { width: 50%; height: 4px; margin: 8px auto 0; background: rgba(255,255,255,.2); border-radius: 2px; } #reveal .bar i { display: block; height: 100%; width: 0; background: #f4e8cf; border-radius: 2px; }
#reveal .skip { position: absolute; right: 10px; bottom: 10px; padding: 8px 14px; font-size: 13px; color: #f4e8cf; background: rgba(0,0,0,.6); border: 1px solid #8a6a44; border-radius: 6px; z-index: 3; }
#reveal .card { position: relative; width: 74%; max-width: 300px; border: 3px solid #f4e8cf; border-radius: 12px; background: #241008; padding: 12px 0 16px; font-size: 28px; font-weight: 800; animation: r-card .4s cubic-bezier(.2,1.4,.4,1) both; }
#reveal .card img { width: 78%; display: block; margin: 0 auto; } #reveal .card b { display: block; min-height: 1.4em; color: #ffd166; font-size: 24px; }
#reveal .fresh { border-color: #ff5a3c; background: #6a170c; } #reveal .gold { border-color: #ffd166; background: #7a5608; }
#reveal ul { position: relative; list-style: none; padding: 0; margin: 0; width: 94%; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
#reveal li { width: 17%; border: 2px solid #f4e8cf; border-radius: 8px; background: #241008; font-size: 9px; line-height: 1.4; padding-bottom: 3px; } #reveal li img { width: 100%; display: block; }
#reveal .foot { position: relative; font-size: 13px; margin-top: 16px; opacity: .8; }
@keyframes r-card { from { scale: .5; opacity: 0; } to { scale: 1; opacity: 1; } }
`;
const buzz = p => { try { navigator.vibrate?.(p); } catch { /* not every device */ } };
const rankOf = x => (x.gold ? 'gold' : x.fresh ? 'fresh' : 'plain');

export function reveal(got, picture, name) {
  const best = got.some(x => x.gold) ? 'gold' : got.some(x => x.fresh) ? 'fresh' : 'plain';
  const scene = plan(best), S = SCENES[scene];
  const star = got.find(x => x.gold) || got.find(x => x.fresh) || got[0];
  const box = document.createElement('div');
  box.id = 'reveal'; box.dataset.scene = scene;
  box.innerHTML = `<style>${css}</style><div class="view"></div><div class="play"></div><button type="button" class="skip">スキップ</button>`;
  document.getElementById('stage').append(box);
  const view = box.querySelector('.view'), play = box.querySelector('.play'), skip = box.querySelector('.skip');

  return new Promise(resolve => {
    let show = null, timer = 0, at = -1, grid = false, shownAt = 0;
    try { show = createShow(view, scene, star); } catch { /* no second 3D view on this device: go straight to the cards */ }
    const drop = () => { show?.dispose(); show = null; };

    // ---- the three stages, by hand ----
    play.innerHTML = `<h2>${S.title}</h2><div class="words"><h3></h3><div class="hint"></div><div class="bar"><i></i></div></div>`;
    const call = play.querySelector('h3'), fill = play.querySelector('.bar i'), hint = play.querySelector('.hint');
    let step = 0, done = 0, busy = false, last = null, way = 0, ticked = 0;
    const ask = () => { done = 0; busy = false; fill.style.width = '0'; call.textContent = S.calls[step]; hint.textContent = HINT[S.moves[step]]; };
    const push = amount => {
      if (busy || at >= 0) return;
      done = Math.max(0, Math.min(1, done + amount)); fill.style.width = `${done * 100}%`;
      show?.set(step, done);
      if (done * 7 > ticked + 1) { ticked = Math.floor(done * 7); A.tick(ticked); buzz(10); }
      if (done >= 1 && S.moves[step] !== 'swing') next();
    };
    const next = () => {
      busy = true; ticked = 0; hint.textContent = ''; call.textContent = '';
      if (scene === 'kane') { show?.strike(); timer = setTimeout(() => { A.bell(); buzz([90, 30, 40]); }, 100); } else { A.taiko(0.5 + step * 0.15); buzz(30); }
      step++;
      if (step < 3) return void (timer = setTimeout(ask, scene === 'kane' ? 1100 : 600));
      timer = setTimeout(() => {
        show?.finish(); A.win(); play.querySelector('.words').hidden = true; play.querySelector('h2').hidden = true;
        timer = setTimeout(burst, scene === 'kuji' ? 2600 : 2100);
      }, scene === 'kane' ? 1300 : 700);
    };
    ask();
    box.onpointerdown = e => { last = [e.clientX, e.clientY]; way = 0; if (at < 0) push(0.06); };
    box.onpointermove = e => {
      if (!last || at >= 0 || busy) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1], move = S.moves[step];
      last = [e.clientX, e.clientY];
      if (move === 'pull') push(-dy / 220);
      if (move === 'swing') push(dy / 170);
      if (move === 'shake') { const turned = way && Math.sign(dx) !== way; if (dx) way = Math.sign(dx); push(Math.abs(dx) / 800 + (turned ? 0.05 : 0)); }
    };
    // the striker flies when you let go; a plain tap works too
    box.onpointerup = () => { last = null; if (at < 0 && !busy && S.moves[step] === 'swing') { if (done > 0.25) next(); else push(0.3); } };
    box.onpointercancel = () => { last = null; };

    // ---- then the dishes, one at a time ----
    const burst = () => { drop(); shownAt = performance.now(); A.taiko(1); buzz(best === 'plain' ? 60 : [80, 40, 160]); one(0); };
    const one = i => {
      at = i;
      const x = got[i], kind = rankOf(x);
      play.innerHTML = `${got.length > 1 ? `<h2>${i + 1} ／ ${got.length}</h2>` : ''}<div class="card ${kind}"><b>${x.gold ? '金！！' : x.fresh ? 'NEW!' : 'かぶり'}</b><img src="${picture(x)}" alt="">${name(x)}</div>
        <div class="foot">${i + 1 < got.length ? 'タップで次へ' : got.length > 1 ? 'タップでまとめを見る' : 'タップでもどる'}</div>`;
      if (kind === 'gold') { A.special(); A.win(); buzz([80, 40, 80, 40, 160]); } else if (kind === 'fresh') A.win(); else A.hop();
    };
    const all = () => {
      grid = true;
      play.innerHTML = `<ul>${got.map(x => `<li class="${rankOf(x)}"><img src="${picture(x)}" alt="">${name(x)}</li>`).join('')}</ul><div class="foot">タップでもどる</div>`;
    };
    const close = () => { clearTimeout(timer); drop(); box.remove(); resolve(); };
    play.onclick = () => {
      if (at < 0 || performance.now() - shownAt < 700) return;  // the finger that finished the pull must not skip a card
      shownAt = performance.now();
      if (grid) close(); else if (at + 1 < got.length) one(at + 1); else if (got.length > 1) all(); else close();
    };
    // skip: from the show to the first card, from the cards to the list
    skip.onpointerdown = e => e.stopPropagation();
    skip.onpointerup = e => e.stopPropagation();
    skip.onclick = () => {
      clearTimeout(timer); shownAt = performance.now();
      if (at < 0) burst(); else if (got.length > 1 && !grid) all(); else close();
    };
  });
}

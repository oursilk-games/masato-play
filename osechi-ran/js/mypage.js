// マイページ: nickname, record, picture book and friends in one screen.
// Friends are added by friend number (one way, no approval). Needs the "codes" and "profiles" rules.
import { openAccount, accountId } from './account.js';
import { identity, publish } from './ranking.js';
import { points, rankName } from './rank.js';
import { owned } from './gacha.js';
import { ORDER } from './sim.js';

const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const json = (k, d) => { try { return JSON.parse(get(k)) ?? d; } catch { return d; } };
const clean = s => String(s || '').replace(/[<>&"'`\n]/g, '').trim().slice(0, 8);
const live = () => location.hostname === 'osechi-battle-royale.pages.dev';  // trial copies never write

// ---- the record: [matches, wins] for each kind of match ----
export const record = () => ({ cpu: [0, 0], online: [0, 0], ...json('osechi-record', {}) });
export function countMatch(mode, won) {
  const r = record(); r[mode][0]++; if (won) r[mode][1]++;
  put('osechi-record', JSON.stringify(r));
  share();
}

// ---- friends ----
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// the friend number comes from the account, so it stays the same on every device
function numberOf(uid) {
  let a = 2166136261, b = 5381;
  for (const c of uid) { a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; b = (Math.imul(b, 33) + c.charCodeAt(0)) >>> 0; }
  let n = BigInt(a) * 4294967296n + BigInt(b), out = '';
  for (let i = 0; i < 8; i++) { out += LETTERS[Number(n % 32n)]; n /= 32n; }
  return out;
}
const profile = () => {
  const r = record();
  return { name: clean(get('osechi-name')), cpu: points('cpu'), online: points('online'), games: r.cpu[0] + r.online[0], wins: r.cpu[1] + r.online[1], dex: owned().length };
};
// keep what friends see up to date (only for people who asked for a friend number)
async function share() {
  if (get('osechi-share') !== '1' || !get('osechi-name') || !live()) return false;
  const { D, db, uid } = await identity();
  await D.set(D.ref(db, 'codes/' + numberOf(uid)), uid);
  await D.set(D.ref(db, 'profiles/' + uid), { ...profile(), at: D.serverTimestamp() });
  return true;
}
async function lookUp(code) {
  const { D, db } = await identity();
  const uid = (await D.get(D.ref(db, 'codes/' + code))).val();
  return uid ? (await D.get(D.ref(db, 'profiles/' + uid))).val() : null;
}

// ---- the screen ----
const box = document.createElement('div');
box.id = 'mypage'; box.hidden = true;
box.innerHTML = `<style>
  #mypage { position: absolute; inset: 0; z-index: 14; background: #170b06; pointer-events: auto; overflow-y: auto; text-align: center; text-shadow: none; color: #fbf1da; }
  #mypage[hidden], #mypage [hidden] { display: none; }
  #mypage header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; background: #2b130a; border-bottom: 2px solid #c9973f; }
  #mypage h2 { margin: 0; font-size: 22px; color: #ffd166; letter-spacing: .12em; }
  #mypage header button { margin: 0; font-size: 15px; padding: 8px 18px; background: #8d1a10; border-color: #e0785f; }
  #mypage .in { max-width: 460px; margin: 0 auto; padding: 14px 12px 40px; }
  #mypage section { break-inside: avoid; margin-bottom: 14px; padding: 14px; background: #2a170e; border: 1px solid #7a5530; border-radius: 12px; display: flex; flex-direction: column; gap: 10px; }
  #mypage h3 { margin: 0; font-size: 18px; color: #ffd166; text-align: left; border-left: 4px solid #c9543a; padding-left: 8px; }
  #mypage button.plain { margin: 0; background: #4a2a18; border-color: #c9973f; font-size: 15px; padding: 10px 14px; }
  #mypage .row { display: flex; gap: 8px; } #mypage input { flex: 1; min-width: 0; font: inherit; font-size: 17px; padding: 10px; border-radius: 8px; border: 2px solid #c9973f; background: #fffaf0; color: #1c0a02; -webkit-user-select: text; user-select: text; }
  #mypage table { width: 100%; border-collapse: collapse; font-size: 17px; }
  #mypage th { font-size: 14px; padding: 4px; color: #ffd166; } #mypage td { padding: 9px 4px; border-top: 1px solid #5a3c24; font-weight: 800; }
  #mypage td:first-child { text-align: left; font-size: 14px; font-weight: 600; color: #d9c6a0; }
  #mypage p { margin: 0; font-size: 13px; line-height: 1.7; color: #d9c6a0; } #mypage p:empty { display: none; }
  #mypage .menu { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  #mypage .menu button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 110px; padding: 12px 8px; background: linear-gradient(#4a2a18, #2a170e); border: 2px solid #c9973f; border-radius: 14px; }
  #mypage .menu b { font-size: 20px; color: #ffd166; letter-spacing: .08em; } #mypage .menu small { font-size: 12px; color: #d9c6a0; line-height: 1.5; }
  #mypage .code { font-size: 28px; font-weight: 800; letter-spacing: .18em; padding: 8px; background: #100603; border-radius: 8px; -webkit-user-select: text; user-select: text; }
  #mypage .friend { background: #3a2012; border-radius: 8px; padding: 10px 12px; text-align: left; font-size: 14px; line-height: 1.7; display: flex; gap: 8px; align-items: center; }
  #mypage .friend span { flex: 1; } #mypage .friend b { font-size: 18px; color: #ffd166; } #mypage .friend button { font-size: 12px; padding: 5px 10px; }
  @media (min-aspect-ratio: 11/10) { #mypage .in { max-width: 680px; padding-top: 22px; } #mypage .menu { grid-template-columns: repeat(4, 1fr); } }
</style>
<header><h2 id="m-title">マイページ</h2><button type="button" class="plain" id="m-close">もどる</button></header>
<div class="in">
  <div data-page="menu">
    <section>
      <h3>ニックネーム</h3>
      <form id="m-name" class="row"><input maxlength="8" placeholder="8文字まで"><button type="submit" class="plain">変更</button></form>
      <p id="m-named"></p>
    </section>
    <div class="menu">
      <button type="button" id="m-go-record"><b>戦績</b><small id="m-sum-record"></small></button>
      <button type="button" id="m-open-dex"><b>図鑑</b><small id="m-sum-dex"></small></button>
      <button type="button" id="m-go-friends"><b>フレンド</b><small id="m-sum-friends"></small></button>
      <button type="button" id="m-account"><b id="m-account-title"></b><small id="m-sum-account"></small></button>
    </div>
  </div>
  <section data-page="record" hidden>
    <table id="m-record"></table>
    <p>戦績は、この機能が入ってからの分を数えます。</p>
  </section>
  <section data-page="friends" hidden>
    <p>番号を教え合うと、相手のレートと戦績が見られます。本名は入れないでください。</p>
    <button type="button" class="plain" id="m-code">自分のフレンド番号を出す</button>
    <div class="code" id="m-mine" hidden></div>
    <form id="m-add" class="row"><input maxlength="8" placeholder="相手の番号" autocapitalize="characters" autocomplete="off"><button type="submit" class="plain">登録</button></form>
    <p id="m-note"></p>
    <div id="m-friends"></div>
  </section>
</div>`;
document.getElementById('stage').append(box);
const $ = id => box.querySelector('#' + id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

function draw() {
  const r = record(), rate = ([g, w]) => (g ? Math.round(w / g * 100) + '%' : '—');
  const rows = [['', 'CPU戦', 'ネット対戦'], ['試合', r.cpu[0], r.online[0]], ['勝ち', r.cpu[1], r.online[1]], ['勝率', rate(r.cpu), rate(r.online)],
    ['レート', points('cpu'), points('online')], ['ランク', rankName(points('cpu')), rankName(points('online'))]];
  $('m-record').replaceChildren(...rows.map((row, i) => { const tr = el('tr'); for (const v of row) tr.append(el(i ? 'td' : 'th', v)); return tr; }));
  const id = accountId();
  $('m-sum-record').textContent = `${r.cpu[0] + r.online[0]}戦 ${r.cpu[1] + r.online[1]}勝`;
  $('m-sum-dex').textContent = `${owned().length}／${ORDER.length} 集めた`;
  $('m-sum-friends').textContent = `${json('osechi-friends', []).length}人`;
  $('m-account-title').textContent = id ? 'アカウント' : 'アカウント作成';
  $('m-sum-account').textContent = id ? `引き継ぎ中：${id}` : '作ると引き継げます';
}

const TITLES = { menu: 'マイページ', record: '戦績', friends: 'フレンド' };
let page = 'menu';
function go(to) {
  page = to;
  for (const e of box.querySelectorAll('[data-page]')) e.hidden = e.dataset.page !== to;
  $('m-title').textContent = TITLES[to];
  draw(); if (to === 'friends') drawFriends();
  box.scrollTop = 0;
}

async function drawFriends() {
  const list = json('osechi-friends', []), area = $('m-friends');
  area.replaceChildren(...list.map(code => {
    const card = el('div', null, 'friend'), body = el('span', `${code}　読み込み中…`), drop = el('button', '削除', 'plain');
    drop.type = 'button';
    drop.onclick = () => { put('osechi-friends', JSON.stringify(json('osechi-friends', []).filter(c => c !== code))); drawFriends(); };
    card.append(body, drop);
    lookUp(code).then(p => {
      if (!p) { body.textContent = `${code}　見つかりません`; return; }
      body.replaceChildren(el('b', String(p.name)), el('br'), `CPU戦 ${Number(p.cpu)}　ネット ${Number(p.online)}`, el('br'), `${Number(p.games)}戦${Number(p.wins)}勝　図鑑 ${Number(p.dex)}`);
    }).catch(() => { body.textContent = `${code}　通信できません`; });
    return card;
  }));
}

export function showMyPage() {
  $('m-name').querySelector('input').value = get('osechi-name') || '';
  $('m-named').textContent = $('m-note').textContent = '';
  $('m-mine').hidden = true; $('m-code').hidden = false;
  box.hidden = false; go('menu');
}
$('m-name').onsubmit = async e => {
  e.preventDefault();
  const input = $('m-name').querySelector('input'), name = clean(input.value);
  if (!name) { $('m-named').textContent = '名前を入れてください。'; return; }
  put('osechi-name', name); input.value = name;
  const net = document.getElementById('o-nick'); if (net) { net.value = name; net.dispatchEvent(new Event('input')); }
  $('m-named').textContent = `「${name}」にしました。`;
  publish('cpu'); publish('online'); share().catch(() => {});
};
$('m-code').onclick = async () => {
  if (!get('osechi-name')) { $('m-note').textContent = '先にニックネームを決めてください。'; return; }
  $('m-note').textContent = '通信中…';
  try {
    put('osechi-share', '1');
    const written = await share();
    const { uid } = await identity();
    $('m-mine').textContent = numberOf(uid); $('m-mine').hidden = false; $('m-code').hidden = true;
    $('m-note').textContent = written ? 'この番号を友達に教えてください。IDを作ると番号が変わります。' : '確認用のページでは、番号は相手に届きません。';
  } catch { $('m-note').textContent = 'フレンド機能は準備中です。'; }
};
$('m-add').onsubmit = async e => {
  e.preventDefault();
  const input = $('m-add').querySelector('input'), code = input.value.trim().toUpperCase(), list = json('osechi-friends', []);
  const note = t => { $('m-note').textContent = t; };
  if (!new RegExp(`^[${LETTERS}]{8}$`).test(code)) return note('番号は8文字です。');
  if (list.includes(code)) return note('もう登録しています。');
  if (list.length >= 30) return note('登録できるのは30人までです。');
  note('通信中…');
  try {
    if (code === numberOf((await identity()).uid)) return note('それは自分の番号です。');
    const p = await lookUp(code);
    if (!p) return note('その番号の人は見つかりません。');
    put('osechi-friends', JSON.stringify([...list, code])); input.value = '';
    note(`${p.name} さんを登録しました。`); drawFriends();
  } catch { note('フレンド機能は準備中です。'); }
};
// the picture book opens on top of My Page, so closing it comes back here
$('m-open-dex').onclick = () => { document.getElementById('dex-open').click(); };
document.getElementById('z-use').addEventListener('click', () => { box.hidden = true; });
document.getElementById('z-close').addEventListener('click', () => draw());
$('m-go-record').onclick = () => go('record');
$('m-go-friends').onclick = () => go('friends');
$('m-account').onclick = () => openAccount();
$('m-close').onclick = () => { if (page === 'menu') box.hidden = true; else go('menu'); };

const open = el('button', 'マイページ', 'plain');
open.type = 'button'; open.id = 'mypage-open'; open.onclick = showMyPage;
document.getElementById('dex-open').after(open);

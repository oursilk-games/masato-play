// マイページ: nickname, record, picture book and friends in one screen.
// Friends are added by friend number (one way, no approval). Needs the "codes" and "profiles" rules.
import { openAccount, accountId } from './account.js';
import { identity, publish } from './ranking.js';
import { points, rankName } from './rank.js';
import { owned } from './gacha.js';
import { KINDS, ORDER } from './sim.js';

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
  #mypage { position: absolute; inset: 0; z-index: 14; display: flex; justify-content: center; background: rgba(8,3,1,.96); pointer-events: auto; overflow-y: auto; text-align: center; }
  #mypage[hidden], #mypage [hidden] { display: none; }
  #mypage .in { width: 88%; max-width: 340px; padding: 16px 0 30px; display: flex; flex-direction: column; gap: 8px; height: max-content; }
  #mypage h2 { margin: 0; } #mypage h3 { margin: 12px 0 0; font-size: 16px; color: #ffd166; border-bottom: 1px solid rgba(244,232,207,.3); padding-bottom: 4px; }
  #mypage .row { display: flex; gap: 6px; } #mypage input { flex: 1; min-width: 0; font-size: 16px; padding: 9px; border-radius: 6px; border: 1px solid #8a6a44; background: #fff8ea; color: #1c0a02; }
  #mypage table { width: 100%; border-collapse: collapse; font-size: 14px; } #mypage td, #mypage th { padding: 5px 2px; border-bottom: 1px solid rgba(244,232,207,.2); }
  #mypage p { margin: 0; font-size: 12px; line-height: 1.6; min-height: 1.4em; }
  #mypage .code { font-size: 24px; font-weight: 900; letter-spacing: .15em; }
  #mypage .friend { border: 1px solid rgba(226,184,102,.5); border-radius: 8px; padding: 8px 10px; text-align: left; font-size: 13px; line-height: 1.7; display: flex; gap: 8px; align-items: center; }
  #mypage .friend span { flex: 1; } #mypage .friend b { font-size: 17px; } #mypage .friend button { font-size: 12px; padding: 4px 8px; }
  #mypage .small { font-size: 13px; padding: 8px 12px; }
</style>
<div class="in">
  <h2>マイページ</h2>
  <h3>ニックネーム</h3>
  <form id="m-name" class="row"><input maxlength="8" placeholder="8文字まで"><button type="submit" class="plain small">変更する</button></form>
  <p id="m-named"></p>
  <h3>戦績</h3>
  <table id="m-record"></table>
  <p>戦績は、この機能が入ってからの分を数えます。</p>
  <h3>図鑑</h3>
  <div id="m-dex"></div>
  <button type="button" class="plain" id="m-open-dex">図鑑を開く</button>
  <h3>フレンド</h3>
  <p>番号を教え合うと、相手のレートと戦績が見られます。本名は入れないでください。</p>
  <button type="button" class="plain" id="m-code">自分のフレンド番号を出す</button>
  <div class="code" id="m-mine" hidden></div>
  <form id="m-add" class="row"><input maxlength="8" placeholder="相手の番号（8文字）" autocapitalize="characters" autocomplete="off"><button type="submit" class="plain small">登録する</button></form>
  <p id="m-note"></p>
  <div id="m-friends"></div>
  <h3>引き継ぎ</h3>
  <button type="button" class="plain" id="m-account"></button>
  <button type="button" class="red" id="m-close">もどる</button>
</div>`;
document.getElementById('stage').append(box);
const $ = id => box.querySelector('#' + id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

function draw() {
  const r = record(), rate = ([g, w]) => (g ? Math.round(w / g * 100) + '%' : '—');
  const rows = [['', 'CPU戦', 'ネット対戦'], ['試合', r.cpu[0], r.online[0]], ['勝ち', r.cpu[1], r.online[1]], ['勝率', rate(r.cpu), rate(r.online)],
    ['レート', points('cpu'), points('online')], ['ランク', rankName(points('cpu')), rankName(points('online'))]];
  $('m-record').replaceChildren(...rows.map((row, i) => { const tr = el('tr'); for (const v of row) tr.append(el(i ? 'td' : 'th', v)); return tr; }));
  const have = owned();
  $('m-dex').textContent = `集めた具 ${have.length}／${ORDER.length}：${have.map(k => KINDS[k]?.name).filter(Boolean).join('、')}`;
  const id = accountId();
  $('m-account').textContent = id ? `引き継ぎ中：${id}` : 'IDとパスワードを作る・ログイン';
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
  draw(); drawFriends(); box.hidden = false;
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
$('m-open-dex').onclick = () => { box.hidden = true; document.getElementById('dex-open').click(); };
$('m-account').onclick = () => openAccount();
$('m-close').onclick = () => { box.hidden = true; };

const open = el('button', 'マイページ', 'plain');
open.type = 'button'; open.id = 'mypage-open'; open.onclick = showMyPage;
document.getElementById('dex-open').after(open);

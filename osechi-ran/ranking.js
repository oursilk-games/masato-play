// Leaderboards, one for CPU matches and one for online matches. Joining is by choice, under a nickname.
// Needs the "ranking" rules in database.rules.json. Scores are reported by each device, so they are on trust.
import { SDK, config, connect } from './account.js';
import { points } from './rank.js';

const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const joined = () => get('osechi-join') === '1' && !!get('osechi-name');

let own = null;
export async function identity() {
  const main = await connect();
  if (get('osechi-account') && main.au.currentUser) return { ...main, uid: main.au.currentUser.uid };
  own ||= (async () => {
    const app = await import(`${SDK}firebase-app.js`);
    const a = app.initializeApp(config, 'ranking');
    const au = main.auth.getAuth(a);
    await au.authStateReady();
    const user = au.currentUser || (await main.auth.signInAnonymously(au)).user;
    return { ...main, au, db: main.D.getDatabase(a), uid: user.uid };
  })().catch(e => { own = null; throw e; });
  return own;
}

// send the current rating; mode is 'cpu' or 'online'. Trial copies of the site never write.
export async function publish(mode) {
  if (!joined() || location.hostname !== 'osechi-battle-royale.pages.dev') return;
  try {
    const { D, db, uid } = await identity();
    await D.set(D.ref(db, `ranking/${mode}/${uid}`), { name: get('osechi-name').slice(0, 8), pt: points(mode), at: D.serverTimestamp() });
  } catch { /* the board is not ready: the game goes on */ }
}

async function top(mode) {
  const { D, db, uid } = await identity();
  const snap = await D.get(D.query(D.ref(db, 'ranking/' + mode), D.orderByChild('pt'), D.limitToLast(30)));
  return Object.entries(snap.val() || {}).map(([id, v]) => ({ ...v, me: id === uid })).sort((a, b) => b.pt - a.pt);
}

const box = document.createElement('div');
box.id = 'board'; box.hidden = true;
box.innerHTML = `<style>
  #board { position: absolute; inset: 0; z-index: 16; display: flex; justify-content: center; background: rgba(8,3,1,.96); pointer-events: auto; overflow-y: auto; text-align: center; }
  #board[hidden], #board [hidden] { display: none; }
  #board .in { width: 88%; max-width: 340px; padding: 18px 0; } #board h2 { margin: 0 0 8px; }
  #board .tabs { display: flex; gap: 6px; } #board .tabs button { flex: 1; padding: 8px 0; font-size: 15px; font-weight: 800; border-radius: 6px; border: 2px solid; background: transparent; color: #f4e8cf; }
  #board .tabs [data-mode=cpu] { border-color: #ff9a3c; } #board .tabs [data-mode=cpu].on { background: #ff9a3c; color: #1c0a02; }
  #board .tabs [data-mode=online] { border-color: #5ab8ff; } #board .tabs [data-mode=online].on { background: #5ab8ff; color: #06131f; }
  #board ol { list-style: none; padding: 0; margin: 10px 0; }
  #board li { display: flex; gap: 10px; align-items: baseline; padding: 5px 8px; border-bottom: 1px solid rgba(244,232,207,.2); font-size: 17px; }
  #board li i { font-style: normal; width: 2em; } #board li strong { margin-left: auto; color: #ffd166; } #board li.me { background: rgba(226,184,102,.3); }
  #board input { font-size: 16px; padding: 8px; width: 60%; border-radius: 6px; border: 1px solid #8a6a44; }
  #board p { font-size: 12px; line-height: 1.6; }
</style>
<div class="in">
  <h2>みんなのランキング</h2>
  <div class="tabs"><button data-mode="cpu">CPU戦</button><button data-mode="online">ネット対戦</button></div>
  <p id="b-note"></p><ol></ol>
  <form id="b-join"><input maxlength="8" placeholder="ニックネーム"> <button type="submit" class="plain">参加する</button></form>
  <p>ニックネームとレートが、みんなに見えます。本名は入れないでください。</p>
  <button type="button" class="plain" id="b-close">もどる</button>
</div>`;
document.getElementById('stage').append(box);
const list = box.querySelector('ol'), note = box.querySelector('#b-note'), form = box.querySelector('form');
let tab = 'cpu';
async function show(mode) {
  tab = mode;
  for (const b of box.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.mode === mode);
  form.hidden = joined();
  list.replaceChildren(); note.textContent = '読み込み中…';
  try {
    await publish(mode);
    const rows = await top(mode);
    if (tab !== mode) return;
    note.textContent = rows.length ? `${mode === 'cpu' ? 'CPU戦' : 'ネット対戦'}のレート　上位30人` : 'まだ誰もいません。';
    list.replaceChildren(...rows.map((r, i) => {
      const li = document.createElement('li'); li.className = r.me ? 'me' : '';
      for (const [tag, text] of [['i', `${i + 1}位`], ['span', String(r.name)], ['strong', String(r.pt)]]) { const el = document.createElement(tag); el.textContent = text; li.append(el); }
      return li;
    }));
  } catch { if (tab === mode) note.textContent = 'ランキングは準備中です。'; }
}
for (const b of box.querySelectorAll('.tabs button')) b.onclick = () => show(b.dataset.mode);
form.onsubmit = async e => {
  e.preventDefault();
  const name = form.querySelector('input').value.trim().slice(0, 8);
  if (!name) return;
  put('osechi-name', name); put('osechi-join', '1');
  await publish(tab === 'cpu' ? 'online' : 'cpu');
  show(tab);
};
box.querySelector('#b-close').onclick = () => { box.hidden = true; };
export function showBoard() { form.querySelector('input').value = get('osechi-name') || ''; box.hidden = false; show(tab); }

// Accounts (ID and password): carry your dishes, rank and settings to another device.
// The ID becomes a made-up address for Firebase Authentication, so no real e-mail is ever asked.
// Needs: Authentication > Email/Password switched on, and the "users" rules in database.rules.json.
export const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
export const config = {
  apiKey: 'AIzaSyCHY1ZaFHlOGGWS6e5ycOLxHKwclK9vaiI',
  authDomain: 'osechi-battleroyale.firebaseapp.com',
  databaseURL: 'https://osechi-battleroyale-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'osechi-battleroyale',
  appId: '1:507174597609:web:e9ad59dd903f953cb3d178',
};
// what travels with the account (the rest stays on the device)
const KEYS = ['owned', 'gold', 'mon', 'ticket', 'otoshidama', 'rate', 'rate-online', 'join', 'best', 'streak', 'invites', 'invited', 'keep', 'adgift', 'name', 'view', 'sound', 'keys-closed', 'run', 'record', 'friends', 'share'].map(k => 'osechi-' + k);
const LINK = 'osechi-account';  // { id, uid, at, snap }: who is logged in here and what was last in step

const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } };
const link = () => { try { return JSON.parse(get(LINK)); } catch { return null; } };
const local = () => JSON.stringify(Object.fromEntries(KEYS.map(k => [k, get(k)]).filter(([, v]) => v != null)));
const apply = save => { const d = JSON.parse(save); for (const k of KEYS) if (d[k] != null) put(k, String(d[k])); };

// both sides have progress: keep every dish, the larger purse, and the account's value for the rest
export function merge(mine, theirs, last) {
  const a = JSON.parse(mine), b = JSON.parse(theirs), out = { ...a, ...b };
  // rank and streaks: what was played here since the last save wins, so an older save can't pull them down.
  // At a fresh log-in there is no last save: the higher rating is kept.
  const base = last ? JSON.parse(last) : null;
  for (const k of ['osechi-rate', 'osechi-rate-online', 'osechi-streak', 'osechi-run', 'osechi-best']) if (base && a[k] != null && a[k] !== base[k]) out[k] = a[k];
  if (!base) for (const k of ['osechi-rate', 'osechi-rate-online', 'osechi-best']) if (a[k] != null && b[k] != null) out[k] = String(Math.max(Number(a[k]) || 0, Number(b[k]) || 0));
  const list = v => { try { return JSON.parse(v) || []; } catch { return []; } };
  for (const k of ['osechi-owned', 'osechi-gold']) if (a[k] || b[k]) out[k] = JSON.stringify([...new Set([...list(a[k]), ...list(b[k])])]);
  for (const k of ['osechi-mon', 'osechi-ticket', 'osechi-invites']) if (a[k] != null && b[k] != null) out[k] = String(Math.max(Number(a[k]) || 0, Number(b[k]) || 0));
  if (a['osechi-friends'] && b['osechi-friends']) out['osechi-friends'] = JSON.stringify([...new Set([...list(a['osechi-friends']), ...list(b['osechi-friends'])])].slice(0, 30));
  if (a['osechi-record'] && b['osechi-record']) {
    const x = JSON.parse(a['osechi-record']), y = JSON.parse(b['osechi-record']), most = m => [0, 1].map(i => Math.max(x[m]?.[i] || 0, y[m]?.[i] || 0));
    out['osechi-record'] = JSON.stringify({ cpu: most('cpu'), online: most('online') });
  }
  return JSON.stringify(out);
}

let fb = null;
export function connect() {
  return fb ||= (async () => {
    const [app, auth, database] = await Promise.all(['app', 'auth', 'database'].map(n => import(`${SDK}firebase-${n}.js`)));
    // its own app, so the anonymous sign-in of online play does not replace this one
    const a = app.initializeApp(config, 'account');
    const au = auth.getAuth(a);
    await au.authStateReady();
    return { auth, au, D: database, db: database.getDatabase(a) };
  })().catch(e => { fb = null; throw e; });
}

// bring this device and the account into step; true if this device changed
let busy = null;
export function sync() {
  return busy ||= (async () => {
    const { au, D, db } = await connect();
    const me = link(), user = au.currentUser;
    if (!me || !user || user.uid !== me.uid) return false;
    const at = D.ref(db, 'users/' + user.uid);
    const cloud = (await D.get(at)).val();
    const mine = local();
    let next = mine;
    if (cloud && cloud.at !== me.at) next = mine === me.snap ? cloud.save : merge(mine, cloud.save, me.snap);
    const changed = next !== mine;
    if (changed) apply(next);
    const now = local();
    let stamp = cloud?.at;
    if (!cloud || cloud.save !== now) {
      await D.set(at, { save: now, at: D.serverTimestamp() });
      stamp = (await D.get(at)).val().at;
    }
    put(LINK, JSON.stringify({ ...me, at: stamp, snap: now }));
    return changed;
  })().finally(() => { busy = null; });
}

const WHY = {
  'auth/email-already-in-use': 'そのIDは、もう使われています。',
  'auth/invalid-credential': 'IDかパスワードが違います。',
  'auth/wrong-password': 'IDかパスワードが違います。',
  'auth/user-not-found': 'IDかパスワードが違います。',
  'auth/weak-password': 'パスワードは6文字以上にしてください。',
  'auth/too-many-requests': '何度も失敗したので、少し待ってください。',
  'auth/operation-not-allowed': 'アカウント機能は準備中です。',
  'PERMISSION_DENIED': 'アカウント機能は準備中です。',
};

async function enter(id, password, create) {
  id = id.trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,20}$/.test(id)) throw new Error('IDは半角の英数字で3〜20文字にしてください。');
  if (password.length < 6) throw new Error('パスワードは6文字以上にしてください。');
  const { auth, au } = await connect();
  const call = create ? auth.createUserWithEmailAndPassword : auth.signInWithEmailAndPassword;
  const { user } = await call(au, `${id}@id.osechi.invalid`, password);
  // snap '' means "both sides may have progress": merge them
  put(LINK, JSON.stringify({ id, uid: user.uid, at: 0, snap: '' }));
  await sync();
}
async function leave() {
  await sync().catch(() => {});
  const { auth, au } = await connect();
  await auth.signOut(au);
  put(LINK, null);
}

// ---- the button and the form ----
export const accountId = () => link()?.id || null;
export let openAccount = () => {};
function build() {
  if (!document.getElementById('stage')) return;
  const box = document.createElement('div');
  box.id = 'account'; box.hidden = true;
  box.innerHTML = `<style>
    #account { position: absolute; inset: 0; z-index: 15; display: flex; align-items: center; justify-content: center; background: #170b06; pointer-events: auto; }
    #account[hidden], #account [hidden] { display: none; }
    #account form { width: 84%; max-width: 320px; display: flex; flex-direction: column; gap: 8px; text-align: center; font-size: 13px; line-height: 1.6; }
    #account input { font-size: 16px; padding: 10px; border-radius: 6px; border: 1px solid #8a6a44; background: #fff8ea; color: #1c0a02; }
    #account b { font-size: 20px; } #account p { margin: 0; color: #ffd166; min-height: 1.6em; }
  </style>
  <form novalidate>
    <b>アカウント</b>
    <span id="a-who"></span>
    <input id="a-id" placeholder="ID（半角英数字 3〜20文字）" autocomplete="username" autocapitalize="off" maxlength="20">
    <input id="a-pass" type="password" placeholder="パスワード（6文字以上）" autocomplete="current-password" maxlength="64">
    <p></p>
    <button type="submit" class="red" id="a-in">ログイン</button>
    <button type="button" class="plain" id="a-new">新しく作る</button>
    <button type="button" class="plain" id="a-out">ログアウト</button>
    <button type="button" class="plain" id="a-close">もどる</button>
  </form>`;
  document.getElementById('stage').append(box);
  const $ = id => box.querySelector('#' + id), note = box.querySelector('p');
  const show = () => {
    const me = link();
    $('a-who').textContent = me ? `${me.id} でログイン中です。具・レート・設定は自動で保存されます。` : '作ると、具・レート・設定を別の端末でも使えます。パスワードは再発行できないので、忘れないでください。';
    for (const k of ['a-id', 'a-pass', 'a-in', 'a-new']) $(k).hidden = !!me;
    $('a-out').hidden = !me;
  };
  const run = async (job, done) => {
    note.textContent = '通信中…';
    try { await job(); note.textContent = done; location.reload(); }
    catch (e) { note.textContent = WHY[e.code] || (/permission/i.test(e.message) ? WHY.PERMISSION_DENIED : /^[ID パ]/.test(e.message) ? e.message : '通信できませんでした。'); show(); }
  };
  openAccount = () => { note.textContent = ''; show(); box.hidden = false; if (!link()) connect().catch(() => {}); };
  box.querySelector('form').onsubmit = e => { e.preventDefault(); run(() => enter($('a-id').value, $('a-pass').value, false), 'ログインしました'); };
  $('a-new').onclick = () => run(() => enter($('a-id').value, $('a-pass').value, true), '作りました');
  $('a-out').onclick = () => run(leave, 'ログアウトしました');
  $('a-close').onclick = () => { box.hidden = true; };
  show();
}
build();

// logged in: fetch what another device saved, then keep saving as you play
if (link()) sync().then(changed => { if (changed) location.reload(); }).catch(() => {});
const save = () => { const me = link(); if (me && local() !== me.snap) sync().catch(() => {}); };
setInterval(save, 8000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

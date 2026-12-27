// Online play over Firebase. Loaded only when someone asks for it.
// One player (the host) runs the match; the others send taps and draw what the host reports.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
// a web config only names the project; access is decided by database.rules.json
const config = {
  apiKey: 'AIzaSyCHY1ZaFHlOGGWS6e5ycOLxHKwclK9vaiI',
  authDomain: 'osechi-battleroyale.firebaseapp.com',
  databaseURL: 'https://osechi-battleroyale-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'osechi-battleroyale',
  appId: '1:507174597609:web:e9ad59dd903f953cb3d178',
};
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LOBBY_FRESH = 45000;
let D, db, uid;

async function connect() {
  if (db) return;
  const [app, auth, database] = await Promise.all(['app', 'auth', 'database'].map(n => import(`${SDK}firebase-${n}.js`)));
  const fb = app.initializeApp(config), a = auth.getAuth(fb), d = database.getDatabase(fb);
  if (location.hostname === 'localhost' && location.search.includes('emu')) {
    auth.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
    database.connectDatabaseEmulator(d, '127.0.0.1', 9000);
  }
  uid = (await auth.signInAnonymously(a)).user.uid;
  D = database; db = d;
}

const at = path => D.ref(db, path);
const read = async path => (await D.get(at(path))).val();
const code4 = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

class Room {
  constructor(code, seat) { this.code = code; this.seat = seat; this.host = seat === 0; this.offs = []; this.path = 'rooms/' + code; }
  watch(sub, fn) { this.offs.push(D.onValue(at(`${this.path}/${sub}`), s => fn(s.val()), () => fn(null))); }
  set(sub, value) { return D.set(at(`${this.path}/${sub}`), value).catch(() => {}); }
  // closing the page must not leave a ghost behind
  guard() { D.onDisconnect(at(this.host ? this.path : `${this.path}/seats/${this.seat}`)).remove(); }
  async closeLobby() {
    if ((await read('lobby'))?.code === this.code) await D.remove(at('lobby')).catch(() => {});
  }
  async leave() {
    this.offs.splice(0).forEach(off => off());
    try {
      if (this.host) { await this.closeLobby(); await D.remove(at(this.path)); }
      else { await D.remove(at(`${this.path}/input/${this.seat}`)); await D.remove(at(`${this.path}/seats/${this.seat}`)); }
    } catch { /* already gone */ }
  }
}

export async function create(kind, mode, pt) {
  await connect();
  for (let i = 0; i < 5; i++) {
    const code = code4();
    if (await read(`rooms/${code}/host`)) continue;
    const room = new Room(code, 0);
    await D.set(at(room.path), { host: uid, mode, state: 'wait', seats: { 0: { uid, kind, pt } } });
    room.guard();
    return room;
  }
  throw new Error('full');
}

export async function join(code, kind, pt) {
  await connect();
  code = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) throw new Error('none');
  const [host, state] = await Promise.all([read(`rooms/${code}/host`), read(`rooms/${code}/state`)]);
  if (!host) throw new Error('none');
  if (state !== 'wait') throw new Error('busy');
  for (let seat = 1; seat < 4; seat++) {
    const got = await D.runTransaction(at(`rooms/${code}/seats/${seat}`), cur => (cur ? undefined : { uid, kind, pt }), { applyLocally: false });
    if (!got.committed) continue;
    const room = new Room(code, seat);
    await D.remove(at(`${room.path}/input/${seat}`)).catch(() => {});
    room.guard();
    return room;
  }
  throw new Error('full');
}

// strangers: join whoever is waiting, otherwise open a room and wait to be found
export async function random(kind, pt) {
  await connect();
  const fresh = l => l && l.code && Date.now() - l.at < LOBBY_FRESH;
  const open = await read('lobby');
  if (fresh(open)) try { return await join(open.code, kind, pt); } catch { /* it filled up or left */ }
  const room = await create(kind, 'random', pt);
  let other = null;
  const stale = open?.code;
  const claim = await D.runTransaction(at('lobby'), cur => {
    if (fresh(cur) && cur.code !== stale) { other = cur.code; return; }
    return { code: room.code, at: Date.now() };
  }, { applyLocally: false });
  if (!claim.committed && other) {
    try { const joined = await join(other, kind, pt); await room.leave(); return joined; } catch { /* stay in our own */ }
  }
  D.onDisconnect(at('lobby')).remove();
  return room;
}

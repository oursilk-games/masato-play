// Online play. Firebase only introduces players to each other; then they talk directly (WebRTC).
// One player (the host) runs the match; the others send their stick and draw what the host reports.
// A pair that cannot connect directly keeps going through Firebase, as a fallback.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
// a web config only names the project; access is decided by database.rules.json
const config = {
  apiKey: 'AIzaSyCHY1ZaFHlOGGWS6e5ycOLxHKwclK9vaiI',
  authDomain: 'osechi-battleroyale.firebaseapp.com',
  databaseURL: 'https://osechi-battleroyale-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'osechi-battleroyale',
  appId: '1:507174597609:web:e9ad59dd903f953cb3d178',
};
// A room's word is three osechi: each letter stands for one of the twelve (the leading O pads it
// to the four characters the database rules expect).
export const LETTERS = 'ABCDEFGHJKLM';
const LOBBY_FRESH = 45000;
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const DIRECT_WAIT = 9000;  // give up on a direct line after this long
const SILENCE = 25000;     // a phone that only went to another app for a moment is not gone
let D, db, uid;

async function connect() {
  if (db) { D.goOnline(db); return; }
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
const code4 = () => 'O' + Array.from({ length: 3 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
const profile = v => ({ kind: String(v.kind).slice(0, 11), pt: Number(v.pt) || 0, name: String(v.name || '').slice(0, 8), gold: !!v.gold });

// the whole offer or answer in one piece, so it takes a single write each way
async function gathered(pc, description) {
  await pc.setLocalDescription(description);
  if (pc.iceGatheringState !== 'complete') await new Promise(done => {
    const timer = setTimeout(done, 2500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(timer); done(); } });
  });
  return JSON.stringify(pc.localDescription);
}
// Call `gone` once, when the other end is lost. Both ends say they are there every few seconds,
// because a closed page does not always say goodbye.
function onLost(pc, channel, gone) {
  let over = false, timer = 0, heard = Date.now();
  const lost = () => { if (over) return; over = true; clearTimeout(timer); clearInterval(beat); pc.close(); gone(); };
  const beat = setInterval(() => {
    if (channel.readyState === 'closed' || pc.connectionState === 'closed') return lost();
    post(channel, 'ping');
    if (Date.now() - heard > SILENCE) lost();
  }, 2000);
  channel.addEventListener('message', () => { heard = Date.now(); });
  channel.addEventListener('close', lost);
  pc.addEventListener('connectionstatechange', () => {
    clearTimeout(timer);
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') lost();
    else if (pc.connectionState === 'disconnected') timer = setTimeout(lost, 10000);
  });
}
const post = (channel, k, v) => { if (channel.readyState === 'open') channel.send(JSON.stringify({ k, v })); };

class Room {
  constructor(code, seat) {
    this.code = code; this.seat = seat; this.host = seat === 0; this.path = 'rooms/' + code;
    this.offs = []; this.subs = new Map(); this.left = false;
    this.bye = () => this.leave();
    addEventListener('pagehide', this.bye);
  }
  listen(sub, fn) { this.offs.push(D.onValue(at(`${this.path}/${sub}`), s => fn(s.val()), () => fn(null))); }
  unlisten() { this.offs.splice(0).forEach(off => off()); }
  emit(sub, value) { this.subs.get(sub)?.(value); }
  async closeLobby() {
    if (this.online === false) return;
    this.closing = (async () => {
      if ((await read('lobby'))?.code === this.code) await D.remove(at('lobby')).catch(() => {});
    })().catch(() => {});
    return this.closing;
  }
}

class Host extends Room {
  constructor(code, mode, me) {
    super(code, 0);
    this.mode = mode; this.me = me; this.state = 'wait'; this.online = true;
    this.fbSeats = {}; this.fbInputs = {}; this.inputs = {};
    this.peers = {}; this.direct = {}; this.offers = {};
    this.queue = Promise.resolve();
  }
  record() { return { host: uid, mode: this.mode, state: this.state, seats: { 0: this.me }, taken: Object.fromEntries(Object.keys(this.direct).map(i => [i, true])) }; }
  // closing the page must not leave a ghost behind
  guard() { D.onDisconnect(at(this.path)).remove(); }
  open() {
    this.listen('seats', v => { this.fbSeats = v || {}; this.answer(); this.seated(); });
    this.listen('input', v => { this.fbInputs = v || {}; this.heard(); });
  }
  seats() { return { ...this.fbSeats, ...this.direct, 0: this.me }; }
  seated() {
    const seats = this.seats();
    this.emit('seats', seats); this.tell('seats', seats);
  }
  heard() {
    const relayed = Object.fromEntries(Object.entries(this.fbInputs).filter(([i]) => !this.direct[i]));
    this.emit('input', { ...relayed, ...this.inputs });
  }
  tell(k, v) { for (const p of Object.values(this.peers)) post(p.channel, k, v); }
  // someone still has to be served through Firebase
  relaying() { return Object.keys(this.fbSeats).some(i => i !== '0' && this.fbSeats[i] && !this.direct[i]); }
  answer() {
    for (const [i, seat] of Object.entries(this.fbSeats)) {
      if (i === '0' || !seat?.offer || this.offers[i] === seat.offer) continue;
      this.offers[i] = seat.offer;
      this.accept(i, seat).catch(e => console.warn(e));
    }
  }
  async accept(i, seat) {
    const pc = new RTCPeerConnection(ICE);
    pc.ondatachannel = ({ channel }) => {
      const peer = { pc, channel };
      const ready = () => {
        this.peers[i] = peer;
        this.direct[i] = { uid: seat.uid, ...profile(this.fbSeats[i] || seat) };
        post(channel, 'mode', this.mode); post(channel, 'state', this.state);
        this.seated();
        onLost(pc, channel, () => this.drop(i, peer));
      };
      channel.onmessage = e => {
        const { k, v } = JSON.parse(e.data);
        if (k === 'input' && typeof v === 'string' && v.length < 80) { this.inputs[i] = v; this.heard(); }
        if (k === 'me' && v && this.direct[i]) { Object.assign(this.direct[i], profile(v)); this.seated(); }
      };
      if (channel.readyState === 'open') ready(); else channel.onopen = ready;
    };
    await pc.setRemoteDescription(JSON.parse(seat.offer));
    const reply = await gathered(pc, await pc.createAnswer());
    if (!this.left && this.online) await D.set(at(`${this.path}/rtc/${i}`), { offer: seat.offer, reply });
  }
  drop(i, peer) {
    if (this.left || this.peers[i] !== peer) return;
    delete this.peers[i]; delete this.direct[i]; delete this.inputs[i]; delete this.fbSeats[i]; delete this.offers[i];
    if (this.online) for (const sub of ['seats', 'taken', 'input', 'rtc']) D.remove(at(`${this.path}/${sub}/${i}`)).catch(() => {});
    this.seated();
  }
  // change your dish or name without leaving the room
  update(fields) {
    Object.assign(this.me, fields);
    if (this.online) D.set(at(`${this.path}/seats/0`), this.me).catch(() => {});
    this.seated();
  }
  watch(sub, fn) {
    this.subs.set(sub, fn);
    if (sub === 'host') fn(uid);
    else if (sub === 'mode') fn(this.mode);
    else if (sub === 'state') fn(this.state);
    else if (sub === 'seats') fn(this.seats());
  }
  set(sub, value) {
    if (sub === 'snap') {
      for (const p of Object.values(this.peers)) if (p.channel.bufferedAmount < 65536) post(p.channel, 'snap', value);
      if (this.online && this.relaying()) D.set(at(`${this.path}/snap`), value).catch(() => {});
    } else if (sub === 'state') {
      this.state = value; this.emit('state', value); this.tell('state', value);
      this.queue = this.queue.then(() => this.move()).catch(e => console.warn(e));
    } else if (sub === 'input') {
      this.inputs = {}; this.fbInputs = {};
      if (this.online) D.remove(at(`${this.path}/input`)).catch(() => {});
    }
  }
  // While everyone in a match is on a direct line, let go of Firebase altogether: that is what
  // keeps the number of people connected to it small. Come back when the room waits again.
  async move() {
    if (this.left) return;
    if (this.state === 'play' && this.online) {
      if (this.relaying()) return D.set(at(`${this.path}/state`), 'play');
      await this.closing;
      this.online = false;
      this.unlisten();
      await D.onDisconnect(at('lobby')).cancel();
      await D.onDisconnect(at(this.path)).cancel();
      await D.remove(at(this.path));
      this.fbSeats = {}; this.offers = {};
      D.goOffline(db);
    } else if (this.state === 'wait') {
      if (this.online) return D.set(at(`${this.path}/state`), 'wait');
      D.goOnline(db); this.online = true;
      await D.set(at(this.path), this.record());
      this.guard(); this.open();
    }
  }
  async leave() {
    if (this.left) return;
    this.left = true;
    removeEventListener('pagehide', this.bye);
    this.tell('host', null);
    const peers = Object.values(this.peers);
    peers.forEach(p => p.channel.close());  // sends what is queued, then says goodbye
    setTimeout(() => peers.forEach(p => p.pc.close()), 200);
    this.unlisten();
    if (!this.online) return;
    try { await this.closeLobby(); await D.remove(at(this.path)); } catch { /* already gone */ }
  }
}

class Guest extends Room {
  constructor(code, seat, me) { super(code, seat); this.direct = false; this.latest = {}; this.me = me; }
  update(fields) {
    Object.assign(this.me, fields);
    if (this.direct) return post(this.channel, 'me', this.me);
    for (const [k, v] of Object.entries(fields)) D.set(at(`${this.path}/seats/${this.seat}/${k}`), v).catch(() => {});
  }
  guard() { D.onDisconnect(at(`${this.path}/seats/${this.seat}`)).remove(); }
  watch(sub, fn) {
    this.subs.set(sub, fn);
    if (!this.direct) this.listen(sub, v => { this.latest[sub] = v; fn(v); });
    else if (sub in this.latest) fn(this.latest[sub]);
  }
  set(sub, value) {
    if (this.direct) { if (sub === `input/${this.seat}`) post(this.channel, 'input', value); return; }
    return D.set(at(`${this.path}/${sub}`), value).catch(() => {});
  }
  // try for a direct line to the host; until it works, everything goes through Firebase
  async reach() {
    const pc = this.pc = new RTCPeerConnection(ICE), channel = this.channel = pc.createDataChannel('osechi');
    let answered = () => {};
    const giveUp = setTimeout(() => { if (!this.direct) { answered(); pc.close(); } }, DIRECT_WAIT);
    channel.onmessage = e => {
      const { k, v } = JSON.parse(e.data);
      if (!this.direct) {  // the first word from the host proves the line works both ways
        this.direct = true; clearTimeout(giveUp); answered();
        this.unlisten();
        this.latest.host ||= true;
        post(channel, 'me', this.me);
        D.onDisconnect(at(`${this.path}/seats/${this.seat}`)).cancel().catch(() => {}).then(() => { if (!this.left) D.goOffline(db); });
        onLost(pc, channel, () => { if (!this.left) this.emit('host', null); });
      }
      this.latest[k] = v; this.emit(k, v);
    };
    const offer = await gathered(pc, await pc.createOffer());
    if (this.left) return;
    await D.set(at(`${this.path}/seats/${this.seat}/offer`), offer);
    answered = D.onValue(at(`${this.path}/rtc/${this.seat}`), s => {
      const a = s.val();
      if (a && a.offer === offer && pc.signalingState === 'have-local-offer') pc.setRemoteDescription(JSON.parse(a.reply)).catch(e => console.warn(e));
    });
  }
  async leave() {
    if (this.left) return;
    this.left = true;
    removeEventListener('pagehide', this.bye);
    this.unlisten(); this.channel?.close(); setTimeout(() => this.pc?.close(), 200);
    if (this.direct) return;  // the host sees the line close and frees the seat
    try { await D.remove(at(`${this.path}/input/${this.seat}`)); await D.remove(at(`${this.path}/seats/${this.seat}`)); } catch { /* already gone */ }
  }
}

export async function create(kind, mode, pt, name = '', gold = false) {
  await connect();
  for (let i = 0; i < 5; i++) {
    const code = code4();
    if (await read(`rooms/${code}/host`)) continue;
    const room = new Host(code, mode, { uid, kind, pt, name, gold });
    await D.set(at(room.path), room.record());
    room.guard(); room.open();
    return room;
  }
  throw new Error('full');
}

export async function join(code, kind, pt, name = '', gold = false) {
  await connect();
  code = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) throw new Error('none');
  const [host, state] = await Promise.all([read(`rooms/${code}/host`), read(`rooms/${code}/state`)]);
  if (!host) throw new Error('none');
  if (state !== 'wait') throw new Error('busy');
  for (let seat = 1; seat < 4; seat++) {
    if (await read(`rooms/${code}/taken/${seat}`)) continue;  // held by someone on a direct line
    const got = await D.runTransaction(at(`rooms/${code}/seats/${seat}`), cur => (cur ? undefined : { uid, kind, pt, name, gold }), { applyLocally: false });
    if (!got.committed) continue;
    const room = new Guest(code, seat, { uid, kind, pt, name, gold });
    await D.remove(at(`${room.path}/input/${seat}`)).catch(() => {});
    room.guard();
    room.reach().catch(e => console.warn(e));
    return room;
  }
  throw new Error('full');
}

// strangers: join whoever is waiting, otherwise open a room and wait to be found
export async function random(kind, pt, name = '', gold = false) {
  await connect();
  const fresh = l => l && l.code && Date.now() - l.at < LOBBY_FRESH;
  const open = await read('lobby');
  if (fresh(open)) try { return await join(open.code, kind, pt, name, gold); } catch { /* it filled up or left */ }
  const room = await create(kind, 'random', pt, name, gold);
  let other = null;
  const stale = open?.code;
  const claim = await D.runTransaction(at('lobby'), cur => {
    if (fresh(cur) && cur.code !== stale) { other = cur.code; return; }
    return { code: room.code, at: Date.now() };
  }, { applyLocally: false });
  if (!claim.committed && other) {
    try { const joined = await join(other, kind, pt, name, gold); await room.leave(); return joined; } catch { /* stay in our own */ }
  }
  D.onDisconnect(at('lobby')).remove();
  return room;
}

// A message from the contact form. It can only be added, five per visitor, and nobody can read it from a
// page: the owner reads it in the Firebase console.
export async function contact(message, email) {
  await connect();
  for (let slot = 1; slot <= 5; slot++) {
    try {
      await D.set(at(`contact/${uid}/${slot}`), { message, ...(email ? { email } : {}), at: D.serverTimestamp() });
      return;
    } catch (e) { if (slot === 5) throw e; }  // taken (or refused): try the next place
  }
}

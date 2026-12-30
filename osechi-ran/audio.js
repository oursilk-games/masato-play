// Effects are synthesised here; the music is title.mp3 and battle.mp3.
let ctx, out, master, noise, timer, beat = 0;
// sound level: 2 full, 1 quiet, 0 off; remembered on this device
const LEVELS = [0, 0.3, 1];
let level = 2; try { level = Number(localStorage.getItem('osechi-sound') ?? 2); } catch { /* private mode */ }
if (!(level in LEVELS)) level = 2;
let muted = level === 0;

export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain(); master.gain.value = LEVELS[level]; master.connect(ctx.destination);
      out = ctx.createDynamicsCompressor(); out.connect(master);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    wake();
  } catch { ctx = null; }
}
// silent while the page is out of sight (another tab or app, screen off)
function wake() {
  if (!ctx) return;
  (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
}
document.addEventListener('visibilitychange', wake);
addEventListener('pagehide', () => { ctx?.suspend().catch(() => {}); });
addEventListener('pageshow', wake);
export const soundLevel = () => level;
// full → quiet → off → full
export function toggle() {
  level = (level + 2) % 3; muted = level === 0;
  try { localStorage.setItem('osechi-sound', level); } catch { /* private mode */ }
  if (master) master.gain.value = LEVELS[level];
  if (muted) bgm(false);
  mix(); return level;
}

function env(gain, t, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  g.connect(out); return g;
}
function tone(freq, dur, gain, type = 'sine', to, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(env(gain, t, dur)); o.start(t); o.stop(t + dur);
}
function hiss(freq, q, dur, gain) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  s.connect(f); f.connect(env(gain, t, dur)); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}

export const taiko = (g = 0.9) => { tone(120, 0.55, g, 'sine', 45); hiss(220, 1, 0.12, g * 0.5); };
const koto = (f, g = 0.12, delay = 0) => { tone(f, 1.1, g, 'triangle', f * 0.995, delay); tone(f * 2.01, 0.4, g * 0.35, 'sine', null, delay); };
// one beat of the countdown; the last one, the call to fight, rings an octave higher
export const count = last => { taiko(last ? 1 : 0.7); koto(last ? 1175 : 587, last ? 0.26 : 0.2); };
export const clash = p => { hiss(2600 + Math.random() * 2000, 6, 0.09, Math.min(0.9, 0.15 + p * 0.09)); tone(900 + Math.random() * 500, 0.16, 0.08, 'square', 300); if (p > 6) taiko(0.7); };
// a temple bell: a low hum that hangs in the air, with the bright clang of the strike on top
export const bell = () => { [[98, 0.5, 4.5], [99.3, 0.3, 4.5], [196, 0.22, 3.2], [233, 0.16, 2.6], [392, 0.1, 1.4], [587, 0.05, 0.8]].forEach(([f, g, d]) => tone(f, d, g)); hiss(900, 2, 0.1, 0.5); };
export const whoosh = () => hiss(900, 0.8, 0.18, 0.35);
export const hop = () => tone(260, 0.18, 0.15, 'triangle', 620);
export const tick = b => tone(420 + b * 14, 0.07, 0.12, 'triangle', 640 + b * 16);
export const boom = () => { tone(90, 0.7, 0.9, 'sine', 30); hiss(500, 0.5, 0.5, 0.8); hiss(2500, 1, 0.2, 0.4); };
export const special = () => { [587, 784, 880, 1175].forEach((f, i) => koto(f, 0.18, i * 0.05)); hiss(1200, 0.7, 0.4, 0.3); };
export const siren = () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 620 : 920, 0.42, 0.22, 'square', i % 2 ? 900 : 640, i * 0.45); };
export const warn = () => { tone(150, 1.6, 0.18, 'sawtooth', 190); tone(159, 1.6, 0.18, 'sawtooth', 200); };
export const out_ = () => { tone(700, 0.7, 0.25, 'sine', 120); taiko(1); };
export const win = () => [294, 392, 440, 587, 784].forEach((f, i) => koto(f, 0.22, i * 0.13));
export const lose = () => [440, 415, 311, 294].forEach((f, i) => koto(f, 0.2, i * 0.28));

// Music. Each file is decoded whole before it plays, so it cannot stall or gap when it loops.
let menu = false, fader, fight = null, battle = null;
function mix() { if (fader) fader.gain.value = menu && !muted ? 0.8 : 0; }
export function theme(on) { menu = on; mix(); }
export const locked = () => !ctx || ctx.state !== 'running';
function loop(buffer, gain) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buffer; src.loop = true; g.gain.value = gain;
  src.connect(g); g.connect(master); src.start();
  return { src, g };
}
const load = async file => {
  const res = await fetch(file);
  if (!res.ok) throw new Error(file);
  return ctx.decodeAudioData(await res.arrayBuffer());
};
export async function loadMusic() {
  unlock();
  if (!ctx) return;
  try { fader = loop(await load('title.mp3'), 0).g; mix(); } catch { /* no music is fine */ }
  try { battle = await load('battle.mp3'); } catch { /* no music is fine */ }
}
// the battle track starts from the top of each fight
export const fighting = () => !!fight;
export function bgm(on) {
  fight?.src.stop(); fight = null;
  if (on && !muted && battle) fight = loop(battle, 0.55);
}

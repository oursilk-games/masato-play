// The seasonal dishes and golden looks: won from a capsule toy paid in お年玉, which only playing earns (no money).
import { ORDER } from './sim.js';

export const BASE = ORDER.slice(0, 12);
export const EXTRA = ORDER.slice(12);
export const PRICE = 100;
export const GOLD_RATE = 1 / 16 / 5;  // a golden look: 1 in 80 per turn
const REFUND = 20;                    // for a dish you already have, once the set is complete
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };
const renamed = k => (k === 'kakigori' ? 'oden' : k);  // the shaved ice became oden

export const coins = () => Number(read('osechi-otoshidama', PRICE)) || 0;  // the first turn is free
export const owned = () => [...BASE, ...new Set(read('osechi-owned', []).map(renamed).filter(k => EXTRA.includes(k)))];
export const golds = () => read('osechi-gold', []).map(renamed).filter(k => ORDER.includes(k));
export const isGold = kind => golds().includes(kind);
export const earn = n => write('osechi-otoshidama', coins() + n);
export const left = () => { const have = owned(); return EXTRA.filter(k => !have.includes(k)); };

const pickOne = (list, rand) => list[Math.floor(rand() * list.length)];
function turn(rand) {
  const plain = ORDER.filter(k => !isGold(k)), rest = left();
  const gold = plain.length > 0 && rand() < GOLD_RATE;
  const kind = gold ? pickOne(plain, rand) : rest.length ? pickOne(rest, rand) : pickOne(EXTRA, rand);
  const fresh = !owned().includes(kind);
  if (gold) write('osechi-gold', [...golds(), kind]);
  if (fresh) write('osechi-owned', [...owned().filter(k => EXTRA.includes(k)), kind]);
  if (!gold && !fresh) earn(REFUND);
  return { kind, gold, fresh };
}
// one turn or ten: the list of what came out, or null if the purse is short
export function draw(times = 1, rand = Math.random) {
  if (coins() < PRICE * times) return null;
  write('osechi-otoshidama', coins() - PRICE * times);
  return Array.from({ length: times }, () => turn(rand));
}

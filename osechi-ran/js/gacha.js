// The seasonal dishes: won from a capsule toy paid in お年玉, which only playing earns (no money).
import { ORDER } from './sim.js';

export const BASE = ORDER.slice(0, 12);
export const EXTRA = ORDER.slice(12);
export const PRICE = 100;
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };

export const coins = () => Number(read('osechi-otoshidama', PRICE)) || 0;  // the first turn is free
export const owned = () => [...BASE, ...read('osechi-owned', []).filter(k => EXTRA.includes(k))];
export const earn = n => write('osechi-otoshidama', coins() + n);
export const left = () => { const have = owned(); return EXTRA.filter(k => !have.includes(k)); };

// never the same one twice
export function draw(rand = Math.random) {
  const rest = left();
  if (!rest.length || coins() < PRICE) return null;
  const kind = rest[Math.floor(rand() * rest.length)];
  write('osechi-otoshidama', coins() - PRICE);
  write('osechi-owned', [...owned().filter(k => EXTRA.includes(k)), kind]);
  return kind;
}

// The seasonal dishes and golden looks: won from a capsule toy paid in 文 (earned by winning) or an お年玉 ticket. No real money.
import { ORDER } from './sim.js';

export const BASE = ORDER.slice(0, 12);
export const EXTRA = ORDER.slice(12);
export const PRICE = 1000;            // 文 per turn; one お年玉 also buys one turn
export const WIN_PAY = 150;
export const INVITE_GIFT = 5;
export const INVITE_PEOPLE = 2;
export const INVITE_TIMES = 2;
export const INVITE_ENDS = Date.parse('2027-01-02T00:00:00+09:00');  // through 1月1日 23:59
export const GOLD_RATE = 1 / 16 / 5;  // a golden look: 1 in 80 per turn
const REFUND = 200;                   // 文 back for a dish you already have, once the set is complete
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode */ } };
const renamed = k => (k === 'kakigori' ? 'oden' : k);  // the shaved ice became oden

export const mon = () => Number(read('osechi-mon', 0)) || 0;
// お年玉 tickets. Earlier versions kept points (100 a turn): they are turned into tickets; a new player gets one.
export const tickets = () => {
  const kept = read('osechi-ticket', null);
  if (kept !== null) return Number(kept) || 0;
  const old = read('osechi-otoshidama', null);
  return old === null ? 1 : Math.floor((Number(old) || 0) / 100);
};
export const turns = () => tickets() + Math.floor(mon() / PRICE);  // how many turns the purse buys
export const earn = n => write('osechi-mon', mon() + n);
export const gift = n => write('osechi-ticket', tickets() + n);
// the LINE invitation campaign: tickets for every two friends shared with, twice per device, until the deadline
const sent = () => (read('osechi-invited', false) ? INVITE_PEOPLE * INVITE_TIMES : Number(read('osechi-invites', 0)) || 0);  // the flag: the earlier one-off gift
export const inviteOpen = (now = Date.now()) => now < INVITE_ENDS && sent() < INVITE_PEOPLE * INVITE_TIMES;
export const inviteNeeds = () => INVITE_PEOPLE - (sent() % INVITE_PEOPLE);  // shares still needed for the next gift
export const giftsLeft = () => INVITE_TIMES - Math.floor(sent() / INVITE_PEOPLE);
export function share() {  // true when this share completes a pair
  if (!inviteOpen()) return false;
  const n = sent() + 1;
  write('osechi-invites', n);
  if (n % INVITE_PEOPLE) return false;
  gift(INVITE_GIFT);
  return true;
}
export const owned = () => [...BASE, ...new Set(read('osechi-owned', []).map(renamed).filter(k => EXTRA.includes(k)))];
export const golds = () => read('osechi-gold', []).map(renamed).filter(k => ORDER.includes(k));
export const isGold = kind => golds().includes(kind);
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
// one turn or ten, tickets first: the list of what came out, or null if the purse is short
export function draw(times = 1, rand = Math.random) {
  if (turns() < times) return null;
  const used = Math.min(times, tickets());
  write('osechi-ticket', tickets() - used);
  write('osechi-mon', mon() - PRICE * (times - used));
  return Array.from({ length: times }, () => turn(rand));
}

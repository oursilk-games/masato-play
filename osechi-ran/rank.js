// Rating: everyone starts at 2000, kept on this device; ranks are named with four-character idioms.
export const START = 2000;
export const RANKS = [
  [0, '一念発起'], [1900, '日進月歩'], [2150, '切磋琢磨'], [2350, '勇猛果敢'],
  [2550, '百戦錬磨'], [2750, '一騎当千'], [3000, '天下無双'],
];
const FLOOR = 1000;
export const rankOf = pt => RANKS.findLastIndex(r => pt >= r[0]);
export const rankName = pt => RANKS[Math.max(0, rankOf(Number(pt) || START))][1];
// CPU matches and online matches are rated separately; mode is 'cpu' or 'online'.
export const MODE_NAME = { cpu: 'CPU戦', online: 'ネット対戦' };
const keyOf = mode => (mode === 'online' ? 'osechi-rate-online' : 'osechi-rate');
export const points = (mode = 'cpu') => { try { return Number(localStorage.getItem(keyOf(mode))) || START; } catch { return START; } };

// The higher you are, the less a win pays and the more a loss costs: 3000 is very strong.
export function stakes(pt) {
  const t = Math.max(0, (pt - START) / 1000);
  return { win: Math.max(1, Math.round(40 - 32 * t)), loss: Math.round(10 + 40 * t) };
}
// how='online' is a match against strangers: one winner in four people, so a win pays double
export function record(won, how, bonus = 0, mode = 'cpu') {
  const before = points(mode), s = stakes(before);
  // beating the lobster pays its own flat prize instead
  const change = bonus || (won ? s.win * (how === 'online' ? 2 : 1) : -s.loss);
  const after = Math.max(FLOOR, before + change);
  try { localStorage.setItem(keyOf(mode), after); } catch { /* private mode */ }
  return { before, after, bonus, change: after - before, up: rankOf(after) - rankOf(before) };
}
export const toNext = pt => { const n = RANKS[rankOf(pt) + 1]; return n ? `次の「${n[1]}」まで ${n[0] - pt}` : '最高位'; };

// where you stand, at a glance: step number, seven pips and a bar to the next one
export function card(pt, mode = 'cpu') {
  const i = rankOf(pt), next = RANKS[i + 1];
  const done = next ? (pt - RANKS[i][0]) / (next[0] - RANKS[i][0]) * 100 : 100;
  return `<span class="step">ランク ${i + 1}／${RANKS.length}<u class="m-${mode}">${MODE_NAME[mode]}レート <strong>${pt}</strong></u></span><b>${RANKS[i][1]}</b>`
    + `<span class="pips">${RANKS.map((r, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span>`
    + `<span class="gauge"><i style="width:${done}%"></i></span>`
    + `<span class="next">${next ? `あと<strong>${next[0] - pt}</strong>で「${next[1]}」` : '最高位に到達'}</span>`;
}
// the whole ladder, top rank first
export const ladder = pt => RANKS.map((r, k) => `<li class="${k === rankOf(pt) ? 'me' : ''}"><em>${k + 1}</em>${r[1]}<small>${r[0] || FLOOR}〜${k === rankOf(pt) ? '　いまここ' : ''}</small></li>`).reverse().join('');

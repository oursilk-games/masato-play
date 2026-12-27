// Ranks: points kept on this device, named with four-character idioms.
export const RANKS = [
  [0, '一念発起'], [100, '日進月歩'], [250, '切磋琢磨'], [450, '勇猛果敢'],
  [700, '百戦錬磨'], [1000, '一騎当千'], [1400, '天下無双'],
];
export const rankOf = pt => RANKS.findLastIndex(r => pt >= r[0]);
export const rankName = pt => RANKS[Math.max(0, rankOf(Number(pt) || 0))][1];
export const points = () => { try { return Math.max(0, Number(localStorage.getItem('osechi-points')) || 0); } catch { return 0; } };

// how='solo' grows with the winning streak; how='online' is a match against strangers
export function record(won, how, round = 1, bonus = 0) {
  const before = points();
  // losing is gentle up to the middle rank, so beginners keep climbing
  const loss = rankOf(before) <= 3 ? -5 : how === 'online' ? -15 : -10;
  // beating the lobster pays its own flat prize instead
  const change = bonus || (won ? (how === 'online' ? 40 : 20 + Math.min(20, (round - 1) * 5)) : loss);
  const after = Math.max(0, before + change);
  try { localStorage.setItem('osechi-points', after); } catch { /* private mode */ }
  return { before, after, bonus, change: after - before, up: rankOf(after) - rankOf(before) };
}
export const toNext = pt => { const n = RANKS[rankOf(pt) + 1]; return n ? `次の「${n[1]}」まで ${n[0] - pt}点` : '最高位'; };

// where you stand, at a glance: step number, seven pips and a bar to the next one
export function card(pt) {
  const i = rankOf(pt), next = RANKS[i + 1];
  const done = next ? (pt - RANKS[i][0]) / (next[0] - RANKS[i][0]) * 100 : 100;
  return `<span class="step">ランク ${i + 1}／${RANKS.length}</span><b>${RANKS[i][1]}</b>`
    + `<span class="pips">${RANKS.map((r, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</span>`
    + `<span class="gauge"><i style="width:${done}%"></i></span>`
    + `<span class="next">${next ? `あと<strong>${next[0] - pt}点</strong>で「${next[1]}」` : '最高位に到達'}</span>`;
}
// the whole ladder, top rank first
export const ladder = pt => RANKS.map((r, k) => `<li class="${k === rankOf(pt) ? 'me' : ''}"><em>${k + 1}</em>${r[1]}<small>${r[0]}点〜${k === rankOf(pt) ? '　いまここ' : ''}</small></li>`).reverse().join('');

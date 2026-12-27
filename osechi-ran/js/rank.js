// Ranks: points kept on this device, named with four-character idioms.
export const RANKS = [
  [0, '一念発起'], [100, '日進月歩'], [250, '切磋琢磨'], [450, '勇猛果敢'],
  [700, '百戦錬磨'], [1000, '一騎当千'], [1400, '天下無双'],
];
export const rankOf = pt => RANKS.findLastIndex(r => pt >= r[0]);
export const rankName = pt => RANKS[Math.max(0, rankOf(Number(pt) || 0))][1];
export const points = () => { try { return Math.max(0, Number(localStorage.getItem('osechi-points')) || 0); } catch { return 0; } };

// how='solo' grows with the winning streak; how='online' is a match against strangers
export function record(won, how, round = 1) {
  const before = points();
  const change = how === 'online' ? (won ? 40 : -15) : (won ? 20 + Math.min(20, (round - 1) * 5) : -10);
  const after = Math.max(0, before + change);
  try { localStorage.setItem('osechi-points', after); } catch { /* private mode */ }
  return { before, after, change: after - before, up: rankOf(after) - rankOf(before) };
}
export const toNext = pt => { const n = RANKS[rankOf(pt) + 1]; return n ? `次の「${n[1]}」まで ${n[0] - pt}点` : '最高位'; };

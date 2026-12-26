// Custom-bot builder: sliders/presets -> a real bot, tested vs all 20 built-ins
// on shared seeds, seat-swapped (40 duels). Also version A/B comparison.
import { playDuel } from './engine.js';
import { BOTS } from './bots.js';

export const PRESETS = {
  Balanced: { margin: 5, aggression: 5, reserve: 4, sizePref: 3, risk: 5, adapt: 5 },
  Volume: { margin: 2, aggression: 9, reserve: 0, sizePref: 2, risk: 8, adapt: 3 },
  Margin: { margin: 7, aggression: 2, reserve: 8, sizePref: 4, risk: 2, adapt: 4 },
  Adaptive: { margin: 6, aggression: 2, reserve: 4, sizePref: 3, risk: 5, adapt: 5 },
  Sniper: { margin: 2, aggression: 4, reserve: 10, sizePref: 1, risk: 3, adapt: 6 },
};
export function makeCustomBot(name, p) {
  return {
    id: 'custom-' + name.toLowerCase().replace(/\W+/g, '-'), name, tag: 'custom',
    desc: `margin ${p.margin} aggro ${p.aggression} reserve ${p.reserve} size ${p.sizePref} risk ${p.risk} adapt ${p.adapt}`,
    bid(s) {
      if (s.capacity - s.size < p.reserve && s.ordersLeft > 6) return null;
      let margin = p.margin;
      margin -= Math.round((p.aggression - 5) / 3);            // aggression cuts margin
      margin += Math.abs(s.size - p.sizePref);                  // off-preference sizes cost more
      if (s.score < s.oppScore) margin -= Math.round(p.risk / 4); // risk: chase when behind
      if (p.adapt > 0) {                                        // opponent modelling
        const opp = s.history.filter(h => h.oppBid !== null).map(h => h.oppBid - 3 * h.size);
        if (opp.length) {
          const model = opp.reduce((a, b) => a + b, 0) / opp.length;
          margin = Math.round(margin * (1 - p.adapt / 20) + Math.max(1, model - 1) * (p.adapt / 20));
        }
      }
      if (s.ordersLeft <= 5) margin = Math.min(margin, 2);      // spend capacity at the end
      const bid = s.cost + Math.max(1, margin);
      return bid <= s.ceiling && s.capacity >= s.size ? bid : null;
    },
  };
}
export function testCustomBot(bot, seedBase = 'builder-v5') {
  const rows = BOTS.map(opp => {
    const d1 = playDuel(bot, opp, `${seedBase}:${opp.id}`);   // shared seed
    const d2 = playDuel(opp, bot, `${seedBase}:${opp.id}`);   // seat-swapped
    const mine = d1.totalA + d2.totalB, theirs = d1.totalB + d2.totalA;
    return { opp: opp.id, name: opp.name, mine, theirs, diff: mine - theirs,
      result: mine > theirs ? 'W' : mine < theirs ? 'L' : 'D' };
  });
  return { rows, duels: rows.length * 2,
    wins: rows.filter(r => r.result === 'W').length,
    draws: rows.filter(r => r.result === 'D').length,
    losses: rows.filter(r => r.result === 'L').length,
    totalDiff: rows.reduce((a, r) => a + r.diff, 0) };
}
// Version comparison: X and Y vs the same opponents on the same seeds,
// with every order whose winner/profit changed listed.
export function compareVersions(botX, botY, opponents = BOTS.slice(0, 6), seedBase = 'compare-v5') {
  const rows = [], changed = [];
  for (const opp of opponents) {
    const dx = playDuel(botX, opp, `${seedBase}:${opp.id}`);
    const dy = playDuel(botY, opp, `${seedBase}:${opp.id}`);
    rows.push({ opp: opp.name, x: dx.totalA, y: dy.totalA, oppVsX: dx.totalB, oppVsY: dy.totalB, diff: dy.totalA - dx.totalA });
    for (let leg = 0; leg < 2; leg++) for (let i = 0; i < 30; i++) {
      const rx = dx.legs[leg].rounds[i], ry = dy.legs[leg].rounds[i];
      if (rx.winner !== ry.winner || rx.profit !== ry.profit)
        changed.push({ opp: opp.name, leg: leg + 1, order: i + 1, size: rx.size, ceiling: rx.ceiling,
          xBid: leg === 0 ? rx.bid0 : rx.bid1, yBid: leg === 0 ? ry.bid0 : ry.bid1 });
    }
  }
  return { rows, changed, totalX: rows.reduce((a, r) => a + r.x, 0),
    totalY: rows.reduce((a, r) => a + r.y, 0), opponents: opponents.length };
}

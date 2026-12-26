// 20 deterministic built-in bots. Bot interface (developer page):
//   bid(state) -> integer bid | null (pass)
// state: {order,size,ceiling,cost,capacity,ordersLeft,index,seat,leg,
//         score,oppScore,history:[{size,ceiling,myBid,oppBid,winner}],rng}
const clampBid = (want, s) => {
  const bid = Math.round(want);
  if (s.capacity < s.size || bid <= s.cost || bid > s.ceiling) return null;
  return bid;
};
const marginBot = (margin, extra = () => 0) => s =>
  clampBid(s.cost + margin + extra(s), s);
const oppMargins = s => s.history.filter(h => h.oppBid !== null)
  .map(h => h.oppBid - 3 * h.size);
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

export const BOTS = [
  { id: 'sprint', name: 'Sprint', tag: 'volume', desc: 'Bids cost+1, wins volume', bid: marginBot(1) },
  { id: 'marge', name: 'Marge', tag: 'margin', desc: 'Bids cost+7 or passes', bid: marginBot(7) },
  { id: 'taktik', name: 'Taktik', tag: 'adaptive', desc: 'Margin follows capacity vs orders left',
    bid: s => marginBot(s.capacity / Math.max(1, s.ordersLeft) > 0.9 ? 2 : 5)(s) },
  { id: 'zufall', name: 'Zufall-fix', tag: 'seeded-random', desc: 'Seeded pseudo-random margin 1-8',
    bid: s => clampBid(s.cost + 1 + Math.floor(s.rng() * 8), s) },
  { id: 'konter', name: 'Konter', tag: 'opponent-modelling', desc: 'Models rival margin, underbids by 1',
    bid: s => { const m = avg(oppMargins(s)); return clampBid(s.cost + (m === null ? 3 : Math.max(1, Math.floor(m) - 1)), s); } },
  { id: 'counterpick', name: 'CounterPick', tag: 'counter-pick', desc: 'Attacks sizes rival ignores, yields contested sizes',
    bid: s => { const seen = s.history.filter(h => h.size === s.size && h.oppBid !== null).length;
      return marginBot(seen >= 2 ? 6 : 1)(s); } },
  { id: 'riskadapt', name: 'RiskAdaptive', tag: 'risk-adaptive', desc: 'Aggressive when behind, protects a lead',
    bid: s => marginBot(s.score < s.oppScore ? 1 : s.score > s.oppScore + 8 ? 6 : 3)(s) },
  { id: 'guard', name: 'CapacityGuard', tag: 'capacity', desc: 'Reserves capacity, margin rises as it drains',
    bid: s => marginBot(s.capacity > 16 ? 2 : s.capacity > 8 ? 4 : 7)(s) },
  { id: 'ceiling', name: 'CeilingHunter', tag: 'ceiling', desc: 'Only rich ceilings, near-ceiling bids',
    bid: s => s.ceiling - s.cost >= 9 ? clampBid(s.ceiling - 2, s) : null },
  { id: 'sniper', name: 'SizeSniper', tag: 'small-orders', desc: 'Snipes size 1-2 at cost+1, passes big',
    bid: s => s.size <= 2 ? marginBot(1)(s) : null },
  { id: 'whale', name: 'WhaleHunter', tag: 'big-orders', desc: 'Only size 4-5, margin 3',
    bid: s => s.size >= 4 ? marginBot(3)(s) : null },
  { id: 'ladder', name: 'MarginLadder', tag: 'ladder', desc: 'Margin ladder by order size 1..5',
    bid: s => marginBot([1, 2, 3, 5, 6][s.size - 1])(s) },
  { id: 'endgame', name: 'EndgameRush', tag: 'endgame', desc: 'Patient early, cost+1 in last 8 orders',
    bid: s => marginBot(s.ordersLeft <= 8 ? 1 : 5)(s) },
  { id: 'earlybank', name: 'EarlyBank', tag: 'early', desc: 'Banks early at cost+2, coasts late',
    bid: s => marginBot(s.index < 12 ? 2 : 6)(s) },
  { id: 'mirror', name: 'Mirror', tag: 'mirror', desc: 'Copies rival last margin',
    bid: s => { const m = oppMargins(s); return marginBot(m.length ? Math.max(1, m[m.length - 1]) : 3)(s); } },
  { id: 'undercutter', name: 'Undercutter', tag: 'undercut', desc: 'Always cost+1 unless capacity scarce',
    bid: s => marginBot(s.capacity <= s.size * 2 ? 4 : 1)(s) },
  { id: 'density', name: 'ValueDensity', tag: 'efficiency', desc: 'Needs profit/unit >= 1.6, bids that floor',
    bid: s => clampBid(s.cost + Math.ceil(1.6 * s.size), s) },
  { id: 'scarcity', name: 'Scarcity', tag: 'scarcity', desc: 'Margin scales with remaining ceiling headroom',
    bid: s => marginBot(Math.max(1, Math.round((s.ceiling - s.cost) / 3)))(s) },
  { id: 'patient', name: 'Patient', tag: 'selective', desc: 'Passes unless headroom >= 6, margin 4',
    bid: s => s.ceiling - s.cost >= 6 ? marginBot(4)(s) : null },
  { id: 'ev', name: 'ExpectedValue', tag: 'ev-model', desc: 'EV model: margin from win-rate history',
    bid: s => { const h = s.history.filter(x => x.myBid !== null);
      const wr = h.length ? h.filter(x => (x.winner === 0) === (s.seat === 0) && x.winner >= 0).length / h.length : 0.5;
      return marginBot(wr > 0.6 ? 4 : wr < 0.35 ? 1 : 2)(s); } },
];
export const botById = id => BOTS.find(b => b.id === id);

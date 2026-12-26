// 380-duel league: every pair of 20 bots (190 pairs) in both seat orders,
// Elo ladder, win-rate heatmap matrix, profit/efficiency analytics, top-8 knockout.
import { playDuel } from './engine.js';
import { BOTS } from './bots.js';

export function runLeague(bots = BOTS, seedBase = 'league-v5') {
  const table = new Map(bots.map(b => [b.id, {
    id: b.id, name: b.name, w: 0, d: 0, l: 0, points: 0, scoreFor: 0,
    scoreAgainst: 0, duels: 0, elo: 1500, capUsed: 0,
  }]));
  const matrix = {}; // matrix[a][b] = league points a took vs b (max 6)
  for (const a of bots) { matrix[a.id] = {}; for (const b of bots) matrix[a.id][b.id] = null; }
  const duels = [];
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) {
    for (let seatOrder = 0; seatOrder < 2; seatOrder++) {
      const A = seatOrder ? bots[j] : bots[i], B = seatOrder ? bots[i] : bots[j];
      const duel = playDuel(A, B, `${seedBase}:${bots[i].id}:${bots[j].id}:${seatOrder}`);
      duels.push(duel);
      const ta = table.get(A.id), tb = table.get(B.id);
      ta.duels++; tb.duels++;
      ta.scoreFor += duel.totalA; ta.scoreAgainst += duel.totalB;
      tb.scoreFor += duel.totalB; tb.scoreAgainst += duel.totalA;
      ta.capUsed += duel.capacityUsedA; tb.capUsed += duel.capacityUsedB;
      let sa = 0.5;
      if (duel.winner === A.id) { ta.w++; tb.l++; ta.points += 3; sa = 1; }
      else if (duel.winner === B.id) { tb.w++; ta.l++; tb.points += 3; sa = 0; }
      else { ta.d++; tb.d++; ta.points++; tb.points++; }
      matrix[A.id][B.id] = (matrix[A.id][B.id] ?? 0) + (sa === 1 ? 3 : sa === 0.5 ? 1 : 0);
      matrix[B.id][A.id] = (matrix[B.id][A.id] ?? 0) + (sa === 0 ? 3 : sa === 0.5 ? 1 : 0);
      const ea = 1 / (1 + 10 ** ((tb.elo - ta.elo) / 400));
      ta.elo += 24 * (sa - ea); tb.elo += 24 * ((1 - sa) - (1 - ea));
    }
  }
  const standings = [...table.values()].map(t => ({
    ...t, elo: Math.round(t.elo), avgScore: +(t.scoreFor / t.duels).toFixed(1),
    efficiency: t.capUsed ? +(t.scoreFor / t.capUsed).toFixed(2) : 0,
  })).sort((x, y) => y.points - x.points || y.elo - x.elo || y.scoreFor - x.scoreFor);
  standings.forEach((t, i) => t.rank = i + 1);
  return { duels, standings, matrix, pairs: bots.length * (bots.length - 1) / 2 };
}
export function runKnockout(standings, bots = BOTS, seedBase = 'ko-v5') {
  const byId = Object.fromEntries(bots.map(b => [b.id, b]));
  const top8 = standings.slice(0, 8).map(t => t.id);
  const seedPairs = [[0, 7], [3, 4], [1, 6], [2, 5]]; // 1v8 4v5 2v7 3v6
  const rounds = [];
  let alive = seedPairs.map(([a, b]) => [top8[a], top8[b]]);
  for (const name of ['Quarterfinal', 'Semifinal', 'Final']) {
    const matches = alive.map(([a, b], k) => {
      const duel = playDuel(byId[a], byId[b], `${seedBase}:${name}:${k}`);
      // Knockout cannot draw: higher leg-1 score, then seed rank, breaks a tie.
      const winner = duel.winner ?? (duel.legs[0].score[0] >= duel.legs[0].score[1] ? a : b);
      return { a, b, totalA: duel.totalA, totalB: duel.totalB, winner, seed: duel.seed, logHash: duel.logHash };
    });
    rounds.push({ name, matches });
    alive = [];
    for (let k = 0; k < matches.length; k += 2)
      if (matches[k + 1]) alive.push([matches[k].winner, matches[k + 1].winner]);
  }
  return { top8, rounds, champion: rounds[2].matches[0].winner };
}

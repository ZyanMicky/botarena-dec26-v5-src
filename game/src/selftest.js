// Self-test: real assertions over engine, bots, league, knockout, builder,
// comparison, replay hash chain and JSON export/import. Returns counts.
import { playDuel, ordersForSeed, isValidBid, verifyHashChain, ORDERS_PER_DUEL, START_CAPACITY } from './engine.js';
import { BOTS } from './bots.js';
import { runLeague, runKnockout } from './league.js';
import { PRESETS, makeCustomBot, testCustomBot, compareVersions } from './builder.js';
import { exportDuelLogJson, importDuelLogJson } from './exportImportLog.js';

export function runSelfTest() {
  let checks = 0, passed = 0; const failures = [];
  const ok = (cond, label) => { checks++; if (cond) passed++; else failures.push(label); };
  ok(BOTS.length === 20, '20 bots');
  ok(new Set(BOTS.map(b => b.id)).size === 20, 'unique bot ids');
  ok(new Set(BOTS.map(b => b.tag)).size >= 18, 'distinct strategy tags');
  for (const seed of ['alpha', 'beta', 'gamma']) {
    const orders = ordersForSeed(seed);
    ok(orders.length === ORDERS_PER_DUEL, seed + ' 30 orders');
    ok(orders.every(o => o.size >= 1 && o.size <= 5), seed + ' sizes 1-5');
    ok(orders.every(o => o.ceiling >= 8 && o.ceiling <= 28), seed + ' ceilings 8-28');
    ok(JSON.stringify(orders) === JSON.stringify(ordersForSeed(seed)), seed + ' deterministic orders');
  }
  // Every bot bids validly-or-passes across 10 probe orders (20x10=200 checks).
  const probe = ordersForSeed('probe');
  for (const bot of BOTS) for (let i = 0; i < 10; i++) {
    const o = probe[i];
    const bid = bot.bid({ order: o, size: o.size, ceiling: o.ceiling, cost: 3 * o.size,
      capacity: 24, ordersLeft: 30 - i, index: i, seat: 0, leg: 1, score: 0, oppScore: 0,
      history: [], rng: () => 0.42 });
    ok(bid === null || isValidBid(bid, o, 24), `${bot.id} probe ${i} valid-or-pass`);
  }
  const duel = playDuel(BOTS[4], BOTS[0], 'selftest-seed'); // Konter vs Sprint
  const again = playDuel(BOTS[4], BOTS[0], 'selftest-seed');
  ok(duel.logHash === again.logHash, 'same seed same log hash');
  ok(duel.events.length >= 320, 'replay events >=320: ' + duel.events.length);
  ok(verifyHashChain(duel.events), 'hash chain verifies');
  ok(duel.legs.length === 2 && duel.legs[0].seatIds[0] === duel.legs[1].seatIds[1], 'seats swapped');
  for (const leg of duel.legs) {
    ok(leg.rounds.length === 30, 'leg 30 rounds');
    ok(leg.capacity.every(c => c >= 0 && c <= START_CAPACITY), 'capacity in range');
    for (const r of leg.rounds) {
      if (r.winner >= 0) ok(r.profit === (r.winner === 0 ? r.bid0 : r.bid1) - r.cost, 'profit = bid-cost');
      if (r.bid0 !== null && r.bid1 !== null && r.bid0 === r.bid1) ok(r.winner === 0, 'tie -> seat0');
    }
  }
  ok(duel.totalA === duel.legs[0].score[0] + duel.legs[1].score[1], 'totalA sums legs');
  const league = runLeague();
  ok(league.duels.length === 380, 'league 380 duels');
  ok(league.pairs === 190, '190 pairs');
  ok(league.standings.length === 20, '20 standings');
  ok(league.standings.every(t => t.duels === 38), 'each bot 38 league duels');
  ok(league.standings.reduce((a, t) => a + t.w + t.l, 0) % 2 === 0, 'W/L balance');
  ok(league.standings[0].points >= league.standings[19].points, 'standings sorted');
  const ko = runKnockout(league.standings);
  ok(ko.top8.length === 8, 'knockout top8');
  ok(ko.rounds.map(r => r.matches.length).join(',') === '4,2,1', 'bracket 4-2-1');
  ok(ko.top8.includes(ko.champion), 'champion from top8');
  const custom = makeCustomBot('Adaptive', PRESETS.Adaptive);
  const test = testCustomBot(custom);
  ok(test.rows.length === 20 && test.duels === 40, 'builder vs all 20, 40 duels');
  ok(test.wins + test.draws + test.losses === 20, 'builder W/D/L sums');
  for (const name of Object.keys(PRESETS)) {
    const t = testCustomBot(makeCustomBot(name, PRESETS[name]));
    ok(t.rows.length === 20, 'preset ' + name + ' tested vs 20');
  }
  const cmp = compareVersions(makeCustomBot('v1', PRESETS.Balanced), makeCustomBot('v2', PRESETS.Adaptive));
  ok(cmp.rows.length === 6, 'compare vs 6 shared opponents');
  ok(cmp.changed.length > 0, 'compare lists changed orders: ' + cmp.changed.length);
  const round = importDuelLogJson(exportDuelLogJson(duel));
  ok(round.verified && round.logHash === duel.logHash, 'JSON export/import roundtrip');
  let rejected = false;
  try { importDuelLogJson('{"kind":"nope"}'); } catch { rejected = true; }
  ok(rejected, 'import rejects foreign JSON');
  return { checks, passed, failures, league, ko, duel, builderTest: test, compare: cmp };
}

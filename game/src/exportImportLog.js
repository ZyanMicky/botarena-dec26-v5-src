// Developer page: JSON export/import of a full duel log, verified by hash chain.
import { shortHash, verifyHashChain } from './engine.js';
export function exportDuelLogJson(duel) {
  return JSON.stringify({
    kind: 'botarena-duel-log/v5', seed: duel.seed, botA: duel.botA, botB: duel.botB,
    totalA: duel.totalA, totalB: duel.totalB, winner: duel.winner, logHash: duel.logHash,
    orders: duel.orders,
    legs: duel.legs.map(l => ({ leg: l.leg, seatIds: l.seatIds, score: l.score, rounds: l.rounds })),
    events: duel.events,
  }, null, 1);
}
export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log.kind !== 'botarena-duel-log/v5') throw new Error('not a botarena-duel-log/v5');
  if (!verifyHashChain(log.events)) throw new Error('hash chain broken');
  if (log.events[log.events.length - 1].hash !== log.logHash) throw new Error('log hash mismatch');
  const check = shortHash(JSON.stringify(log.orders) + log.seed);
  return { ...log, ordersHash: check, verified: true };
}
export const BOT_INTERFACE_DOC = `// A bot is a JS object: { id, name, bid(state) -> integer bid | null }
// state = { order, size, ceiling, cost, capacity, ordersLeft, index,
//           seat, leg, score, oppScore, history, rng }
// Valid bid: integer > cost (3/unit), <= ceiling, capacity >= size.
// Lowest valid bid wins; seat 0 wins ties; winner earns bid - cost.`;

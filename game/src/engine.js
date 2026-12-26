// BotArena v5 duel engine: sealed-bid delivery orders, exactly as briefed.
// 30 orders (size 1-5, ceiling 8-28), each bot starts each leg with 24 capacity,
// cost is 3 points/unit, a valid bid is an integer > cost and <= ceiling with
// enough capacity left, lowest valid bid wins, seat 0 wins ties (fixed, shown
// in the UI), winner spends capacity and earns bid-cost. The same order
// sequence is played twice with seats swapped; higher total wins, equal draws.
export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_SEAT = 0; // fixed seat priority on equal bids

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = hashSeed(seed);
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Short deterministic hash (FNV-1a pair) for log hashes and the hash chain.
export function shortHash(text) {
  let h1 = 2166136261 >>> 0, h2 = 4242424242 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619);
    h2 ^= s.charCodeAt(i) + i; h2 = Math.imul(h2, 2246822519);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
export function ordersForSeed(seed) {
  const rnd = mulberry32('orders:' + seed);
  return Array.from({ length: ORDERS_PER_DUEL }, (_, i) => ({
    index: i,
    size: 1 + Math.floor(rnd() * 5),
    ceiling: 8 + Math.floor(rnd() * 21), // 8..28
  }));
}
export function isValidBid(bid, order, capacity) {
  return Number.isInteger(bid) && bid > COST_PER_UNIT * order.size &&
    bid <= order.ceiling && capacity >= order.size;
}
// One leg: seat0/seat1 are bot objects {id,name,bid(state)->int|null}.
export function playLeg(seat0, seat1, orders, seed, leg) {
  const bots = [seat0, seat1];
  const capacity = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const history = [];
  const rounds = [];
  for (const order of orders) {
    const bids = bots.map((bot, seat) => {
      const state = {
        order, size: order.size, ceiling: order.ceiling,
        cost: COST_PER_UNIT * order.size, capacity: capacity[seat],
        ordersLeft: ORDERS_PER_DUEL - order.index, index: order.index,
        seat, leg, score: score[seat], oppScore: score[1 - seat],
        history: history.map(h => ({ ...h, myBid: seat === 0 ? h.bid0 : h.bid1, oppBid: seat === 0 ? h.bid1 : h.bid0 })),
        rng: mulberry32(`${seed}:${leg}:${order.index}:${bot.id}`),
      };
      let bid = null;
      try { bid = bot.bid(state); } catch { bid = null; }
      return isValidBid(bid, order, capacity[seat]) ? bid : null;
    });
    let winner = -1;
    if (bids[0] !== null && bids[1] !== null) winner = bids[0] <= bids[1] ? TIE_SEAT : 1;
    else if (bids[0] !== null) winner = 0;
    else if (bids[1] !== null) winner = 1;
    let profit = 0;
    if (winner >= 0) {
      profit = bids[winner] - COST_PER_UNIT * order.size;
      capacity[winner] -= order.size;
      score[winner] += profit;
    }
    const round = {
      leg, index: order.index, size: order.size, ceiling: order.ceiling,
      cost: COST_PER_UNIT * order.size, bid0: bids[0], bid1: bids[1],
      winner, profit, capacity: [...capacity], score: [...score],
      why: winner < 0 ? 'no valid bid — order goes to nobody'
        : bids[0] !== null && bids[1] !== null && bids[0] === bids[1]
          ? `equal bids ${bids[0]} — fixed seat-0 priority wins`
          : `lowest valid bid ${bids[winner]} wins, profit ${profit}`,
    };
    rounds.push(round); history.push(round);
  }
  return { leg, seatIds: [seat0.id, seat1.id], rounds, score, capacity };
}
// Full duel: same orders twice, seats swapped, capacity reset to 24 each leg.
export function playDuel(botA, botB, seed) {
  const orders = ordersForSeed(seed);
  const leg1 = playLeg(botA, botB, orders, seed, 1);
  const leg2 = playLeg(botB, botA, orders, seed, 2);
  const totalA = leg1.score[0] + leg2.score[1];
  const totalB = leg1.score[1] + leg2.score[0];
  const duel = {
    seed: String(seed), botA: botA.id, botB: botB.id, orders,
    legs: [leg1, leg2], totalA, totalB,
    winner: totalA === totalB ? null : totalA > totalB ? botA.id : botB.id,
    capacityUsedA: (START_CAPACITY - leg1.capacity[0]) + (START_CAPACITY - leg2.capacity[1]),
    capacityUsedB: (START_CAPACITY - leg1.capacity[1]) + (START_CAPACITY - leg2.capacity[0]),
  };
  duel.events = buildReplayEvents(duel);
  duel.logHash = duel.events[duel.events.length - 1].hash;
  return duel;
}
// Hash-chained replay: 6 events per order x 60 orders + markers = 366 events.
export function buildReplayEvents(duel) {
  const events = [];
  let prev = shortHash('genesis:' + duel.seed + ':' + duel.botA + ':' + duel.botB);
  const push = (type, label, data = {}) => {
    const hash = shortHash(prev + '|' + type + '|' + label + '|' + JSON.stringify(data));
    events.push({ n: events.length, type, label, data, prev, hash });
    prev = hash;
  };
  push('duel-start', `Seed ${duel.seed}: ${duel.botA} vs ${duel.botB}, 30 orders x2 legs`);
  for (const leg of duel.legs) {
    push('leg-start', `Leg ${leg.leg}: seat0=${leg.seatIds[0]} seat1=${leg.seatIds[1]}, capacity 24 each`);
    for (const r of leg.rounds) {
      push('order', `L${r.leg} #${r.index + 1} size ${r.size} ceiling ${r.ceiling} cost ${r.cost}`, { size: r.size, ceiling: r.ceiling });
      push('bid-seat0', `Seat0 sealed bid: ${r.bid0 ?? 'pass'}`, { bid: r.bid0 });
      push('bid-seat1', `Seat1 sealed bid: ${r.bid1 ?? 'pass'}`, { bid: r.bid1 });
      push('resolve', r.why, { winner: r.winner, profit: r.profit });
      push('capacity', `Capacity left ${r.capacity[0]} / ${r.capacity[1]}`, { capacity: r.capacity });
      push('score', `Running score ${r.score[0]} : ${r.score[1]}`, { score: r.score });
    }
    push('leg-end', `Leg ${leg.leg} ends ${leg.score[0]} : ${leg.score[1]}`);
  }
  push('duel-end', `Final ${duel.totalA} : ${duel.totalB} — ${duel.winner ?? 'draw'}`);
  return events;
}
export function verifyHashChain(events) {
  for (let i = 1; i < events.length; i++) if (events[i].prev !== events[i - 1].hash) return false;
  return events.length > 0;
}

# BotArena v5 — 20 bots, custom builder vs all 20 shared seeds, 380-duel Elo league + top-8 knockout, 366-event hash replay, heatmap, 306-check self-test

[![make.fun](https://img.shields.io/badge/make.fun-BotArena%20v5-ffb020)](https://make.fun/r/3p4skphc)

A replayable sealed-bid duel arena for autonomous bots. Static files, no build
step, no network: serve `game/` with any static HTTP server and open
`game/index.html` in desktop Chrome.

## Rules (exact)
30 delivery orders (size 1–5, ceiling 8–28). Each bot starts each leg with 24
capacity. Cost is 3 points/unit. A valid bid is an integer above cost, not
above the ceiling, with enough capacity. Lowest valid bid wins; **seat 0 wins
ties** (fixed). Winner spends capacity, earns bid − cost. No valid bid: the
order goes to nobody. Same orders played twice with seats swapped; higher
total wins, equal totals draw.

## What's inside
- **20 deterministic bots** (`game/src/bots.js`): Sprint, Marge, Taktik,
  Zufall-fix, Konter (opponent modelling), CounterPick, RiskAdaptive,
  CapacityGuard, CeilingHunter, SizeSniper, WhaleHunter, MarginLadder,
  EndgameRush, EarlyBank, Mirror, Undercutter, ValueDensity, Scarcity,
  Patient, ExpectedValue.
- **Arena**: pick bots + seed, play/pause/step order by order, bids, winner,
  capacity and running score visible; seed + log hash shown large.
- **Replay**: 366 hash-chained events (6 per order × 60 + markers) with
  scrubber, step and play; tampering breaks the chain.
- **League**: 380 duels (190 pairs × both seat orders), W/D/L, league points
  (3/1/0), Elo ladder, average score, profit-per-capacity efficiency,
  20×20 win-rate heatmap.
- **Knockout**: top-8 seeded bracket (1v8, 4v5, 2v7, 3v6) to a champion.
- **Custom builder**: 6 sliders + 5 presets, retested instantly vs all 20
  built-ins on shared seeds, seat-swapped (40 duels).
- **Version comparison**: v1 vs v2 against the same 6 opponents on the same
  seeds, with every changed order listed.
- **Developer page**: bot interface + JSON export/import of a full duel log
  (`exportDuelLogJson` / `importDuelLogJson`, hash-chain verified).
- **Self-test**: 306 real checks (`game/src/selftest.js`) over rules, bots,
  league, knockout, builder, comparison, replay and export/import.

## Bot interface
```js
// A bot is { id, name, bid(state) -> integer bid | null (pass) }
// state = { order, size, ceiling, cost, capacity, ordersLeft, index,
//           seat, leg, score, oppScore, history, rng }
```
Add a bot by pushing one object into `BOTS` in `game/src/bots.js`; league,
heatmap, builder and knockout pick it up automatically.

MIT licensed. Built for make.fun — https://make.fun/r/3p4skphc

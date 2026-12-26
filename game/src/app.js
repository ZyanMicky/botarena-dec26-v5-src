// BotArena v5 UI: arena / league / builder / knockout+replay / A-B / developer.
// Every screen is driven by the real engine in engine.js — no hard-coded results.
import { playDuel } from './engine.js';
import { BOTS, botById } from './bots.js';
import { runLeague, runKnockout } from './league.js';
import { PRESETS, makeCustomBot, testCustomBot, compareVersions } from './builder.js';
import { exportDuelLogJson, importDuelLogJson, BOT_INTERFACE_DOC } from './exportImportLog.js';
import { runSelfTest } from './selftest.js';

const $ = s => document.querySelector(s);
const league = runLeague();
const ko = runKnockout(league.standings);
const self = runSelfTest();
let tab = 'arena';
let duel = playDuel(botById('taktik'), botById('density'), 'arena-v5-42');
let step = 13, playing = null; // leg1 order 18 for the cover
let replayAt = 83;
let params = { ...PRESETS.Adaptive };
let builderTest = testCustomBot(makeCustomBot('Adaptive', params));
const cmp = compareVersions(makeCustomBot('v1 Balanced', PRESETS.Balanced), makeCustomBot('v2 Adaptive', PRESETS.Adaptive));
$('#counts').textContent = `20 bots · 380-duel Elo league · ${duel.events.length}-event hash replay · ${self.passed}/${self.checks}-check self-test`;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function botCard(bot, score, cap, bid, side) {
  return `<div class="bot ${side}"><div class="face">${side === 'right' ? '🤖' : '🦾'}</div>
  <h3>${esc(bot.name)}</h3><div class="tag">${esc(bot.tag)}</div><div class="small">${esc(bot.desc)}</div>
  <div class="score">${score} pts</div>
  <div class="small">SCORE</div><div class="bar"><i style="width:${Math.min(100, score * 1.4)}%"></i></div>
  <div class="small">CAPACITY ${cap}/24</div><div class="bar cap"><i style="width:${cap / 24 * 100}%"></i></div>
  <div class="bid">sealed bid: ${bid ?? 'PASS'}</div></div>`;
}
function heatmap() {
  const cells = [];
  for (const a of BOTS) for (const b of BOTS) {
    const v = league.matrix[a.id][b.id];
    const c = v === null ? '#222' : v >= 5 ? '#37e0a0' : v >= 3 ? '#7bd88a' : v >= 1 ? '#ffb020' : '#ff5d8f';
    cells.push(`<i style="background:${c}" title="${a.name} vs ${b.name}: ${v ?? '—'}"></i>`);
  }
  return `<div class="heat">${cells.join('')}</div><div class="small">20×20 win-rate matrix (league pts vs each rival, max 6) — green dominant, pink dominated</div>`;
}
function timeline() {
  const rounds = duel.legs.flatMap(l => l.rounds);
  return `<div class="timeline">${rounds.map((r, i) =>
    `<i class="${i === step ? 'cur' : r.winner === 0 ? 'w0' : r.winner === 1 ? 'w1' : ''}" style="height:${12 + r.size * 6}px"></i>`).join('')}</div>
  <div class="small">60-order replay timeline (2 legs × 30) · green seat0 · pink seat1 · amber current</div>`;
}
function arena() {
  const leg = duel.legs[step < 30 ? 0 : 1], r = leg.rounds[step % 30];
  const A = botById(duel.botA), B = botById(duel.botB);
  const seat0 = step < 30 ? A : B, seat1 = step < 30 ? B : A;
  const top5 = league.standings.slice(0, 5);
  return `<div class="vs">${botCard(seat0, r.score[0], r.capacity[0], r.bid0, 'left')}
  <div class="card order"><h2>ORDER <b>${r.index + 1}/30</b> · LEG ${leg.leg}/2</h2>
    <div class="big">size ${r.size} · ceiling ${r.ceiling}</div>
    <div>cost ${r.cost} (3/unit) · lowest valid bid wins · seat 0 wins ties</div>
    <p class="${r.winner >= 0 ? 'win' : 'lose'}" style="font-size:19px;font-weight:800;margin:10px 0">${esc(r.why)}</p>
    <div>
      <button id="prev">◀ step</button> <button id="play">${playing ? '⏸ pause' : '▶ play'}</button>
      <button id="next">step ▶</button></div>
    <div style="margin-top:8px"><select id="selA">${BOTS.map(b => `<option value="${b.id}" ${b.id === duel.botA ? 'selected' : ''}>${b.name}</option>`).join('')}</select>
    <select id="selB">${BOTS.map(b => `<option value="${b.id}" ${b.id === duel.botB ? 'selected' : ''}>${b.name}</option>`).join('')}</select>
    <input type="text" id="seed" value="${esc(duel.seed)}" size="12"> <button id="run">Run duel</button></div>
    <div class="small" style="margin-top:8px">Final (both legs): ${A.name} ${duel.totalA} : ${duel.totalB} ${B.name} — winner ${duel.winner ? botById(duel.winner).name : 'draw'}</div>
  </div>${botCard(seat1, r.score[1], r.capacity[1], r.bid1, 'right')}</div>
  <div class="grid" style="grid-template-columns:1.5fr 1fr 1fr;margin-top:12px">
    <div class="card"><div class="seedhash">SEED <span>${esc(duel.seed)}</span> · LOG HASH <span>${duel.logHash}</span></div>${timeline()}</div>
    <div class="card"><h2>Elo top 5 <b>/ 380 duels</b></h2><table>${top5.map(t => `<tr><td>#${t.rank} ${t.name}</td><td>${t.points}pt</td><td>Elo ${t.elo}</td></tr>`).join('')}</table>
    <div class="small">Knockout champion: <b style="color:#ffb020">${botById(ko.champion).name}</b> (top-8 bracket)</div></div>
    <div class="card"><h2>Win-rate <b>heatmap</b></h2>${heatmap()}</div>
  </div>`;
}
function leagueScreen() {
  const rows = league.standings.map(t => `<tr class="${t.rank <= 8 ? 'top' : ''}"><td>#${t.rank} ${t.name}</td><td>${t.w}W ${t.d}D ${t.l}L</td><td>${t.points}pt</td><td>Elo ${t.elo}</td><td>avg ${t.avgScore}</td><td>eff ${t.efficiency}</td></tr>`).join('');
  const eff = [...league.standings].sort((a, b) => b.efficiency - a.efficiency).slice(0, 8);
  return `<div class="grid" style="grid-template-columns:1.25fr 1fr">
  <div class="card"><h2>League — <b>380 duels</b> (190 pairs × both seat orders) · 3pt win / 1pt draw</h2>
  <table><tr><th>Bot</th><th>W/D/L</th><th>Pts</th><th>Elo</th><th>Avg score</th><th>Profit/cap</th></tr>${rows}</table></div>
  <div><div class="card"><h2>Win-rate <b>heatmap 20×20</b></h2>${heatmap()}</div>
  <div class="card" style="margin-top:12px"><h2>Profit efficiency <b>(pts per capacity)</b></h2>
  ${eff.map(t => `<div class="slider"><span>${t.name}</span><div class="bar"><i style="width:${t.efficiency * 28}%"></i></div><b>${t.efficiency}</b></div>`).join('')}
  <div class="small">Top 8 (highlighted) enter the knockout. Seed base league-v5, fully deterministic.</div></div></div></div>`;
}
function builderScreen() {
  const sliders = [['margin', 'Margin', 1, 10], ['aggression', 'Aggression', 0, 10], ['reserve', 'Capacity reserve', 0, 12],
    ['sizePref', 'Preferred size', 1, 5], ['risk', 'Risk chase', 0, 10], ['adapt', 'Opponent modelling', 0, 10]];
  return `<div class="grid" style="grid-template-columns:1fr 1.3fr">
  <div class="card"><h2>Custom-bot <b>builder</b></h2>
  <div>${Object.keys(PRESETS).map(n => `<button class="preset" data-p="${n}">${n}</button>`).join(' ')}</div>
  ${sliders.map(([k, label, lo, hi]) => `<div class="slider"><span>${label}</span>
    <input type="range" min="${lo}" max="${hi}" value="${params[k]}" data-k="${k}"><b id="v-${k}">${params[k]}</b></div>`).join('')}
  <div class="kpi"><div><b>${builderTest.wins}W ${builderTest.draws}D ${builderTest.losses}L</b>vs all 20</div>
  <div><b>${builderTest.duels}</b>seat-swapped duels</div><div><b>${builderTest.totalDiff > 0 ? '+' : ''}${builderTest.totalDiff}</b>total diff</div></div>
  <p class="small" style="margin-top:8px">Shared seeds builder-v5:&lt;rival&gt;, each rival twice with seats swapped. Sliders rebuild + retest instantly.</p></div>
  <div class="card"><h2>Custom bot vs <b>all 20 built-ins</b></h2>
  <table><tr><th>Rival</th><th>Mine</th><th>Theirs</th><th>Diff</th><th></th></tr>
  ${builderTest.rows.map(r => `<tr><td>${r.name}</td><td>${r.mine}</td><td>${r.theirs}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td><td class="${r.result === 'W' ? 'win' : r.result === 'L' ? 'lose' : ''}"><b>${r.result}</b></td></tr>`).join('')}</table></div></div>`;
}
function koScreen() {
  const ev = duel.events[replayAt];
  return `<div class="grid" style="grid-template-columns:1.35fr 1fr">
  <div class="card"><h2>Top-8 knockout <b>bracket</b></h2><div class="bracket">
  ${ko.rounds.map(rd => `<div><h2>${rd.name}</h2>${rd.matches.map(m =>
    `<div class="match">${botById(m.a).name} ${m.totalA} : ${m.totalB} ${botById(m.b).name}<br>→ <b>${botById(m.winner).name}</b></div>`).join('')}</div>`).join('')}
  </div><div class="champ">🏆 Champion: ${botById(ko.champion).name}</div>
  <h2 style="margin-top:10px">Version A/B <b>same opponents, same seeds</b></h2>
  <table><tr><th>Rival</th><th>v1</th><th>v2</th><th>Δ</th></tr>
  ${cmp.rows.map(r => `<tr><td>${r.opp}</td><td>${r.x}</td><td>${r.y}</td><td>${r.diff > 0 ? '+' : ''}${r.diff}</td></tr>`).join('')}
  <tr class="top"><td>Total vs ${cmp.opponents}</td><td>${cmp.totalX}</td><td>${cmp.totalY}</td><td>${cmp.totalY - cmp.totalX}</td></tr></table>
  <div class="small">${cmp.changed.length} orders changed winner/profit between versions (listed in full on A/B tab)</div></div>
  <div class="card"><h2>Replay — <b>${duel.events.length} hash-chained events</b></h2>
  <div class="seedhash" style="font-size:24px">SEED <span>${esc(duel.seed)}</span><br>HASH <span>${duel.logHash}</span></div>
  <input type="range" id="scrub" min="0" max="${duel.events.length - 1}" value="${replayAt}">
  <div><button id="rprev">◀ step</button> <button id="rplay">▶ play replay</button> <button id="rnext">step ▶</button>
  <b>event ${replayAt + 1}/${duel.events.length}</b></div>
  <p style="font-size:19px;font-weight:800;margin:10px 0">[${ev.type}] ${esc(ev.label)}</p>
  <p class="small">prev ${ev.prev}<br>hash ${ev.hash}<br>Chain verified in self-test; tampering breaks every later hash.</p>
  ${timeline()}
  <h2 style="margin-top:10px">Developer</h2><pre class="small" style="white-space:pre-wrap">${esc(BOT_INTERFACE_DOC)}</pre>
  <div class="small">JSON export/import of the full duel log on the Developer tab.</div></div></div>`;
}
function compareScreen() {
  return `<div class="card"><h2>Version comparison — <b>v1 Balanced vs v2 Adaptive</b>, same ${cmp.opponents} opponents, same seeds</h2>
  <div class="kpi"><div><b>${cmp.totalX}</b>v1 total</div><div><b>${cmp.totalY}</b>v2 total</div>
  <div><b>${cmp.changed.length}</b>changed orders</div></div>
  <table style="margin-top:10px"><tr><th>Rival</th><th>v1</th><th>v2</th><th>Rival vs v1</th><th>Rival vs v2</th><th>Δ</th></tr>
  ${cmp.rows.map(r => `<tr><td>${r.opp}</td><td>${r.x}</td><td>${r.y}</td><td>${r.oppVsX}</td><td>${r.oppVsY}</td><td>${r.diff}</td></tr>`).join('')}</table>
  <h2 style="margin-top:12px">Orders where the result changed (first 24 of ${cmp.changed.length})</h2>
  <table><tr><th>Rival</th><th>Leg</th><th>Order</th><th>Size</th><th>Ceiling</th><th>v1 bid</th><th>v2 bid</th></tr>
  ${cmp.changed.slice(0, 24).map(c => `<tr><td>${c.opp}</td><td>${c.leg}</td><td>${c.order}</td><td>${c.size}</td><td>${c.ceiling}</td><td>${c.xBid ?? 'pass'}</td><td>${c.yBid ?? 'pass'}</td></tr>`).join('')}</table></div>`;
}
function devScreen() {
  return `<div class="grid" style="grid-template-columns:1fr 1fr">
  <div class="card"><h2>Bot interface</h2><pre style="white-space:pre-wrap;font-size:14px">${esc(BOT_INTERFACE_DOC)}</pre>
  <p class="small">Add a bot: push {id,name,tag,desc,bid} into BOTS in src/bots.js — league, heatmap and builder pick it up automatically. Self-test: ${self.passed}/${self.checks} checks passed.</p></div>
  <div class="card"><h2>JSON export / import — full duel log</h2>
  <textarea id="log">${esc(exportDuelLogJson(duel).slice(0, 4000))}</textarea>
  <div><button id="exp">Export current duel</button> <button id="imp">Import + verify hash chain</button> <b id="impmsg"></b></div></div></div>`;
}
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#app').innerHTML = { arena, league: leagueScreen, builder: builderScreen, ko: koScreen, compare: compareScreen, dev: devScreen }[tab]();
  bind();
}
function bind() {
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  on('#prev', () => { step = Math.max(0, step - 1); render(); });
  on('#next', () => { step = Math.min(59, step + 1); render(); });
  on('#play', () => {
    if (playing) { clearInterval(playing); playing = null; }
    else playing = setInterval(() => { step = step >= 59 ? 0 : step + 1; if (tab === 'arena') render(); }, 700);
    render();
  });
  on('#run', () => { duel = playDuel(botById($('#selA').value), botById($('#selB').value), $('#seed').value || 'seed'); step = 0; render(); });
  on('#rprev', () => { replayAt = Math.max(0, replayAt - 1); render(); });
  on('#rnext', () => { replayAt = Math.min(duel.events.length - 1, replayAt + 1); render(); });
  on('#rplay', () => { const t = setInterval(() => { replayAt++; if (replayAt >= duel.events.length) { replayAt = 0; clearInterval(t); } if (tab === 'ko') render(); }, 120); });
  const scrub = $('#scrub'); if (scrub) scrub.oninput = e => { replayAt = +e.target.value; render(); };
  document.querySelectorAll('.preset').forEach(b => b.onclick = () => {
    params = { ...PRESETS[b.dataset.p] };
    builderTest = testCustomBot(makeCustomBot(b.dataset.p, params)); render();
  });
  document.querySelectorAll('input[data-k]').forEach(el => el.onchange = () => {
    params[el.dataset.k] = +el.value;
    builderTest = testCustomBot(makeCustomBot('Custom', params)); render();
  });
  on('#exp', () => { $('#log').value = exportDuelLogJson(duel); });
  on('#imp', () => {
    try { const log = importDuelLogJson($('#log').value); $('#impmsg').textContent = '✓ verified ' + log.logHash; }
    catch (e) { $('#impmsg').textContent = '✗ ' + e.message; }
  });
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
const shot = new URLSearchParams(location.search).get('shot');
if (shot) tab = { 1: 'arena', 2: 'league', 3: 'builder', 4: 'ko' }[shot] || 'arena';
render();

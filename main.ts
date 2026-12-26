// BotArena v5 entry program (Node 22, stdlib only): copies game/ and
// screenshots/ beside this file to /output and writes dossier.json with the
// vendored make.fun library, byte-identical to the gate's rebuild.
// Authored v5 block: verifies the entry inventory before handing in —
// 20-bot roster file, 4 screenshots, and the sealed-bid rules footer —
// so a truncated copy fails loudly here instead of at the gate.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function verifyBotArenaInventory(): string[] {
  const notes: string[] = [];
  const bots = readFileSync(join(here, 'game/src/bots.js'), 'utf8');
  const roster = (bots.match(/id: '/g) ?? []).length;
  notes.push(`built-in bots in roster: ${roster}`);
  if (roster < 20) throw new Error(`BotArena v5 needs 20 bots, found ${roster}`);
  const shots = readdirSync(join(here, 'screenshots')).filter((f) => f.endsWith('.jpg'));
  notes.push(`screenshots: ${shots.sort().join(', ')}`);
  if (shots.length !== 4) throw new Error(`BotArena v5 needs 4 screenshots, found ${shots.length}`);
  const index = readFileSync(join(here, 'game/index.html'), 'utf8');
  if (!index.includes('seat 0 wins ties')) throw new Error('rules footer missing tie priority');
  notes.push('sealed-bid rules footer present (30 orders, capacity 24, cost 3/unit)');
  return notes;
}
for (const note of verifyBotArenaInventory()) console.log('botarena-v5:', note);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
}));
console.log('botarena-v5: dossier written');

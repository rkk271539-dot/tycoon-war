/**
 * Headless Batch Simulator (GDD 5.11, 8.8):
 * Runs N games and verifies AI KPIs (wives growing independently, rival courting, tick speed).
 * Run with: node tools/simulate.mjs
 */

import { createNewWorld } from '../src/engine/world.js';
import { buildGameCommands } from '../src/engine/commandsInit.js';
import { stepDay } from '../src/engine/tick.js';
import { getActorNetWorth } from '../src/engine/economy/networth.js';
import { autoSettleMeeting } from '../src/engine/social/meetings.js';
import { createRng } from '../src/core/rng.js';
import { getBond } from '../src/engine/social/relations.js';

const GAMES = 25;
const MAX_DAYS = 300;
const cmds = buildGameCommands();

let wGrew = 0;
let vGrew = 0;
let rCourtedWife = 0;
let bankruptcies = 0;
let totalTicks = 0;

const t0 = Date.now();

for (let g = 0; g < GAMES; g++) {
  const archs = ['shark', 'heir', 'fox', 'banker', 'showman'];
  const s = createNewWorld({
    seed: `sim_${g}`,
    difficulty: 'normal',
    archetype: archs[g % archs.length]
  });
  const initW = getActorNetWorth(s, 'w');
  const initV = getActorNetWorth(s, 'v');
  const initBondRW = getBond(s, 'r', 'w');

  for (let d = 0; d < MAX_DAYS && !s.over; d++) {
    if (s.meeting) {
      autoSettleMeeting(s, createRng(s));
      s.meeting = null;
    }
    stepDay(s, cmds);
    totalTicks++;
  }

  const endW = getActorNetWorth(s, 'w');
  const endV = getActorNetWorth(s, 'v');
  const endR = getActorNetWorth(s, 'r');

  if (endW > initW) wGrew++;
  if (endV > initV) vGrew++;
  if (endW <= 0 || endV <= 0 || endR <= 0) bankruptcies++;
  if (getBond(s, 'r', 'w') > initBondRW + 3 || s.log.some((l) => l.msg.includes('→ Meera'))) {
    rCourtedWife++;
  }
}

const ms = Date.now() - t0;
console.log(`Simulated ${GAMES} games (${totalTicks} ticks) in ${ms}ms (${(ms / totalTicks).toFixed(2)} ms/tick)`);
console.log(`Your Wife (Meera) grew net worth: ${wGrew}/${GAMES} (${((wGrew / GAMES) * 100).toFixed(0)}%)`);
console.log(`Rival Wife (Priya) grew net worth: ${vGrew}/${GAMES} (${((vGrew / GAMES) * 100).toFixed(0)}%)`);
console.log(`Rival built relationship w/ opposing wife: ${rCourtedWife}/${GAMES} (${((rCourtedWife / GAMES) * 100).toFixed(0)}%)`);
console.log(`AI bankruptcies: ${bankruptcies}/${GAMES}`);

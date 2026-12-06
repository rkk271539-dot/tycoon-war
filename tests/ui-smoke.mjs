/**
 * UI Screens Smoke Test: imports and renders every screen & setup page against live state
 * to catch any import typos, missing exports, or template exceptions.
 */

import assert from 'node:assert/strict';
import { createNewWorld } from '../src/engine/world.js';
import { buildGameCommands } from '../src/engine/commandsInit.js';
import { stepDay } from '../src/engine/tick.js';
import { createDefaultSetup, renderSetupScreen } from '../src/ui/screens/setup.js';
import { renderHomeScreen } from '../src/ui/screens/home.js';
import { renderMarketsScreen } from '../src/ui/screens/markets.js';
import { renderBusinessScreen } from '../src/ui/screens/business.js';
import { renderStartupsScreen } from '../src/ui/screens/startups.js';
import { renderCreditScreen } from '../src/ui/screens/credit.js';
import { renderPeopleScreen } from '../src/ui/screens/people.js';
import { renderMapScreen } from '../src/ui/screens/map.js';
import { renderIntelScreen } from '../src/ui/screens/intel.js';
import { renderRivalsScreen } from '../src/ui/screens/rivals.js';
import { renderAlliancesScreen } from '../src/ui/screens/alliances.js';
import { renderCalendarScreen } from '../src/ui/screens/calendar.js';
import { renderReportsScreen } from '../src/ui/screens/reports.js';
import { renderSettingsScreen } from '../src/ui/screens/settings.js';

const setup = createDefaultSetup();
const setupHtml = renderSetupScreen(setup);
assert.ok(setupHtml.includes('LAUNCH DYNASTY'));
assert.ok(setupHtml.includes('data-upload-photo="p"'));
assert.ok(setupHtml.includes('data-upload-photo="w"'));
assert.ok(setupHtml.includes('data-upload-photo="r"'));
assert.ok(setupHtml.includes('data-upload-photo="v"'));

const state = createNewWorld(setup);
const cmds = buildGameCommands();
for (let i = 0; i < 15; i++) stepDay(state, cmds);

const ui = {
  marketTab: 'stocks',
  marketSector: 'ALL',
  stockQty: 10,
  peopleTab: 'core',
  selectedPerson: 'w',
  npcTierFilter: 'ALL',
  auctionId: state.auctions[0]?.id || 0,
  showInspector: true
};

const screens = [
  ['home', renderHomeScreen(state)],
  ['markets:stocks', renderMarketsScreen(state, { ...ui, marketTab: 'stocks' })],
  ['markets:funds', renderMarketsScreen(state, { ...ui, marketTab: 'funds' })],
  ['markets:bonds', renderMarketsScreen(state, { ...ui, marketTab: 'bonds' })],
  ['markets:commodities', renderMarketsScreen(state, { ...ui, marketTab: 'commodities' })],
  ['markets:estate', renderMarketsScreen(state, { ...ui, marketTab: 'estate' })],
  ['business', renderBusinessScreen(state, ui)],
  ['startups', renderStartupsScreen(state)],
  ['credit', renderCreditScreen(state)],
  ['people:core', renderPeopleScreen(state, { ...ui, peopleTab: 'core' })],
  ['people:npcs', renderPeopleScreen(state, { ...ui, peopleTab: 'npcs' })],
  ['people:graph', renderPeopleScreen(state, { ...ui, peopleTab: 'graph' })],
  ['map', renderMapScreen(state)],
  ['intel', renderIntelScreen(state, ui)],
  ['rivals', renderRivalsScreen(state)],
  ['alliances', renderAlliancesScreen(state)],
  ['calendar', renderCalendarScreen(state)],
  ['reports', renderReportsScreen(state)],
  ['settings', renderSettingsScreen(state)]
];

for (const [name, html] of screens) {
  assert.ok(typeof html === 'string' && html.length > 100, `Screen ${name} rendered properly`);
  assert.ok(!html.includes('undefined') && !html.includes('NaN'), `Screen ${name} has no undefined/NaN`);
}

console.log(`UI Smoke Test: ${screens.length + 1} screens rendered cleanly with 0 errors and 0 NaNs/undefined!`);

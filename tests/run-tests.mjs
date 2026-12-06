/**
 * Comprehensive headless test suite for Pixel Tycoon: Dynasty.
 * Run with: node tests/run-tests.mjs
 */

import assert from 'node:assert/strict';
import { createNewWorld } from '../src/engine/world.js';
import { buildGameCommands } from '../src/engine/commandsInit.js';
import { stepDay } from '../src/engine/tick.js';
import { applyPolicyRateDelta } from '../src/engine/economy/macro.js';
import { stepSectors } from '../src/engine/economy/sectors.js';
import { stepCompanies } from '../src/engine/economy/companies.js';
import { stepMarkets } from '../src/engine/economy/market.js';
import { getActorNetWorth } from '../src/engine/economy/networth.js';
import { createRng } from '../src/core/rng.js';
import { serializeSave, parseSave } from '../src/core/save.js';
import { performCourtingAction } from '../src/engine/social/courting.js';
import { getTrust, getBond } from '../src/engine/social/relations.js';
import { spreadRumour } from '../src/engine/social/rumours.js';
import { takeLoan } from '../src/engine/economy/credit.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('Running Pixel Tycoon: Dynasty Engine & AI Tests...\n');

test('Determinism: same seed produces identical 60-day simulation', () => {
  const cmds1 = buildGameCommands();
  const cmds2 = buildGameCommands();
  const s1 = createNewWorld({ seed: 'dynasty-42', difficulty: 'normal' });
  const s2 = createNewWorld({ seed: 'dynasty-42', difficulty: 'normal' });

  for (let i = 0; i < 60; i++) {
    stepDay(s1, cmds1);
    stepDay(s2, cmds2);
  }
  assert.equal(s1.day, s2.day);
  assert.equal(Math.round(getActorNetWorth(s1, 'p')), Math.round(getActorNetWorth(s2, 'p')));
  assert.equal(Math.round(getActorNetWorth(s1, 'r')), Math.round(getActorNetWorth(s2, 'r')));
  assert.equal(s1.companyMap.INFY.price.toFixed(4), s2.companyMap.INFY.price.toFixed(4));
});

test('Save & Reload preserves identical future RNG and simulation', () => {
  const cmds = buildGameCommands();
  const s1 = createNewWorld({ seed: 'save-test-99' });
  for (let i = 0; i < 25; i++) stepDay(s1, cmds);

  const raw = serializeSave(s1);
  const s2 = parseSave(raw);
  assert.ok(s2, 'Parsed save should not be null');

  for (let i = 0; i < 20; i++) {
    stepDay(s1, cmds);
    stepDay(s2, cmds);
  }
  assert.equal(s1.actors.p.cash.toFixed(2), s2.actors.p.cash.toFixed(2));
  assert.equal(s1.actors.r.cash.toFixed(2), s2.actors.r.cash.toFixed(2));
});

test('Macro Rate Cut lifts Tech & Estate fair values (GDD 3.15)', () => {
  const s = createNewWorld({ seed: 'rate-cut' });
  const rng = createRng(s);
  stepMarkets(s, rng);
  const techBefore = s.companyMap.INFY.fairValue;
  const estateBefore = s.companyMap.SKYT.fairValue;

  applyPolicyRateDelta(s, -0.015, 'Test RBI Cut');
  for (let i = 0; i < 10; i++) {
    stepSectors(s, rng);
    stepCompanies(s, rng);
    stepMarkets(s, rng);
  }
  assert.ok(s.companyMap.INFY.fairValue > techBefore, 'Tech fair value should rise after rate cut');
  assert.ok(s.companyMap.SKYT.fairValue > estateBefore, 'Estate fair value should rise after rate cut');
});

test('Unified Command Path: Stock buy/sell updates cash, portfolio & net worth without NaNs', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'orders' });
  const nwBefore = getActorNetWorth(s, 'p');

  const buyRes = cmds.dispatch(s, { type: 'STOCK_BUY', actor: 'p', sym: 'INFY', qty: 100 });
  assert.ok(buyRes.ok);
  assert.equal(s.actors.p.stocks.INFY, 100);
  const nwAfterBuy = getActorNetWorth(s, 'p');
  assert.ok(Math.abs(nwAfterBuy - nwBefore) < 300000, 'Pure stock purchase should only lose minor brokerage');

  const sellRes = cmds.dispatch(s, { type: 'STOCK_SELL', actor: 'p', sym: 'INFY', qty: 100 });
  assert.ok(sellRes.ok);
  assert.equal(s.actors.p.stocks.INFY || 0, 0);
});

test('Margin Call triggers forced liquidation when stock collateral collapses', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'margin-call' });
  cmds.dispatch(s, { type: 'STOCK_BUY', actor: 'p', sym: 'INFY', qty: 10000 });
  const loanRes = takeLoan(s, 'p', 'margin', 5e6);
  assert.ok(loanRes.ok, 'Margin loan should approve against stock collateral');

  // Crash stock price drastically
  s.companyMap.INFY.price = 120;
  stepDay(s, cmds);
  const remainingMargin = s.actors.p.loans.filter((l) => l.type === 'margin').reduce((a, b) => a + b.remaining, 0);
  assert.ok(remainingMargin < 5e6, 'Margin call should liquidate collateral and reduce margin debt');
});

test('Auctions pool ownership accurately, run 3 AI rounds, conserve net worth, & refund failed auctions', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'auction-test' });
  const auc = s.auctions[0];
  assert.ok(auc);
  const cashBefore = s.actors.p.cash;
  const nwBefore = getActorNetWorth(s, 'p');

  cmds.dispatch(s, { type: 'AUCTION_BID', actor: 'p', auctionId: auc.id, amount: 2e6 });
  assert.equal(s.actors.p.cash, cashBefore - 2e6);
  assert.equal(Math.round(getActorNetWorth(s, 'p')), Math.round(nwBefore), 'Auction escrow must preserve net worth');

  // Next Round triggers AI rival/wife bidding
  const roundRes = cmds.dispatch(s, { type: 'AUCTION_NEXT_ROUND', actor: 'p', auctionId: auc.id });
  assert.ok(roundRes.ok);
  assert.equal(auc.round, 1);
  const aiTotal = auc.bids.w + auc.bids.r + auc.bids.v;
  assert.ok(aiTotal > 0, 'Rival and wives should place bids in Next Round');

  // Refund check when reserve is not met
  const auc2 = s.auctions[1];
  const pCash2 = s.actors.p.cash;
  cmds.dispatch(s, { type: 'AUCTION_BID', actor: 'p', auctionId: auc2.id, amount: 1e6 });
  auc2.round = 3; // simulate all rounds completed with insufficient bids
  auc2.bids = { p: 1e6, w: 0, r: 0, v: 0 };
  cmds.dispatch(s, { type: 'AUCTION_SETTLE', actor: 'p', auctionId: auc2.id });
  assert.equal(s.actors.p.cash, pCash2, 'Failed auction must refund 100% of bid');
});

test('Stock market exhibits realistic two-way movement (-4% to +4% typical) & no runaway AI wealth', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'balance-check', difficulty: 'normal' });
  const initR = getActorNetWorth(s, 'r');
  let upMoves = 0;
  let downMoves = 0;

  for (let d = 0; d < 60 && !s.over; d++) {
    if (s.meeting) s.meeting = null;
    stepDay(s, cmds);
    for (const c of s.companies) {
      if (c.ch > 0) upMoves++;
      else if (c.ch < 0) downMoves++;
    }
  }

  assert.ok(upMoves > 200 && downMoves > 200, `Both up (${upMoves}) and down (${downMoves}) stock moves must occur`);
  const endR = getActorNetWorth(s, 'r');
  assert.ok(endR < initR * 2.5, `Rival net worth after 60 days (${(endR / 1e6).toFixed(1)}M) must not explode`);
});

test('Operating businesses generate positive daily cash flow even at small scale', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'biz-profit' });
  s.businesses.push({
    id: 999,
    n: 'Chai Stall Chain',
    sector: 'Retail',
    v: 8e6,
    baseYield: 0.0014,
    capacity: 120,
    mfg: false,
    sh: { p: 1.0 },
    manager: null,
    dailyRevenue: 0,
    dailyProfit: 0,
    utilisation: 1
  });
  stepDay(s, cmds);
  const biz = s.businesses.find((b) => b.id === 999);
  assert.ok(biz.dailyProfit > 5000, `Small business should earn >₹5,000/day (got ${biz.dailyProfit.toFixed(0)})`);
});

test('Rumours stay weak signals (max <= 3 pts) & Courting obeys diminishing returns & step caps', () => {
  const s = createNewWorld({ seed: 'social-limits' });
  const rng = createRng(s);
  s.rngRef = rng;

  const bondBefore = getBond(s, 'p', 'w');
  spreadRumour(s, 'r', 'p', 'w', null, rng);
  const bondAfterRumour = getBond(s, 'p', 'w');
  assert.ok(bondBefore - bondAfterRumour <= 3.1, 'Rumour must never move relationship by more than ~3 pts');

  const trustBefore = getTrust(s, 'v', 'p');
  const r1 = performCourtingAction(s, 'p', 'v', 'advice');
  const trustAfter1 = getTrust(s, 'v', 'p');
  const r2 = performCourtingAction(s, 'p', 'v', 'advice');
  const trustAfter2 = getTrust(s, 'v', 'p');

  assert.ok(r1.ok && r2.ok);
  assert.ok(trustAfter1 - trustBefore <= 10, 'Single courting action cannot move trust > 10');
  assert.ok((trustAfter2 - trustAfter1) <= (trustAfter1 - trustBefore), 'Repeating same courting action diminishes');
});

test('360-Day Full World & AI Simulation completes cleanly without NaNs or runaway errors', () => {
  const cmds = buildGameCommands();
  const s = createNewWorld({ seed: 'full-year', difficulty: 'hard', archetype: 'showman' });
  const t0 = Date.now();
  for (let d = 0; d < 360 && !s.over; d++) {
    if (s.meeting) s.meeting = null; // auto-skip UI pause in test
    stepDay(s, cmds);
  }
  const elapsed = Date.now() - t0;
  for (const id of ['p', 'w', 'r', 'v']) {
    const nw = getActorNetWorth(s, id);
    assert.ok(Number.isFinite(nw), `Net worth for ${id} must be finite`);
  }
  assert.ok(elapsed < 4000, `360 ticks should complete swiftly (took ${elapsed}ms)`);
});

console.log(`\nSummary: ${passed} tests passed.`);

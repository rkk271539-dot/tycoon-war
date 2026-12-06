/**
 * Layer 4: Market Price Formation, Order Depth, Mutual Funds & Commodities (GDD 3.7, 3.8).
 */

import { clamp } from '../../util/math.js';
import { SECTORS } from '../../data/sectors.js';
import { FUNDS_DATA } from '../../data/companies.js';

export function computeFairValue(company, macro, sectorState) {
  const secSpec = SECTORS[company.sector];
  const basePE = secSpec ? secSpec.basePE : 16;
  const riskPremium = 0.055 - macro.mood * 0.022 + (1 - company.quality) * 0.025;
  const requiredReturn = Math.max(0.05, macro.rate + riskPremium);
  const cappedGrowth = Math.min(company.growth * 0.65, requiredReturn - 0.022);
  const demandBoost = sectorState ? clamp(sectorState.demand, 0.7, 1.45) : 1;

  // Blend Gordon growth fair value with sector P/E valuation
  const gordon = (company.expectedEps * demandBoost) / Math.max(0.022, requiredReturn - cappedGrowth);
  const peVal = company.expectedEps * demandBoost * basePE * (0.065 / Math.max(0.035, macro.rate));
  return Math.max(10, gordon * 0.6 + peVal * 0.4);
}

export function createInitialFunds(companies) {
  return FUNDS_DATA.map((f) => ({
    ...f,
    nav: 100,
    ch: 0,
    history: [100]
  }));
}

export function stepMarkets(state, rng) {
  const m = state.macro;

  for (const c of state.companies) {
    const sec = state.sectors[c.sector];
    c.fairValue = computeFairValue(c, m, sec);
    c.prevPrice = c.price;

    // Sentiment amplifies deviations from fair value slightly
    const moodTarget = c.fairValue * (1 + m.mood * 0.10);
    const gap = (moodTarget - c.price) / Math.max(1, c.price);
    const fairPull = clamp(gap * 0.025, -0.012, 0.012);

    // Order imbalance impact from today's trades (realistic depth dampening)
    const flow = state.orderFlow[c.sym] || 0;
    const flowImpact = clamp(flow / Math.max(6e6, c.depth * 2) * 0.012, -0.015, 0.015);
    state.orderFlow[c.sym] = 0;

    // News impact decays each day
    const newsPush = clamp(c.newsImpact, -0.10, 0.10);
    c.newsImpact *= 0.45;

    // Symmetric two-way daily volatility (-4% to +4% range)
    const triNoise = (rng() + rng() - 1) * 0.042;
    const secPush = ((sec?.momentum || 0) * 0.002);
    const maxMove = Math.abs(newsPush) > 0.02 ? 0.10 : 0.048;
    const totalPct = clamp(fairPull + flowImpact + newsPush + secPush + triNoise, -maxMove, maxMove);

    c.price = Math.max(8, c.price * (1 + totalPct));
    c.ch = ((c.price - c.prevPrice) / c.prevPrice) * 100;
    c.trend = c.trend * 0.72 + c.ch * 0.28;

    c.history.push(c.price);
    if (c.history.length > 90) c.history.shift();
  }

  // Update Mutual / Index Fund NAVs based on constituent company daily returns
  for (const fund of state.funds) {
    const members = fund.sectors
      ? state.companies.filter((c) => fund.sectors.includes(c.sector))
      : state.companies;
    const avgCh = members.length
      ? members.reduce((s, c) => s + c.ch, 0) / members.length
      : 0;
    const feeDaily = (fund.expenseRatio / 360) * 100;
    const netCh = avgCh - feeDaily;
    fund.ch = netCh;
    fund.nav = Math.max(10, fund.nav * (1 + netCh / 100));
    fund.history.push(fund.nav);
    if (fund.history.length > 90) fund.history.shift();
  }
}

export function buyStock(state, actorId, sym, qty) {
  const actor = state.actors[actorId];
  const comp = state.companyMap[sym];
  if (!actor || !comp || qty <= 0) return { ok: false, error: 'Invalid stock order' };
  const cost = comp.price * qty * 1.001; // 0.1% brokerage
  if (actor.cash < cost) return { ok: false, error: 'Not enough cash' };
  actor.cash -= cost;
  actor.stocks[sym] = (actor.stocks[sym] || 0) + qty;
  state.orderFlow[sym] = (state.orderFlow[sym] || 0) + cost;
  return { ok: true, cost };
}

export function sellStock(state, actorId, sym, qty) {
  const actor = state.actors[actorId];
  const comp = state.companyMap[sym];
  const held = actor?.stocks[sym] || 0;
  const sellQty = Math.min(held, qty);
  if (!actor || !comp || sellQty <= 0) return { ok: false, error: 'No shares to sell' };
  const proceeds = comp.price * sellQty * 0.999;
  actor.cash += proceeds;
  actor.stocks[sym] -= sellQty;
  if (actor.stocks[sym] <= 0) delete actor.stocks[sym];
  state.orderFlow[sym] = (state.orderFlow[sym] || 0) - proceeds;
  return { ok: true, proceeds, qty: sellQty };
}

export function buyFund(state, actorId, fundId, amount) {
  const actor = state.actors[actorId];
  const fund = state.funds.find((f) => f.id === fundId);
  if (!actor || !fund || amount <= 0) return { ok: false, error: 'Invalid fund' };
  if (actor.cash < amount) return { ok: false, error: 'Not enough cash' };
  const units = amount / fund.nav;
  actor.cash -= amount;
  actor.funds[fundId] = (actor.funds[fundId] || 0) + units;
  return { ok: true, units };
}

export function sellFund(state, actorId, fundId, fraction = 1) {
  const actor = state.actors[actorId];
  const fund = state.funds.find((f) => f.id === fundId);
  const units = actor?.funds[fundId] || 0;
  if (!actor || !fund || units <= 0) return { ok: false, error: 'No fund units held' };
  const sellUnits = units * clamp(fraction, 0, 1);
  const proceeds = sellUnits * fund.nav;
  actor.cash += proceeds;
  actor.funds[fundId] -= sellUnits;
  if (actor.funds[fundId] < 0.0001) delete actor.funds[fundId];
  return { ok: true, proceeds };
}

export function buyCommodity(state, actorId, commId, amount) {
  const actor = state.actors[actorId];
  const comm = state.macro.commodities[commId];
  if (!actor || !comm || amount <= 0) return { ok: false, error: 'Invalid commodity' };
  if (actor.cash < amount) return { ok: false, error: 'Not enough cash' };
  const units = amount / comm.price;
  actor.cash -= amount;
  actor.commodities[commId] = (actor.commodities[commId] || 0) + units;
  return { ok: true, units };
}

export function sellCommodity(state, actorId, commId, fraction = 1) {
  const actor = state.actors[actorId];
  const comm = state.macro.commodities[commId];
  const units = actor?.commodities[commId] || 0;
  if (!actor || !comm || units <= 0) return { ok: false, error: 'Nothing to sell' };
  const sellUnits = units * clamp(fraction, 0, 1);
  const proceeds = sellUnits * comm.price * 0.998;
  actor.cash += proceeds;
  actor.commodities[commId] -= sellUnits;
  if (actor.commodities[commId] < 0.0001) delete actor.commodities[commId];
  return { ok: true, proceeds };
}

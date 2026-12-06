/**
 * Net Worth Calculation with GDD 3.14 Valuation Haircuts.
 */

export function getStockPortfolioValue(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  let total = 0;
  for (const [sym, qty] of Object.entries(actor.stocks)) {
    const c = state.companyMap[sym];
    if (c) total += qty * c.price;
  }
  return total;
}

export function getFundPortfolioValue(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  let total = 0;
  for (const [fid, units] of Object.entries(actor.funds)) {
    const f = state.funds.find((x) => x.id === fid);
    if (f) total += units * f.nav;
  }
  return total;
}

export function getBondPortfolioValue(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  let total = 0;
  for (const h of actor.bonds) {
    const b = state.bonds.find((x) => x.id === h.bondId);
    if (b) total += h.qty * b.price;
  }
  return total;
}

export function getCommodityValue(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  let total = 0;
  for (const [cid, units] of Object.entries(actor.commodities || {})) {
    const c = state.macro.commodities[cid];
    if (c) total += units * c.price;
  }
  return total;
}

export function getFDValue(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  return actor.fds.reduce((s, fd) => {
    const elapsed = Math.max(0, state.day - fd.startDay);
    const frac = Math.min(1, elapsed / (fd.term || 100));
    return s + fd.amt * (1 + fd.rate * (fd.term / 360) * frac);
  }, 0);
}

export function getRealEstateValue(state, actorId, propertyOnly = false) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  return actor.assets.reduce((s, a) => {
    if (propertyOnly && a.type !== 'property') return s;
    const haircut = a.type === 'property' ? 0.95 : 0.90;
    return s + a.value * haircut;
  }, 0);
}

export function getPrivateBusinessValue(state, actorId) {
  let total = 0;
  for (const b of state.businesses) {
    const sh = b.sh[actorId] || 0;
    if (sh > 0) total += sh * b.v * 0.80; // 20% illiquidity haircut
  }
  return total;
}

export function getStartupStakeValue(state, actorId) {
  let total = 0;
  for (const st of state.startups) {
    if (st.status === 'failed' || st.status === 'exited') continue;
    const sh = st.capTable[actorId] || 0;
    if (sh > 0) total += sh * st.valuation * 0.70;
  }
  if (state.wifePitch?.inv[actorId]) total += state.wifePitch.inv[actorId];
  for (const v of state.wifeVentures) {
    if (v.inv[actorId]) total += v.inv[actorId];
  }
  return total;
}

export function getTotalDebt(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  return actor.loans.reduce((s, l) => s + l.remaining, 0);
}

export function getAuctionEscrowValue(state, actorId) {
  return (state.auctions || []).reduce((s, u) => s + (u.bids?.[actorId] || 0), 0);
}

export function getStandaloneNetWorth(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  const rawVal = (actor.raw || 0) * 10000;
  return (
    actor.cash +
    getAuctionEscrowValue(state, actorId) +
    getFDValue(state, actorId) +
    getStockPortfolioValue(state, actorId) +
    getFundPortfolioValue(state, actorId) +
    getBondPortfolioValue(state, actorId) +
    getCommodityValue(state, actorId) +
    getRealEstateValue(state, actorId, false) +
    getPrivateBusinessValue(state, actorId) +
    getStartupStakeValue(state, actorId) +
    rawVal -
    getTotalDebt(state, actorId)
  );
}

export function getActorNetWorth(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor) return 0;
  let total = getStandaloneNetWorth(state, actorId);
  for (const st of actor.stakes || []) {
    const targetStandalone = Math.max(1e6, getStandaloneNetWorth(state, st.to));
    total += (st.amt * targetStandalone) / Math.max(1e6, st.base);
  }
  return total;
}

export function getNetWorthBreakdown(state, actorId) {
  const actor = state.actors[actorId];
  const stocks = getStockPortfolioValue(state, actorId);
  const funds = getFundPortfolioValue(state, actorId);
  const bonds = getBondPortfolioValue(state, actorId);
  const commodities = getCommodityValue(state, actorId);
  const fds = getFDValue(state, actorId);
  const realEstate = getRealEstateValue(state, actorId, false);
  const businesses = getPrivateBusinessValue(state, actorId);
  const startups = getStartupStakeValue(state, actorId);
  const debt = getTotalDebt(state, actorId);
  const escrow = getAuctionEscrowValue(state, actorId);
  const stakes = (actor.stakes || []).reduce((s, k) => {
    const tVal = Math.max(1e6, getStandaloneNetWorth(state, k.to));
    return s + (k.amt * tVal) / Math.max(1e6, k.base);
  }, 0);
  return {
    cash: actor.cash,
    escrow,
    fds,
    stocks,
    funds,
    bonds,
    commodities,
    realEstate,
    businesses,
    startups,
    stakes,
    debt,
    total: getActorNetWorth(state, actorId)
  };
}

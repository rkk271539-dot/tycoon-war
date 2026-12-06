/**
 * Business Pooled Auctions (GDD 6.1):
 * 7-day open window, due diligence, pooled shares, reserve refund, 90% squeeze-out.
 */

import { CORE_IDS } from '../../core/config.js';
import { formatMoney, formatPct } from '../../util/format.js';

export function listNextBusiness(state, rng, events) {
  if (!state.bizPool.length || state.auctions.length >= 3) return null;
  const idx = Math.floor(rng() * state.bizPool.length);
  const spec = state.bizPool.splice(idx, 1)[0];
  const auction = {
    id: ++state.uid,
    spec,
    startDay: state.day,
    expDay: state.day + 7,
    round: 0,
    bids: { p: 0, w: 0, r: 0, v: 0 },
    diligenceBy: {},
    hiddenQuality: 0.65 + rng() * 0.35
  };
  state.auctions.push(auction);
  events?.emit('news', {
    day: state.day,
    tag: 'P',
    priority: 'important',
    msg: `Business auction listed: ${spec.name} [${spec.sector}] (Reserve ${formatMoney(spec.reserve)})`
  });
  return auction;
}

export function placeAuctionBid(state, actorId, auctionId, amount) {
  const actor = state.actors[actorId];
  const U = state.auctions.find((a) => a.id === auctionId);
  if (!actor || !U || amount <= 0) return { ok: false, error: 'Invalid auction bid' };
  if (actor.cash < amount) return { ok: false, error: 'Not enough cash' };

  actor.cash -= amount;
  U.bids[actorId] = (U.bids[actorId] || 0) + amount;
  return { ok: true, totalBid: U.bids[actorId] };
}

export function runAuctionDueDiligence(state, actorId, auctionId) {
  const actor = state.actors[actorId];
  const U = state.auctions.find((a) => a.id === auctionId);
  if (!actor || !U) return { ok: false, error: 'Auction not found' };
  if (U.diligenceBy[actorId]) return { ok: false, error: 'Already inspected' };
  if (actor.cash < 3e5) return { ok: false, error: 'Needs ₹300K for diligence' };
  actor.cash -= 3e5;
  U.diligenceBy[actorId] = true;
  return { ok: true, quality: U.hiddenQuality };
}

export function consolidateControl(state, biz) {
  for (const k of Object.keys(biz.sh)) {
    const share = biz.sh[k];
    if (share >= 0.90 && share < 0.999) {
      const others = Object.keys(biz.sh).filter((x) => x !== k);
      const buyoutCost = others.reduce((t, x) => t + biz.sh[x] * biz.v, 0);
      if (state.actors[k] && state.actors[k].cash >= buyoutCost) {
        for (const x of others) {
          state.actors[x].cash += biz.sh[x] * biz.v;
        }
        state.actors[k].cash -= buyoutCost;
        biz.sh = { [k]: 1.0 };
        state.log.unshift({
          day: state.day,
          tag: k.toUpperCase(),
          priority: 'info',
          msg: `SQUEEZE-OUT (90%+): ${state.actors[k].name} acquired 100% of ${biz.n}`
        });
      }
      return;
    }
  }
}

export function settleAuction(state, auctionId, events) {
  const U = state.auctions.find((a) => a.id === auctionId);
  if (!U) return { ok: false };
  state.auctions = state.auctions.filter((a) => a.id !== auctionId);

  const reserve = U.spec.reserve;
  const sorted = [...CORE_IDS].sort((a, b) => U.bids[b] - U.bids[a]);
  const topBidder = sorted[0];
  const secondBid = U.bids[sorted[1]] || 0;
  const total = CORE_IDS.reduce((s, k) => s + U.bids[k], 0);

  // Full solo buyout if one bidder alone met reserve
  if (U.bids[topBidder] >= reserve) {
    const price = Math.min(U.bids[topBidder], Math.max(reserve, secondBid));
    for (const k of CORE_IDS) {
      state.actors[k].cash += U.bids[k] - (k === topBidder ? price : 0);
    }
    const biz = {
      id: ++state.uid,
      n: U.spec.name,
      sector: U.spec.sector,
      v: price,
      capacity: U.spec.capacity,
      mfg: U.spec.mfg,
      sh: { [topBidder]: 1.0 },
      manager: null,
      dailyRevenue: 0,
      dailyProfit: 0,
      utilisation: 1
    };
    state.businesses.push(biz);
    events?.emit('news', {
      day: state.day,
      tag: 'P',
      priority: 'important',
      msg: `${state.actors[topBidder].name} paid ${formatMoney(price)} for 100% of ${U.spec.name}. Other bids refunded.`
    });
    return { ok: true, winner: topBidder, biz };
  }

  // Reserve not met -> refund all
  if (total < reserve) {
    for (const k of CORE_IDS) {
      state.actors[k].cash += U.bids[k];
    }
    state.bizPool.push(U.spec);
    events?.emit('news', {
      day: state.day,
      tag: 'P',
      priority: 'info',
      msg: `Auction failed for ${U.spec.name}: raised ${formatMoney(total)} vs ${formatMoney(reserve)} reserve. Refunded.`
    });
    return { ok: true, failed: true };
  }

  // Pooled ownership
  const sh = {};
  for (const k of CORE_IDS) {
    if (U.bids[k] > 0) sh[k] = U.bids[k] / total;
  }
  const biz = {
    id: ++state.uid,
    n: U.spec.name,
    sector: U.spec.sector,
    v: total,
    capacity: U.spec.capacity,
    mfg: U.spec.mfg,
    sh,
    manager: null,
    dailyRevenue: 0,
    dailyProfit: 0,
    utilisation: 1
  };
  state.businesses.push(biz);
  consolidateControl(state, biz);
  const splitStr = Object.keys(sh)
    .map((k) => `${state.actors[k].name.split(' ')[0]} ${formatPct(sh[k])}`)
    .join(', ');
  events?.emit('news', {
    day: state.day,
    tag: 'P',
    priority: 'important',
    msg: `${U.spec.name} sold (Pooled): ${splitStr}`
  });
  return { ok: true, biz };
}

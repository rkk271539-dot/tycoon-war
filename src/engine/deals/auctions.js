/**
 * Business Pooled Auctions (GDD 6.1):
 * 3-Round bidding (matching v1 flow), 7-day open window, due diligence,
 * pooled shares, reserve refund, 90% squeeze-out.
 */

import { CORE_IDS, AI_CORE_IDS } from '../../core/config.js';
import { formatMoney, formatPct } from '../../util/format.js';
import { getStockPortfolioValue, getFDValue, getActorNetWorth } from '../economy/networth.js';
import { getAlliance } from '../social/alliances.js';
import { sellStock } from '../economy/market.js';
import { breakAllFDs } from '../economy/bonds.js';
import { takeLoan } from '../economy/credit.js';
import { createRng } from '../../core/rng.js';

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
    hiddenQuality: 0.68 + rng() * 0.32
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
  return {
    ok: true,
    totalBid: U.bids[actorId],
    msg: U.bids[actorId] >= U.spec.reserve
      ? 'Full reserve covered! Click Next Round or Finish Now to take 100% control.'
      : `Bid added: ${formatMoney(amount)}`
  };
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

/**
 * Executes one round of AI bids (w, r, v) modeled after v1 aiBids + v2 traits & alliances.
 */
export function runAuctionAIRound(state, U, rng) {
  if (!U || U.round >= 3) return;
  const weights = { r: 0.45, w: 0.30, v: 0.25 };
  const currentTotal = CORE_IDS.reduce((s, k) => s + (U.bids[k] || 0), 0);
  const liq = {};
  const cap = {};
  let capSum = 0;

  for (const id of AI_CORE_IDS) {
    const e = state.actors[id];
    const bankAvail = e.loans.every((l) => l.type !== 'bank') && state.day >= e.loanCooldown
      ? Math.min(40e6, getActorNetWorth(state, id) * 0.5) * 0.5
      : 0;
    liq[id] = e.cash + getStockPortfolioValue(state, id) * 0.85 + getFDValue(state, id) + bankAvail;
    cap[id] = Math.max(0, liq[id] * 0.55 - (U.bids[id] || 0));
    capSum += cap[id];
  }

  const gap = Math.max(0, U.spec.reserve * 1.03 - currentTotal);

  for (const id of AI_CORE_IDS) {
    const e = state.actors[id];
    const aggr = e.traits?.aggression ?? 0.55;
    let target = Math.min(
      U.spec.reserve * (1.10 + aggr * 0.20) * weights[id] * (0.88 + rng() * 0.28),
      liq[id] * 0.55
    );
    let soloFull = false;

    // Rare Shark-style full solo buyout if very flush
    if (id === 'r' && liq[id] > U.spec.reserve * 1.35 && rng() < 0.06 + aggr * 0.04) {
      target = U.spec.reserve;
      soloFull = true;
    }

    let amt = Math.max(0, target - (U.bids[id] || 0)) / (soloFull ? 1 : Math.max(1, 3 - U.round));

    // In round 3, remaining capacity pools together to help meet reserve
    if (U.round >= 2 && capSum > 0 && gap > 0) {
      amt = Math.max(amt, Math.min(cap[id], (gap * cap[id]) / capSum));
    }

    // Alliances scale back against an allied co-bidder
    const al = getAlliance(state, id);
    if (al && al.members.some((m) => m !== id && (U.bids[m] || 0) > (U.bids[id] || 0) * 1.5)) {
      amt *= 0.5;
    }

    amt = Math.floor(amt / 1e5) * 1e5;
    if (amt < 1e5) continue;

    // Raise liquidity if needed (sell some stocks, break FDs, or take bank loan)
    if (e.cash < amt) {
      for (const sym of Object.keys(e.stocks)) {
        sellStock(state, id, sym, e.stocks[sym]);
        if (e.cash >= amt) break;
      }
    }
    if (e.cash < amt && e.fds.length) {
      breakAllFDs(state, id);
    }
    if (e.cash < amt && e.loans.every((l) => l.type !== 'bank') && state.day >= e.loanCooldown) {
      const need = Math.ceil((amt - e.cash) / 5e6) * 5e6;
      if (need >= 5e6) takeLoan(state, id, 'bank', need);
    }

    const finalBid = Math.min(amt, Math.floor(Math.max(0, e.cash) / 1e5) * 1e5);
    if (finalBid >= 1e5) {
      e.cash -= finalBid;
      U.bids[id] = (U.bids[id] || 0) + finalBid;
    }
  }
}

export function advanceAuctionRound(state, auctionId, events) {
  const U = state.auctions.find((a) => a.id === auctionId);
  if (!U) return { ok: false, error: 'Auction not found' };
  const rng = state.rngRef || createRng(state);
  const full = () => CORE_IDS.some((k) => (U.bids[k] || 0) >= U.spec.reserve);

  if (!full() && U.round < 3) {
    runAuctionAIRound(state, U, rng);
    U.round++;
  }
  if (full()) {
    settleAuction(state, U.id, events);
    return { ok: true, settled: true, msg: 'Full reserve reached — auction closed!' };
  }
  const msg = U.round >= 3
    ? `All 3 rounds complete. Click Finish Now or wait until Day ${U.expDay}.`
    : `Round ${U.round}/3 complete — rivals placed bids.`;
  return { ok: true, round: U.round, msg };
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

  // Ensure all 3 rounds of AI bidding run before closing (unless someone already covered full reserve)
  const rng = state.rngRef || createRng(state);
  while (U.round < 3 && !CORE_IDS.some((k) => (U.bids[k] || 0) >= U.spec.reserve)) {
    runAuctionAIRound(state, U, rng);
    U.round++;
  }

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
      baseYield: U.spec.baseYield || 0.0015,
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
    baseYield: U.spec.baseYield || 0.0015,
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

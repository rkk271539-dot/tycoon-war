/**
 * Share Block Trading, Force Takeovers, Control Thresholds & Cross-Staking (GDD 6.2, 6.7).
 */

import { CORE_IDS } from '../../core/config.js';
import { formatMoney, formatPct } from '../../util/format.js';
import { adjustRelation, getBond, getTrust, getTakeoverThreshold } from '../social/relations.js';
import { areAllied } from '../social/alliances.js';
import { consolidateControl } from './auctions.js';
import { getStandaloneNetWorth } from '../economy/networth.js';

export function transferBizShare(state, biz, fromId, toId, pct, price) {
  const prevTo = biz.sh[toId] || 0;
  biz.sh[fromId] = (biz.sh[fromId] || 0) - pct;
  if (biz.sh[fromId] < 0.001) delete biz.sh[fromId];
  biz.sh[toId] = prevTo + pct;
  state.actors[fromId].cash += price;
  state.actors[toId].cash -= price;

  // Disclosure threshold check (crossing 25% or 50%)
  if (prevTo < 0.25 && biz.sh[toId] >= 0.25) {
    state.log.unshift({
      day: state.day,
      tag: 'M',
      priority: 'info',
      msg: `DISCLOSURE: ${state.actors[toId].name} crossed 25% stake in ${biz.n}`
    });
  } else if (prevTo < 0.50 && biz.sh[toId] >= 0.50) {
    state.log.unshift({
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `CONTROL SHIFT: ${state.actors[toId].name} gained 50%+ control of ${biz.n}!`
    });
  }

  consolidateControl(state, biz);
}

export function buyBizShareBlock(state, buyerId, sellerId, bizId, force = false) {
  const biz = state.businesses.find((b) => b.id === bizId);
  if (!biz || !(biz.sh[sellerId] > 0)) return { ok: false, error: 'Seller holds no shares' };
  const pct = Math.min(biz.sh[sellerId], 0.10);
  const mult = force ? 1.20 : 1.10;
  const price = pct * biz.v * mult;

  if (state.actors[buyerId].cash < price) return { ok: false, error: 'Not enough cash' };

  if (!force) {
    const threshold = getTakeoverThreshold(state, sellerId, buyerId, areAllied);
    if (mult < threshold) {
      return { ok: false, error: `${state.actors[sellerId].name} refuses (needs stronger Bond or FORCE +20%)` };
    }
  }

  transferBizShare(state, biz, sellerId, buyerId, pct, price);

  if (force) {
    adjustRelation(state, buyerId, sellerId, { bond: -6, trust: -6, fear: 5 });
    for (const y of CORE_IDS) {
      if (y !== buyerId && y !== sellerId) {
        adjustRelation(state, buyerId, y, { trust: -2, fear: 2 });
      }
    }
    state.log.unshift({
      day: state.day,
      tag: buyerId.toUpperCase(),
      priority: 'important',
      msg: `HOSTILE FORCE: ${state.actors[buyerId].name} forced ${formatPct(pct)} of ${biz.n} from ${state.actors[sellerId].name} (+20%)`
    });
  } else {
    state.log.unshift({
      day: state.day,
      tag: 'T',
      priority: 'info',
      msg: `${state.actors[buyerId].name} bought ${formatPct(pct)} of ${biz.n} from ${state.actors[sellerId].name}`
    });
  }
  return { ok: true, price, pct };
}

export function sellBizShareBlock(state, sellerId, buyerId, bizId) {
  const biz = state.businesses.find((b) => b.id === bizId);
  if (!biz || !(biz.sh[sellerId] >= 0.01)) return { ok: false, error: 'No shares to sell' };
  const pct = Math.min(biz.sh[sellerId], 0.10);
  const price = pct * biz.v * 0.97;
  if (state.actors[buyerId].cash < price * 1.6) {
    return { ok: false, error: `${state.actors[buyerId].name} lacks liquid funds` };
  }
  transferBizShare(state, biz, sellerId, buyerId, pct, price);
  state.log.unshift({
    day: state.day,
    tag: 'T',
    priority: 'info',
    msg: `${state.actors[sellerId].name} sold ${formatPct(pct)} of ${biz.n} to ${state.actors[buyerId].name}`
  });
  return { ok: true, price };
}

export function stakeInPerson(state, investorId, targetId, amount) {
  const inv = state.actors[investorId];
  const tgt = state.actors[targetId];
  if (!inv || !tgt || investorId === targetId || amount < 1e5) return { ok: false, error: 'Invalid stake' };
  if (inv.cash < amount) return { ok: false, error: 'Not enough cash' };

  const existing = inv.stakes.find((s) => s.to === targetId);
  const curVal = existing ? (existing.amt * getStandaloneNetWorth(state, targetId)) / Math.max(1e6, existing.base) : 0;
  inv.cash -= amount;
  tgt.cash += amount;
  const newBase = Math.max(1e6, getStandaloneNetWorth(state, targetId));
  if (existing) {
    existing.amt = curVal + amount;
    existing.base = newBase;
  } else {
    inv.stakes.push({ to: targetId, amt: amount, base: newBase });
  }
  adjustRelation(state, investorId, targetId, { bond: 1.5, trust: 2 });
  state.log.unshift({
    day: state.day,
    tag: investorId.toUpperCase(),
    priority: 'info',
    msg: `${inv.name} invested ${formatMoney(amount)} in ${tgt.name}'s enterprise`
  });
  return { ok: true };
}

export function unstakeFromPerson(state, investorId, targetId, fraction = 1) {
  const inv = state.actors[investorId];
  const tgt = state.actors[targetId];
  const existing = inv?.stakes.find((s) => s.to === targetId);
  if (!existing) return { ok: false, error: 'No active stake' };

  const curVal = (existing.amt * getStandaloneNetWorth(state, targetId)) / Math.max(1e6, existing.base);
  const pay = Math.min(curVal * fraction, Math.max(0, tgt.cash));
  if (pay < 1000) return { ok: false, error: `${tgt.name} has insufficient cash to honour withdrawal` };

  tgt.cash -= pay;
  inv.cash += pay;
  existing.amt = curVal - pay;
  existing.base = Math.max(1e6, getStandaloneNetWorth(state, targetId));
  if (existing.amt < 1e4) inv.stakes = inv.stakes.filter((x) => x.to !== targetId);
  return { ok: true, withdrawn: pay };
}

export function tradePersonAsset(state, buyerId, sellerId, assetId, isPlayerSelling = false) {
  const buyer = state.actors[buyerId];
  const seller = state.actors[sellerId];
  const asset = seller?.assets.find((a) => a.id === assetId);
  if (!buyer || !seller || !asset) return { ok: false, error: 'Asset not found' };

  const price = asset.value * (isPlayerSelling ? 0.97 : 1.05);
  if (isPlayerSelling) {
    if (getTrust(state, buyerId, sellerId) < 35) return { ok: false, error: `${buyer.name} does not trust the deal yet` };
    if (buyer.cash < price * 1.4) return { ok: false, error: `${buyer.name} cannot afford it` };
  } else {
    if (getBond(state, sellerId, buyerId) < 35) return { ok: false, error: `${seller.name} refuses (Bond < 35)` };
    if (buyer.cash < price) return { ok: false, error: 'Not enough cash' };
  }

  buyer.cash -= price;
  seller.cash += price;
  seller.assets = seller.assets.filter((a) => a.id !== assetId);
  buyer.assets.push(asset);
  return { ok: true, price, name: asset.name };
}

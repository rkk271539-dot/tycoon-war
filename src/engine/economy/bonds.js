/**
 * Bonds (Sovereign & Corporate) & Policy-Rate Linked Fixed Deposits (GDD 3.8).
 */

import { BONDS_DATA } from '../../data/companies.js';
import { getCalendarInfo } from '../../core/clock.js';
import { clamp } from '../../util/math.js';

export function createInitialBonds(macro) {
  return BONDS_DATA.map((b) => ({
    ...b,
    couponRate: macro.rate + b.baseSpread,
    price: b.unitPrice
  }));
}

export function stepBondsAndFDs(state, rng, events) {
  const m = state.macro;
  const cal = getCalendarInfo(state.day);

  // Bond prices move inversely to interest rate changes
  for (const b of state.bonds) {
    const reqYield = m.rate + b.baseSpread + (b.rating === 'BBB' ? (1 - m.liquidity / 100) * 0.02 : 0);
    const duration = b.maturityDays / 360;
    const fairBondPrice = b.unitPrice * clamp(1 + (b.couponRate - reqYield) * duration, 0.72, 1.25);
    b.price = b.price * 0.9 + fairBondPrice * 0.1;
  }

  for (const actor of Object.values(state.actors)) {
    // Matured FDs
    for (const fd of actor.fds.slice()) {
      if (state.day >= fd.dueDay) {
        const maturityValue = fd.amt * (1 + fd.rate * (fd.term / 360));
        actor.cash += maturityValue;
        actor.fds = actor.fds.filter((x) => x.id !== fd.id);
        if (actor.id === 'p') {
          events?.emit('news', {
            day: state.day,
            tag: 'P',
            priority: 'info',
            msg: `FD matured: +₹${(maturityValue / 1e6).toFixed(2)}M (${(fd.rate * 100).toFixed(1)}% p.a.)`
          });
        }
      }
    }

    // Monthly bond coupons & corporate default risk
    if (cal.isMonthEnd && actor.bonds.length) {
      for (const holding of actor.bonds.slice()) {
        const spec = state.bonds.find((b) => b.id === holding.bondId);
        if (!spec) continue;
        // Default check on risky bonds during recessions/crunches
        const defChance = spec.defaultProb * (m.regime === 'Recession' ? 2.5 : m.liquidity < 35 ? 1.8 : 0.4);
        if (defChance > 0 && rng() < defChance / 12) {
          const recovery = holding.qty * spec.unitPrice * 0.4;
          actor.cash += recovery;
          actor.bonds = actor.bonds.filter((h) => h.id !== holding.id);
          if (actor.id === 'p') {
            events?.emit('news', {
              day: state.day,
              tag: 'P',
              priority: 'critical',
              msg: `BOND DEFAULT: ${spec.name} restructured; recovered 40%`
            });
          }
          continue;
        }
        const coupon = holding.qty * spec.unitPrice * (holding.couponRate / 12);
        actor.cash += coupon;
      }
    }
  }
}

export function openFD(state, actorId, amount, termDays = 100) {
  const actor = state.actors[actorId];
  if (!actor || amount <= 0) return { ok: false, error: 'Invalid FD amount' };
  if (actor.cash < amount) return { ok: false, error: 'Not enough cash' };
  const rate = Math.max(0.03, state.macro.rate - 0.008);
  actor.cash -= amount;
  actor.fds.push({
    id: ++state.uid,
    amt: amount,
    rate,
    startDay: state.day,
    dueDay: state.day + termDays,
    term: termDays
  });
  return { ok: true, rate };
}

export function breakAllFDs(state, actorId) {
  const actor = state.actors[actorId];
  if (!actor || !actor.fds.length) return { ok: false, error: 'No FDs to break' };
  const principal = actor.fds.reduce((s, fd) => s + fd.amt, 0);
  actor.cash += principal;
  actor.fds = [];
  return { ok: true, principal };
}

export function buyBond(state, actorId, bondId, qty) {
  const actor = state.actors[actorId];
  const bond = state.bonds.find((b) => b.id === bondId);
  if (!actor || !bond || qty <= 0) return { ok: false, error: 'Invalid bond order' };
  const cost = bond.price * qty;
  if (actor.cash < cost) return { ok: false, error: 'Not enough cash' };
  actor.cash -= cost;
  const existing = actor.bonds.find((b) => b.bondId === bondId);
  if (existing) {
    existing.qty += qty;
  } else {
    actor.bonds.push({
      id: ++state.uid,
      bondId,
      qty,
      couponRate: bond.couponRate
    });
  }
  return { ok: true, cost };
}

export function sellBond(state, actorId, bondId, qty) {
  const actor = state.actors[actorId];
  const bond = state.bonds.find((b) => b.id === bondId);
  const holding = actor?.bonds.find((b) => b.bondId === bondId);
  if (!actor || !bond || !holding || qty <= 0) return { ok: false, error: 'No bonds held' };
  const sellQty = Math.min(holding.qty, qty);
  const proceeds = bond.price * sellQty * 0.998;
  actor.cash += proceeds;
  holding.qty -= sellQty;
  if (holding.qty <= 0) actor.bonds = actor.bonds.filter((b) => b.id !== holding.id);
  return { ok: true, proceeds };
}

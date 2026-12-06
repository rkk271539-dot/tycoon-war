/**
 * Operating Private Businesses (GDD 3.9):
 * Revenue = capacity * utilisation * sellingPrice; Costs = raw + wages + upkeep;
 * Manager quality, competition in sector, Capex expansion, raw material supply chain.
 */

import { MANAGERS_POOL } from '../../data/businesses.js';
import { clamp } from '../../util/math.js';
import { areAllied } from '../social/alliances.js';

export function buyRawMaterial(state, actorId, units) {
  const actor = state.actors[actorId];
  const unitPrice = 10000 * (state.macro.commodities.METALS.price / 54000);
  const cost = units * unitPrice;
  if (!actor || units <= 0) return { ok: false, error: 'Invalid quantity' };
  if (actor.cash < cost) return { ok: false, error: 'Not enough cash' };
  actor.cash -= cost;
  actor.raw += units;
  return { ok: true, cost, units };
}

export function hireManager(state, actorId, bizId, managerIdx) {
  const actor = state.actors[actorId];
  const biz = state.businesses.find((b) => b.id === bizId);
  const mgr = MANAGERS_POOL[managerIdx];
  if (!actor || !biz || !mgr) return { ok: false, error: 'Invalid selection' };
  if ((biz.sh[actorId] || 0) < 0.5) return { ok: false, error: 'Requires 50%+ majority control' };
  const signingBonus = mgr.salaryDaily * 10;
  if (actor.cash < signingBonus) return { ok: false, error: 'Not enough cash for signing bonus' };

  actor.cash -= signingBonus;
  biz.manager = { ...mgr };
  return { ok: true, manager: mgr.name };
}

export function expandBusinessCapex(state, actorId, bizId) {
  const actor = state.actors[actorId];
  const biz = state.businesses.find((b) => b.id === bizId);
  if (!actor || !biz) return { ok: false, error: 'Business not found' };
  if ((biz.sh[actorId] || 0) < 0.5) return { ok: false, error: 'Requires 50%+ control' };
  const capexCost = biz.v * 0.15;
  if (actor.cash < capexCost) return { ok: false, error: 'Not enough cash' };

  actor.cash -= capexCost;
  biz.capacity = Math.round(biz.capacity * 1.18);
  biz.v *= 1.14;
  return { ok: true, cost: capexCost };
}

export function stepBusinesses(state) {
  // Auto-restock raw materials if player enabled it
  if (state.autoRaw) {
    const p = state.actors.p;
    const mfgCount = state.businesses.filter((b) => b.mfg && b.sh.p).length;
    if (mfgCount > 0 && p.raw < mfgCount * 10 && p.cash > mfgCount * 3.5e5 + 2e6) {
      buyRawMaterial(state, 'p', mfgCount * 30);
    }
  }

  // Count competitors per sector
  const sectorCounts = {};
  for (const b of state.businesses) {
    sectorCounts[b.sector] = (sectorCounts[b.sector] || 0) + 1;
  }

  for (const b of state.businesses) {
    const secDemand = state.sectors[b.sector]?.demand || 1;
    const compFactor = Math.max(0.75, 1 - Math.max(0, (sectorCounts[b.sector] || 1) - 1) * 0.06);
    const mgrSkill = b.manager ? b.manager.skill : 0.62;
    const mgrSpecialtyBoost = b.manager && b.manager.specialty === b.sector ? 0.08 : 0;

    let rawMultiplier = 1.0;
    if (b.mfg) {
      rawMultiplier = 0.5;
      const supplierId = Object.keys(b.sh)
        .sort((a, c) => b.sh[c] - b.sh[a])
        .find((id) => state.actors[id]?.raw >= 1);
      if (supplierId) {
        state.actors[supplierId].raw -= 1;
        rawMultiplier = 2.15;
      }
    }

    const owners = Object.keys(b.sh);
    const allianceSynergy = owners.some((x) => owners.some((y) => x !== y && areAllied(state, x, y))) ? 1.08 : 1.0;
    const utilisation = clamp(secDemand * compFactor * (0.75 + mgrSkill * 0.35 + mgrSpecialtyBoost), 0.45, 1.35);

    const grossRevenue = b.v * 0.0014 * utilisation * rawMultiplier * allianceSynergy;
    const mgrSalary = b.manager ? b.manager.salaryDaily : 15000;
    const upkeep = b.v * 0.00012 + mgrSalary;
    const profit = grossRevenue - upkeep;

    b.dailyRevenue = grossRevenue;
    b.dailyProfit = profit;
    b.utilisation = utilisation;
    b.v = Math.max(2e6, b.v * (1 + clamp((profit / b.v) * 0.22, -0.0004, 0.0006)));

    // Distribute daily profit/loss to shareholders
    for (const [id, share] of Object.entries(b.sh)) {
      if (state.actors[id]) {
        state.actors[id].cash += profit * share;
      }
    }
  }
}

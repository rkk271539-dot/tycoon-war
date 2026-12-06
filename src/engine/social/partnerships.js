/**
 * Joint Business Partnerships Lifecycle (GDD 6.5):
 * Propose -> Terms (stake split) -> Run (monthly P&L) -> Review (profit builds trust & bond) -> Deepen or Buyout Exit.
 */

import { spendAP } from './actionpoints.js';
import { adjustRelation, getBond, getTrust } from './relations.js';
import { clamp } from '../../util/math.js';
import { getCalendarInfo } from '../../core/clock.js';

export function proposePartnership(state, actorId, partnerId, sector = 'Tech', capital = 6e6) {
  const actor = state.actors[actorId];
  const partner = state.actors[partnerId];
  if (!actor || !partner || actorId === partnerId) return { ok: false, error: 'Invalid partner' };

  const bond = getBond(state, actorId, partnerId);
  const trust = getTrust(state, partnerId, actorId);
  if (bond < 52 || trust < 50) {
    return { ok: false, error: `Requires Bond 52+ & Their Trust 50+ (currently B${bond.toFixed(0)}/T${trust.toFixed(0)})` };
  }
  if (state.partnerships.some((p) => p.status === 'active' && p.members.includes(actorId) && p.members.includes(partnerId))) {
    return { ok: false, error: 'Already running an active partnership together' };
  }

  const apRes = spendAP(state, actorId, 2);
  if (!apRes.ok) return apRes;

  const eachShare = capital * 0.5;
  if (actor.cash < eachShare) return { ok: false, error: `Requires ₹${(eachShare / 1e6).toFixed(1)}M capital` };
  if (partner.cash < eachShare * 0.8) return { ok: false, error: `${partner.name} lacks liquid cash right now` };

  actor.cash -= eachShare;
  partner.cash -= eachShare;

  const p = {
    id: ++state.uid,
    name: `${actor.firm.split(' ')[0]}-${partner.firm.split(' ')[0]} ${sector} JV`,
    sector,
    members: [actorId, partnerId],
    capital,
    valuation: capital * 1.05,
    status: 'active',
    createdDay: state.day,
    lastMonthProfit: 0,
    totalProfit: 0
  };
  state.partnerships.push(p);
  adjustRelation(state, actorId, partnerId, { bond: 4, trust: 5, respect: 4 });
  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'important',
    msg: `PARTNERSHIP FORMED: ${actor.name} & ${partner.name} launched ${p.name}!`
  });
  return { ok: true, partnership: p };
}

export function buyoutPartnership(state, actorId, partnershipId) {
  const p = state.partnerships.find((x) => x.id === partnershipId && x.status === 'active');
  if (!p || !p.members.includes(actorId)) return { ok: false, error: 'Partnership not found' };
  const otherId = p.members.find((m) => m !== actorId);
  const buyoutCost = p.valuation * 0.52;
  if (state.actors[actorId].cash < buyoutCost) return { ok: false, error: 'Not enough cash for fair buyout' };

  state.actors[actorId].cash -= buyoutCost;
  state.actors[otherId].cash += buyoutCost;
  p.status = 'closed';
  // Convert into wholly-owned private business!
  state.businesses.push({
    id: ++state.uid,
    n: p.name,
    sector: p.sector,
    v: p.valuation,
    capacity: 150,
    mfg: p.sector === 'Industry',
    sh: { [actorId]: 1.0 },
    manager: null,
    dailyRevenue: 0,
    dailyProfit: 0,
    utilisation: 1
  });
  state.log.unshift({
    day: state.day,
    tag: 'T',
    priority: 'info',
    msg: `${state.actors[actorId].name} bought out ${state.actors[otherId].name} from ${p.name}`
  });
  return { ok: true };
}

export function stepPartnerships(state, rng) {
  const cal = getCalendarInfo(state.day);
  if (!cal.isMonthEnd) return;

  for (const p of state.partnerships) {
    if (p.status !== 'active') continue;
    const secDemand = state.sectors[p.sector]?.demand || 1;
    const skillBonus = p.members.reduce((s, id) => s + (state.actors[id]?.skills?.operations || 0.6), 0) / 2;
    const monthlyReturn = clamp((secDemand - 0.92) * 0.14 + skillBonus * 0.045 + (rng() - 0.35) * 0.05, -0.05, 0.12);
    const profit = p.valuation * monthlyReturn;
    p.lastMonthProfit = profit;
    p.totalProfit += profit;
    p.valuation = Math.max(p.capital * 0.5, p.valuation + profit * 0.35);

    const [a, b] = p.members;
    const dist = profit * 0.65;
    state.actors[a].cash += dist * 0.5;
    state.actors[b].cash += dist * 0.5;

    // Results drive bond & trust!
    if (profit > 0) {
      adjustRelation(state, a, b, { bond: 3.5, mutualTrust: 4.0, respect: 3.0 });
      adjustRelation(state, b, a, { respect: 3.0 });
    } else {
      adjustRelation(state, a, b, { bond: -3.0, mutualTrust: -3.5, respect: -2.0 });
    }
  }
}

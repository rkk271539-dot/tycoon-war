/**
 * Open-World City Districts & Daily Time-Limited Opportunities (GDD 4.6).
 */

import { DISTRICTS } from '../../data/worldData.js';
import { spendAP } from '../social/actionpoints.js';
import { buyRawMaterial } from '../economy/operations.js';

export function refreshCityOpportunities(state, rng) {
  const opps = [];
  for (const d of DISTRICTS) {
    if (rng() > 0.65) continue;
    let opp = null;
    if (d.id === 'industrial') {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Bulk Raw Material Lot (20% Off)',
        desc: '100 raw units at ₹800K instead of ₹1M.',
        cost: 8e5,
        kind: 'raw_discount',
        claimed: false
      };
    } else if (d.id === 'financial') {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Analyst Fair-Value Briefing',
        desc: 'Reveals top 2 most mispriced stocks today.',
        cost: 2e5,
        kind: 'analyst_brief',
        claimed: false
      };
    } else if (d.id === 'startup') {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Demo Day Insider Pass',
        desc: 'Free due diligence on one raising startup.',
        cost: 1.5e5,
        kind: 'free_dd',
        claimed: false
      };
    } else if (d.id === 'bazaar') {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Bazaar Credit Boost',
        desc: 'Settle local trade lines; +12 Credit Score.',
        cost: 3e5,
        kind: 'credit_boost',
        claimed: false
      };
    } else if (d.id === 'waterfront') {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Private Club Networking',
        desc: 'Boost Charm +8 ahead of the 50-Day Meeting.',
        cost: 6e5,
        kind: 'charm_boost',
        claimed: false
      };
    } else {
      opp = {
        id: ++state.uid,
        district: d.id,
        title: 'Cross-Border Logistics Deal',
        desc: 'Quick trade arbitrage returning ₹450K profit on ₹2M.',
        cost: 2e6,
        kind: 'arbitrage',
        claimed: false
      };
    }
    if (opp) opps.push(opp);
  }
  state.cityOpportunities = opps;
}

export function visitDistrict(state, actorId, districtId) {
  const actor = state.actors[actorId];
  if (!actor) return { ok: false, error: 'Invalid actor' };
  if (actor.visitedDistricts.includes(districtId)) {
    return { ok: true, alreadyVisited: true };
  }
  const apRes = spendAP(state, actorId, 1);
  if (!apRes.ok) return apRes;
  actor.visitedDistricts.push(districtId);
  return { ok: true };
}

export function claimCityOpportunity(state, actorId, oppId) {
  const actor = state.actors[actorId];
  const opp = state.cityOpportunities.find((o) => o.id === oppId && !o.claimed);
  if (!actor || !opp) return { ok: false, error: 'Opportunity unavailable' };

  if (!actor.visitedDistricts.includes(opp.district)) {
    const visit = visitDistrict(state, actorId, opp.district);
    if (!visit.ok) return visit;
  }

  if (actor.cash < opp.cost) return { ok: false, error: 'Not enough cash' };
  actor.cash -= opp.cost;
  opp.claimed = true;

  let msg = '';
  if (opp.kind === 'raw_discount') {
    actor.raw += 100;
    msg = 'Claimed 100 raw material units at 20% discount!';
  } else if (opp.kind === 'analyst_brief') {
    const top2 = [...state.companies]
      .sort((a, b) => (b.fairValue - b.price) / b.price - (a.fairValue - a.price) / a.price)
      .slice(0, 2);
    const text = `Analyst Picks: ${top2.map((c) => `${c.sym} (Fair ₹${c.fairValue.toFixed(0)} vs ₹${c.price.toFixed(0)})`).join(', ')}`;
    state.privateIntel.unshift({ id: ++state.uid, day: state.day, source: 'Financial Quarter Desk', reliability: 88, text });
    msg = text;
  } else if (opp.kind === 'free_dd') {
    const st = state.startups.find((s) => s.status === 'raising' && !s.diligenceBy[actorId]);
    if (st) {
      st.diligenceBy[actorId] = true;
      msg = `Revealed true PMF for ${st.name}: ${(st.pmf * 100).toFixed(0)}%`;
    } else {
      actor.cash += opp.cost;
      msg = 'No unaudited raising startups right now; refunded.';
    }
  } else if (opp.kind === 'credit_boost') {
    actor.creditScore = Math.min(900, actor.creditScore + 12);
    msg = `Credit score improved to ${actor.creditScore.toFixed(0)}!`;
  } else if (opp.kind === 'charm_boost') {
    actor.charm = Math.min(100, actor.charm + 8);
    msg = `Charm raised to ${actor.charm.toFixed(0)}!`;
  } else if (opp.kind === 'arbitrage') {
    actor.cash += opp.cost + 4.5e5;
    msg = 'Completed cross-border logistics arbitrage: +₹450K net profit!';
  }

  state.log.unshift({ day: state.day, tag: 'P', priority: 'info', msg });
  return { ok: true, msg };
}

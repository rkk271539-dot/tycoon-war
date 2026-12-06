/**
 * 5-Dimensional Relationship Model (GDD 4.4):
 * Bond (symmetric), Trust (directional), Respect (directional), Fear (directional), Debt of Honour (directional).
 */

import { clamp } from '../../util/math.js';
import { CORE_IDS } from '../../core/config.js';

export const pairKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
export const dirKey = (from, to) => `${from}->${to}`;

export function isSpousePair(a, b) {
  const k = pairKey(a, b);
  return k === 'p_w' || k === 'r_v';
}

export function getBond(state, a, b) {
  return state.relations.bond[pairKey(a, b)] ?? 35;
}

export function getTrust(state, from, to) {
  return state.relations.trust[dirKey(from, to)] ?? 35;
}

export function getRespect(state, from, to) {
  return state.relations.respect[dirKey(from, to)] ?? 40;
}

export function getFear(state, from, to) {
  return state.relations.fear[dirKey(from, to)] ?? 10;
}

export function getDebtOfHonour(state, from, to) {
  return state.relations.debtOfHonour[dirKey(from, to)] ?? 0;
}

export function adjustRelation(state, actorA, actorB, deltas = {}) {
  if (!actorA || !actorB || actorA === actorB) return;
  const pk = pairKey(actorA, actorB);
  const dkBA = dirKey(actorB, actorA); // how B feels about A
  const dkAB = dirKey(actorA, actorB);

  if (deltas.bond) {
    state.relations.bond[pk] = clamp((state.relations.bond[pk] ?? 35) + deltas.bond, 0, 100);
  }
  if (deltas.trust) {
    // By default, trust moves in B->A (target's trust in initiator)
    state.relations.trust[dkBA] = clamp((state.relations.trust[dkBA] ?? 35) + deltas.trust, 0, 100);
  }
  if (deltas.mutualTrust) {
    state.relations.trust[dkBA] = clamp((state.relations.trust[dkBA] ?? 35) + deltas.mutualTrust, 0, 100);
    state.relations.trust[dkAB] = clamp((state.relations.trust[dkAB] ?? 35) + deltas.mutualTrust, 0, 100);
  }
  if (deltas.respect) {
    state.relations.respect[dkBA] = clamp((state.relations.respect[dkBA] ?? 40) + deltas.respect, 0, 100);
  }
  if (deltas.fear) {
    state.relations.fear[dkBA] = clamp((state.relations.fear[dkBA] ?? 10) + deltas.fear, 0, 100);
  }
  if (deltas.debtOfHonour) {
    state.relations.debtOfHonour[dkBA] = clamp((state.relations.debtOfHonour[dkBA] ?? 0) + deltas.debtOfHonour, -50, 50);
  }
}

export function getTakeoverThreshold(state, holderId, buyerId, alliedFn) {
  const b = getBond(state, holderId, buyerId);
  const f = getFear(state, holderId, buyerId);
  const allied = alliedFn ? alliedFn(state, holderId, buyerId) : false;
  return 1.12 - b * 0.0011 - f * 0.0005 - (allied ? 0.04 : 0);
}

export function stepRelations(state, nwBefore, nwAfter, rng, alliedFn) {
  for (const a of CORE_IDS) {
    for (const b of CORE_IDS) {
      if (a === b) continue;
      const growth = (nwAfter[b] - nwBefore[b]) / Math.max(1e6, nwBefore[b]);
      const spouse = isSpousePair(a, b);
      // Visible success lifts respect & fear; kept stability drifts trust gently
      const respectDelta = clamp(growth * 120, -1.5, 1.8);
      const dk = dirKey(a, b);
      state.relations.respect[dk] = clamp(
        (state.relations.respect[dk] ?? 40) + respectDelta + ((spouse ? 65 : 48) - (state.relations.respect[dk] ?? 40)) * 0.015,
        0,
        100
      );
      const trustTarget = spouse ? 64 : 46;
      state.relations.trust[dk] = clamp(
        (state.relations.trust[dk] ?? 35) + clamp(growth * 80, -1.0, 1.0) * 0.15 + (trustTarget - (state.relations.trust[dk] ?? 35)) * 0.012,
        0,
        100
      );
      state.relations.fear[dk] = clamp((state.relations.fear[dk] ?? 10) * 0.995 + (growth > 0.02 ? 0.3 : 0), 0, 100);
    }
  }

  for (let i = 0; i < CORE_IDS.length; i++) {
    for (let j = i + 1; j < CORE_IDS.length; j++) {
      const a = CORE_IDS[i];
      const b = CORE_IDS[j];
      const pk = pairKey(a, b);
      const spouse = isSpousePair(a, b);
      const ratioGap = clamp(Math.abs(Math.log(Math.max(1, nwAfter[a]) / Math.max(1, nwAfter[b]))) * 10, 0, 12);
      const baseTarget = (spouse ? 68 : 42) - ratioGap;
      const lastMet = state.lastMetDay[pk] || 0;
      const neglectDecay = !alliedFn(state, a, b) && state.day - lastMet > 14 ? 0.18 : 0;
      const cur = state.relations.bond[pk] ?? 35;
      state.relations.bond[pk] = clamp(cur + (baseTarget - cur) * 0.018 + (rng() - 0.5) * 0.9 - neglectDecay, 0, 100);
    }
  }
}

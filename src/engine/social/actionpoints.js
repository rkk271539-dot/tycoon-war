/**
 * Action Points (AP): time is a shared, scarce resource (GDD 4.5).
 */

import { CONFIG } from '../../core/config.js';

export function resetDailyAP(state) {
  for (const actor of Object.values(state.actors)) {
    actor.ap = actor.maxAp || CONFIG.defaultAP;
    actor.visitedDistricts = [];
  }
}

export function canSpendAP(state, actorId, cost = 1) {
  const actor = state.actors[actorId];
  return !!actor && actor.ap >= cost;
}

export function spendAP(state, actorId, cost = 1) {
  const actor = state.actors[actorId];
  if (!actor) return { ok: false, error: 'Invalid actor' };
  if (actor.ap < cost) return { ok: false, error: `Not enough AP (need ${cost}, have ${actor.ap})` };
  actor.ap -= cost;
  return { ok: true, remaining: actor.ap };
}

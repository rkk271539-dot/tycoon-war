/**
 * Rumours & Information Credibility (GDD 3.13, 6.6):
 * Low-impact by design: max +/-3 relationship nudge, 1-3 days price noise,
 * backfires if caught spreading falsehoods.
 */

import { CONFIG } from '../../core/config.js';
import { spendAP } from './actionpoints.js';
import { adjustRelation } from './relations.js';
import { areAllied } from './alliances.js';

export function spreadRumour(state, spreaderId, targetId, audienceId, targetSym = null, rng = state.rngRef) {
  const spreader = state.actors[spreaderId];
  const target = state.actors[targetId];
  const audience = state.actors[audienceId];
  if (!spreader || !target || !audience) return { ok: false, error: 'Invalid rumour actors' };

  const apRes = spendAP(state, spreaderId, 1);
  if (!apRes.ok) return apRes;

  const reliability = spreader.traits?.honesty ?? 0.6;
  const alliedDiscount = areAllied(state, audienceId, targetId) ? 0.45 : 1.0;
  const nudge = Math.min(CONFIG.rumourMaxRelNudge, (1.2 + reliability * 1.8) * alliedDiscount);

  adjustRelation(state, targetId, audienceId, {}); // ensure exists
  // Nudge audience's perception of target down slightly
  adjustRelation(state, targetId, audienceId, { bond: -nudge, trust: -nudge * 0.7 });

  // Optional minor 1-3 day stock rumour noise
  if (targetSym && state.companyMap[targetSym]) {
    state.companyMap[targetSym].newsImpact -= 0.035;
  }

  const caught = rng && rng() < (0.35 - reliability * 0.2);
  const rumourObj = {
    id: ++state.uid,
    day: state.day,
    expiresDay: state.day + CONFIG.rumourMaxDays,
    spreaderId,
    targetId,
    audienceId,
    targetSym,
    reliability: Math.round(reliability * 100),
    verified: false,
    factChecked: false,
    text: `${spreader.name} whispered doubts about ${target.name}${targetSym ? ` (${targetSym})` : ''}`
  };
  state.rumours.unshift(rumourObj);
  if (state.rumours.length > 30) state.rumours.pop();

  if (caught) {
    adjustRelation(state, spreaderId, audienceId, { trust: -5, respect: -4 });
    adjustRelation(state, spreaderId, targetId, { bond: -5, trust: -6 });
    state.regulator.suspicion[spreaderId] = (state.regulator.suspicion[spreaderId] || 0) + 18;
    state.log.unshift({
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `BACKFIRE: ${spreader.name} caught spreading unverified rumours about ${target.name}!`
    });
  } else {
    state.log.unshift({
      day: state.day,
      tag: spreaderId.toUpperCase(),
      priority: 'info',
      msg: `Whisper: chatter circulates about ${target.name} in ${audience.name}'s circle`
    });
  }

  return { ok: true, caught };
}

export function factCheckRumour(state, actorId, rumourId) {
  const actor = state.actors[actorId];
  const r = state.rumours.find((x) => x.id === rumourId);
  if (!actor || !r || r.factChecked) return { ok: false, error: 'Cannot fact-check' };
  const apRes = spendAP(state, actorId, 1);
  if (!apRes.ok) return apRes;
  if (actor.cash < 2.5e5) return { ok: false, error: 'Needs ₹250K for verification' };

  actor.cash -= 2.5e5;
  r.factChecked = true;
  r.verified = false;
  // Exposing false rumour restores target trust and hurts spreader
  adjustRelation(state, r.spreaderId, r.audienceId, { trust: -4 });
  adjustRelation(state, r.targetId, r.audienceId, { trust: 2, bond: 2 });
  return { ok: true };
}

export function stepRumours(state) {
  state.rumours = state.rumours.filter((r) => state.day <= r.expiresDay || r.factChecked);
}

/**
 * Professional Business Courting Ladder (GDD 6.5):
 * Respect, trust and bond built through business competence, shared deals, and kept promises.
 * Diminishing returns within 30 days, max ~10 trust step, loyalty ceiling for opposing spouse.
 */

import { clamp } from '../../util/math.js';
import { spendAP } from './actionpoints.js';
import { adjustRelation, getBond, getTrust, pairKey } from './relations.js';

export const COURTING_ACTIONS = [
  { id: 'lunch', name: 'Business Coffee / Lunch', ap: 1, cash: 5e4, baseBond: 3.5, baseTrust: 1.5, baseRespect: 1.5, desc: 'Low-risk meeting to learn her priorities.' },
  { id: 'advice', name: 'Ask Her Deal Advice', ap: 1, cash: 0, baseBond: 2.5, baseTrust: 2.0, baseRespect: 3.5, desc: 'Respects her analysis skill; unlocks deal insight.' },
  { id: 'tip', name: 'Share Verified Market Tip', ap: 1, cash: 0, baseBond: 1.5, baseTrust: 4.0, baseRespect: 3.0, desc: 'Builds strong trust if the sector performs well.' },
  { id: 'intro', name: 'Introduce Key Contact', ap: 1, cash: 1e5, baseBond: 2.5, baseTrust: 3.5, baseRespect: 2.5, debt: 4, desc: 'Connect her with a top banker/founder; earns a debt of honour.' },
  { id: 'coinvest', name: 'Co-Invest in Market Deal', ap: 1, cash: 2e6, baseBond: 4.5, baseTrust: 5.5, baseRespect: 4.0, desc: 'Put ₹2M alongside her into a high-conviction play.' },
  { id: 'event', name: 'Joint Industry Panel', ap: 1, cash: 5e5, baseBond: 2.0, baseTrust: 1.5, baseRespect: 5.0, desc: 'Public co-appearance; raises both reputations.' },
  { id: 'gift', name: 'Corporate Gift', ap: 0, cash: 8e5, baseBond: 2.0, baseTrust: 0.5, baseRespect: 0, desc: 'Tiny quick boost with steep diminishing returns.' }
];

export function performCourtingAction(state, actorId, targetId, actionId) {
  const actor = state.actors[actorId];
  const target = state.actors[targetId];
  const spec = COURTING_ACTIONS.find((a) => a.id === actionId);
  if (!actor || !target || !spec) return { ok: false, error: 'Invalid courting action' };

  if (spec.ap > 0) {
    const apRes = spendAP(state, actorId, spec.ap);
    if (!apRes.ok) return apRes;
  }
  if (spec.cash > 0) {
    if (actor.cash < spec.cash) return { ok: false, error: `Requires ₹${(spec.cash / 1e5).toFixed(1)}L` };
    actor.cash -= spec.cash;
  }

  // Diminishing returns for repeating the same action within 30 days
  const histKey = `${actorId}_${targetId}_${actionId}`;
  const history = (state.courtingHistory[histKey] || []).filter((d) => state.day - d <= 30);
  const repeatCount = history.length;
  history.push(state.day);
  state.courtingHistory[histKey] = history;

  const mult = Math.pow(0.55, repeatCount);

  // Overplaying / manipulation suspicion if >4 actions in 12 days to opposing wife
  const isOpposingWife = (actorId === 'p' && targetId === 'v') || (actorId === 'r' && targetId === 'w');
  const recentTotalKey = `${actorId}_${targetId}_ALL`;
  const allRecent = (state.courtingHistory[recentTotalKey] || []).filter((d) => state.day - d <= 12);
  allRecent.push(state.day);
  state.courtingHistory[recentTotalKey] = allRecent;

  if (isOpposingWife && allRecent.length > 5 && state.rngRef && state.rngRef() < 0.45) {
    adjustRelation(state, actorId, targetId, { bond: -6, trust: -8, respect: -4 });
    const spouseId = targetId === 'v' ? 'r' : 'w';
    adjustRelation(state, actorId, spouseId, { bond: -3, trust: -3 });
    state.log.unshift({
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `${target.name} felt pressured by ${actor.name} and pulled back!`
    });
    return { ok: true, backfired: true };
  }

  // Loyalty ceiling for opposing spouse
  const loyalty = target.traits?.loyalty ?? 0.75;
  const maxOpposingTrust = isOpposingWife ? Math.round(92 - loyalty * 28) : 100;
  const currentTrust = getTrust(state, targetId, actorId);

  let dBond = spec.baseBond * mult;
  let dTrust = Math.min(10, spec.baseTrust * mult);
  const dRespect = spec.baseRespect * mult;

  if (isOpposingWife && currentTrust + dTrust > maxOpposingTrust) {
    dTrust = Math.max(0, maxOpposingTrust - currentTrust);
  }

  // Tip accuracy check
  let tipFeedback = '';
  if (actionId === 'tip') {
    const bestSec = Object.values(state.sectors).sort((a, b) => b.momentum - a.momentum)[0];
    if (bestSec && bestSec.demand > 1.0) {
      dTrust = Math.min(10, dTrust * 1.25);
      tipFeedback = ` (${bestSec.id} outlook praised)`;
    } else {
      dTrust *= 0.3;
      tipFeedback = ' (mixed data)';
    }
  }

  // Co-invest creates a mini 25-day co-investment tracker in partnerships/ventures
  if (actionId === 'coinvest') {
    state.wifeVentures.push({
      id: ++state.uid,
      wifeId: targetId,
      name: `${target.name.split(' ')[0]} & ${actor.name.split(' ')[0]} Syndicate`,
      prob: 0.58 + (target.skills?.analysis || 0.7) * 0.2,
      profitRatio: 0.38,
      inv: { [actorId]: spec.cash },
      dueDay: state.day + 25
    });
  }

  adjustRelation(state, actorId, targetId, {
    bond: dBond,
    trust: dTrust,
    respect: dRespect,
    debtOfHonour: (spec.debt || 0) * mult
  });

  state.lastMetDay[pairKey(actorId, targetId)] = state.day;

  // Husband notices opposing courtship
  if (isOpposingWife && (actionId === 'coinvest' || actionId === 'event')) {
    const husbandId = targetId === 'v' ? 'r' : 'w';
    if (husbandId !== actorId) {
      adjustRelation(state, actorId, husbandId, { bond: -1.5, fear: 1 });
    }
  }

  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'info',
    msg: `${actor.name} → ${target.name}: ${spec.name}${tipFeedback} (+${dBond.toFixed(1)}B / +${dTrust.toFixed(1)}T)`
  });

  return { ok: true, dBond, dTrust, dRespect };
}

export function callMeeting(state, actorId, targetId) {
  const pk = pairKey(actorId, targetId);
  if (state.day - (state.lastMetDay[pk] || -10) < 3) {
    return { ok: false, error: 'Too soon for another formal meeting (3-day cooldown)' };
  }
  const apRes = spendAP(state, actorId, 1);
  if (!apRes.ok) return apRes;

  state.lastMetDay[pk] = state.day;
  adjustRelation(state, actorId, targetId, { bond: 4.5, trust: 2.5, respect: 2.0 });
  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'info',
    msg: `${state.actors[actorId].name} met ${state.actors[targetId].name} for a strategy meeting`
  });
  return { ok: true };
}

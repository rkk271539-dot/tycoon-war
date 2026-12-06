/**
 * The 50-Day Business Meeting (GDD 6.4):
 * Prep before meeting day, 3-round pitch deck competition, wives allocate capital based on
 * track record + numbers + relationship + charm.
 */

import { clamp } from '../../util/math.js';
import { getBond, getTrust, getRespect } from './relations.js';
import { getActorNetWorth, getStandaloneNetWorth } from '../economy/networth.js';
import { spendAP } from './actionpoints.js';

export const PITCH_STYLES = [
  { id: 0, name: 'Data-Driven Numbers', desc: 'Consistent score powered by real track record & charm.' },
  { id: 1, name: 'Bold Expansion Vision', desc: 'High-upside swing; shines when market mood & charm are strong.' },
  { id: 2, name: 'Partnership & Trust Story', desc: 'Leans on bond, respect & shared history with the wives.' }
];

export function prepForMeeting(state, actorId, mode = 'rehearse') {
  const actor = state.actors[actorId];
  if (!actor) return { ok: false, error: 'Invalid actor' };
  const costs = { research: 1e6, rehearse: 3e6, roadshow: 6e6 };
  const gains = { research: 6, rehearse: 16, roadshow: 30 };
  const cost = costs[mode] || 1e6;
  const gain = gains[mode] || 6;

  const apRes = spendAP(state, actorId, 1);
  if (!apRes.ok) return apRes;
  if (actor.cash < cost) return { ok: false, error: 'Not enough cash' };

  actor.cash -= cost;
  actor.charm = clamp(actor.charm + gain * (1 - actor.charm / 130), 0, 100);
  actor.meetingPrep = (actor.meetingPrep || 0) + gain * 0.4;
  return { ok: true, charm: actor.charm };
}

export function startMeeting(state) {
  state.meeting = {
    day: state.day,
    round: 0,
    scoreP: 0,
    scoreR: 0,
    lines: [],
    settled: false,
    allocations: [],
    totalP: 0,
    totalR: 0
  };
}

function scoreRound(state, actorId, styleIdx, rng) {
  const actor = state.actors[actorId];
  const c = actor.charm;
  const prep = actor.meetingPrep || 0;
  const avgBond = (getBond(state, actorId, 'w') + getBond(state, actorId, 'v')) / 2;
  const avgRespect = (getRespect(state, 'w', actorId) + getRespect(state, 'v', actorId)) / 2;
  const trackRecord = clamp((actor.creditScore - 500) / 30 + (avgRespect - 40) * 0.25, -4, 14);

  if (styleIdx === 0) {
    return 11 + c * 0.22 + prep * 0.12 + trackRecord * 0.45 + rng() * 4;
  }
  if (styleIdx === 1) {
    const successChance = 0.46 + c / 240 + (state.macro.mood > 0 ? 0.08 : -0.05);
    return rng() < successChance ? 24 + c * 0.22 + prep * 0.15 : 5 + trackRecord * 0.3;
  }
  return 9 + avgBond * 0.14 + c * 0.18 + trackRecord * 0.35 + rng() * 3;
}

export function playMeetingRound(state, styleIdx, rng) {
  const M = state.meeting;
  if (!M || M.settled) return { ok: false };
  const rStyle = rng() < 0.45 ? 0 : rng() < 0.55 ? 1 : 2;
  const pPts = scoreRound(state, 'p', styleIdx, rng);
  const rPts = scoreRound(state, 'r', rStyle, rng);
  M.scoreP += pPts;
  M.scoreR += rPts;
  M.lines.push(
    `Round ${M.round + 1}: YOU (${PITCH_STYLES[styleIdx].name}) +${pPts.toFixed(0)} | ${state.actors.r.name} (${PITCH_STYLES[rStyle].name}) +${rPts.toFixed(0)}`
  );
  M.round++;
  if (M.round >= 3) {
    settleMeeting(state);
  }
  return { ok: true };
}

export function autoSettleMeeting(state, rng) {
  while (state.meeting && !state.meeting.settled) {
    playMeetingRound(state, 0, rng);
  }
}

function stakeBetween(state, investorId, targetId, amount) {
  const inv = state.actors[investorId];
  const tgt = state.actors[targetId];
  if (amount < 1e5 || inv.cash < amount) return 0;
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
  return amount;
}

function unstakeFraction(state, investorId, targetId, frac) {
  const inv = state.actors[investorId];
  const tgt = state.actors[targetId];
  const existing = inv.stakes.find((s) => s.to === targetId);
  if (!existing) return 0;
  const curVal = (existing.amt * getStandaloneNetWorth(state, targetId)) / Math.max(1e6, existing.base);
  const pay = Math.min(curVal * clamp(frac, 0, 1), Math.max(0, tgt.cash));
  tgt.cash -= pay;
  inv.cash += pay;
  existing.amt = curVal - pay;
  existing.base = Math.max(1e6, getStandaloneNetWorth(state, targetId));
  if (existing.amt < 1e4) inv.stakes = inv.stakes.filter((x) => x.to !== targetId);
  return pay;
}

function settleMeeting(state) {
  const M = state.meeting;
  M.finalP = clamp(M.scoreP * 0.92, 0, 100);
  M.finalR = clamp(M.scoreR * 0.92, 0, 100);
  M.allocations = [];
  M.totalP = 0;
  M.totalR = 0;

  for (const wId of ['w', 'v']) {
    const wife = state.actors[wId];
    const affP = (getBond(state, wId, 'p') + getTrust(state, wId, 'p') * 1.2 + getRespect(state, wId, 'p') * 0.8) / 3;
    const affR = (getBond(state, wId, 'r') + getTrust(state, wId, 'r') * 1.2 + getRespect(state, wId, 'r') * 0.8) / 3;

    const wP = M.finalP * (0.45 + affP / 100);
    const wR = M.finalR * (0.45 + affR / 100);
    const shareP = wP / Math.max(1, wP + wR);

    const budget = getActorNetWorth(state, wId) * (0.10 + 0.05 * clamp(((affP + affR) / 2 - 45) / 50, 0, 1));
    const delta = { p: 0, r: 0 };

    for (const [targetId, desired] of [['p', budget * shareP], ['r', budget * (1 - shareP)]]) {
      const st = wife.stakes.find((s) => s.to === targetId);
      const cur = st ? (st.amt * getStandaloneNetWorth(state, targetId)) / Math.max(1e6, st.base) : 0;
      if (cur > desired * 1.12) {
        const pulled = unstakeFraction(state, wId, targetId, 1 - desired / cur);
        delta[targetId] = -pulled;
      } else if (cur < desired) {
        const investAmt = Math.min(desired - cur, Math.max(0, wife.cash - wife.reserveBuffer));
        if (investAmt >= 2e5) {
          delta[targetId] = stakeBetween(state, wId, targetId, investAmt);
        }
      }
    }

    M.totalP += delta.p;
    M.totalR += delta.r;
    M.allocations.push({ wifeName: wife.name, shareP, delta });
  }

  M.settled = true;
  state.actors.p.charm *= 0.5;
  state.actors.r.charm *= 0.5;
  state.actors.p.meetingPrep = 0;
  state.actors.r.meetingPrep = 0;

  state.log.unshift({
    day: state.day,
    tag: 'P',
    priority: 'important',
    msg: `50-Day Meeting settled: YOU ${M.finalP.toFixed(0)} vs ${state.actors.r.name} ${M.finalR.toFixed(0)}`
  });
}

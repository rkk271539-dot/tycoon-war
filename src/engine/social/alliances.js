/**
 * Alliances (GDD 6.3):
 * Up to 4 members, bond & trust 60+ to join, 30-day lock, 85+ review, shared intel & betrayal risk.
 */

import { CONFIG } from '../../core/config.js';
import { getBond, getTrust, adjustRelation } from './relations.js';

export function getAlliance(state, actorId) {
  return state.alliances.find((a) => a.members.includes(actorId)) || null;
}

export function areAllied(state, a, b) {
  const al = getAlliance(state, a);
  return !!al && al.members.includes(b);
}

export function getTeamMembers(state, actorId) {
  const al = getAlliance(state, actorId);
  return al ? al.members : [actorId];
}

export function joinAlliance(state, proposerId, targetId, bypassCheck = false) {
  const existing = getAlliance(state, proposerId);
  const members = existing ? existing.members : [proposerId];
  if (getAlliance(state, targetId)) return { ok: false, error: 'Target already in an alliance' };
  if (members.length >= CONFIG.allianceMaxMembers) return { ok: false, error: 'Alliance full (max 4)' };

  if (!bypassCheck) {
    const okAll = members.every(
      (m) =>
        getBond(state, targetId, m) >= CONFIG.allianceMinBond &&
        getTrust(state, targetId, m) >= CONFIG.allianceMinTrust &&
        getTrust(state, m, targetId) >= CONFIG.allianceMinTrust
    );
    if (!okAll) {
      return { ok: false, error: 'Needs Bond & Mutual Trust 60+ with all alliance members' };
    }
  }

  if (existing) {
    existing.members.push(targetId);
    existing.joinedAt[targetId] = state.day;
  } else {
    const firstName = state.actors[proposerId].name.split(' ')[0];
    state.alliances.push({
      id: ++state.uid,
      name: `${firstName} Syndicate`,
      members: [proposerId, targetId],
      reviewDay: state.day,
      joinedAt: { [proposerId]: state.day, [targetId]: state.day }
    });
  }

  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'important',
    msg: `ALLIANCE: ${state.actors[proposerId].name} & ${state.actors[targetId].name} formed a coalition`
  });
  return { ok: true };
}

export function leaveAlliance(state, actorId) {
  const al = getAlliance(state, actorId);
  if (!al) return { ok: false, error: 'Not in an alliance' };
  const lockLeft = CONFIG.allianceLockDays - (state.day - (al.joinedAt[actorId] || al.reviewDay));
  if (lockLeft > 0) return { ok: false, error: `Alliance locked for ${lockLeft} more days` };

  al.members = al.members.filter((m) => m !== actorId);
  if (al.members.length < 2) {
    state.alliances = state.alliances.filter((x) => x.id !== al.id);
  }
  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'info',
    msg: `${state.actors[actorId].name} left ${al.name}`
  });
  return { ok: true };
}

export function stepAlliances(state, events) {
  for (const al of state.alliances.slice()) {
    // Daily alliance warmth
    for (let i = 0; i < al.members.length; i++) {
      for (let j = i + 1; j < al.members.length; j++) {
        adjustRelation(state, al.members[i], al.members[j], { bond: 0.55, mutualTrust: 0.35 });
      }
    }

    // 30-day review check
    if (state.day - al.reviewDay >= CONFIG.allianceLockDays) {
      let pairs = 0;
      let bondSum = 0;
      let trustSum = 0;
      for (let i = 0; i < al.members.length; i++) {
        for (let j = i + 1; j < al.members.length; j++) {
          const a = al.members[i];
          const b = al.members[j];
          pairs++;
          bondSum += getBond(state, a, b);
          trustSum += (getTrust(state, a, b) + getTrust(state, b, a)) / 2;
        }
      }
      const avgBond = bondSum / Math.max(1, pairs);
      const avgTrust = trustSum / Math.max(1, pairs);
      if (avgBond >= CONFIG.allianceReviewThreshold && avgTrust >= CONFIG.allianceReviewThreshold) {
        al.reviewDay = state.day;
        events?.emit('news', {
          day: state.day,
          tag: 'M',
          priority: 'info',
          msg: `${al.name} renewed (Bond ${avgBond.toFixed(0)}, Trust ${avgTrust.toFixed(0)})`
        });
      } else {
        state.alliances = state.alliances.filter((x) => x.id !== al.id);
        events?.emit('news', {
          day: state.day,
          tag: 'M',
          priority: 'important',
          msg: `${al.name} DISSOLVED: Bond (${avgBond.toFixed(0)}) / Trust (${avgTrust.toFixed(0)}) below 85`
        });
      }
    }
  }
}

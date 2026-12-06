/**
 * Wider World NPCs (~70 NPCs across Tier A, Tier B, Tier C) with promotion (GDD 4.2, 4.3).
 */

import { NPC_FIRST_NAMES, NPC_LAST_NAMES, NPC_ROLES, DISTRICTS } from '../../data/worldData.js';
import { clamp } from '../../util/math.js';
import { spendAP } from '../social/actionpoints.js';

export function createInitialNPCs(rng) {
  const npcs = [];
  const usedNames = new Set();
  let idCounter = 1;

  for (const group of NPC_ROLES) {
    for (let i = 0; i < group.count; i++) {
      let name = '';
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = `${rng.pick(NPC_FIRST_NAMES)} ${rng.pick(NPC_LAST_NAMES)}`;
        if (!usedNames.has(candidate)) {
          name = candidate;
          usedNames.add(candidate);
          break;
        }
      }
      if (!name) name = `${rng.pick(NPC_FIRST_NAMES)} ${rng.pick(NPC_LAST_NAMES)} ${idCounter}`;

      const female = ['Kavita', 'Neha', 'Riya', 'Pooja', 'Shruti', 'Deepika', 'Anjali', 'Nandini', 'Divya', 'Radhika', 'Meenakshi', 'Sunita', 'Tanya', 'Isha', 'Shreya', 'Komal'].some((fn) => name.startsWith(fn));

      npcs.push({
        id: `npc_${idCounter++}`,
        name,
        gender: female ? 'f' : 'm',
        role: group.role,
        tier: group.tier,
        homeDistrict: group.district,
        currentDistrict: group.district,
        wealth: group.baseWealth * rng.range(0.7, 1.5),
        reliability: Number((0.45 + rng() * 0.5).toFixed(2)),
        relationToPlayer: Math.round(32 + rng() * 25),
        traits: {
          greed: Number(rng().toFixed(2)),
          honesty: Number((0.3 + rng() * 0.65).toFixed(2)),
          loyalty: Number((0.3 + rng() * 0.65).toFixed(2)),
          ambition: Number((0.4 + rng() * 0.55).toFixed(2))
        },
        lastInteractedDay: 0
      });
    }
  }
  return npcs;
}

export function stepNPCs(state, rng) {
  // Tier A & B move around districts occasionally; aggregate market sentiment nudge
  for (const npc of state.npcs) {
    if (npc.tier === 'C' && rng() > 0.05) continue;
    if (npc.tier === 'B' && rng() > 0.20) continue;
    if (rng() < 0.35) {
      npc.currentDistrict = rng() < 0.55 ? npc.homeDistrict : rng.pick(DISTRICTS).id;
    }
    npc.wealth = Math.max(1e6, npc.wealth * (1 + (state.macro.gdpGrowth - 0.02) / 360 + (rng() - 0.48) * 0.004));
  }
}

export function interactWithNPC(state, actorId, npcId, action = 'meet') {
  const actor = state.actors[actorId];
  const npc = state.npcs.find((n) => n.id === npcId);
  if (!actor || !npc) return { ok: false, error: 'NPC not found' };

  const apRes = spendAP(state, actorId, 1);
  if (!apRes.ok) return apRes;

  // Promote NPC on direct player interaction (GDD 4.3)
  if (npc.tier === 'C') npc.tier = 'B';
  else if (npc.tier === 'B' && npc.relationToPlayer >= 55) npc.tier = 'A';

  npc.lastInteractedDay = state.day;
  npc.relationToPlayer = clamp(npc.relationToPlayer + 7, 0, 100);

  let rewardMsg = `Met ${npc.name} (${npc.role}). Relationship now ${npc.relationToPlayer}/100.`;

  // Role-specific perks
  if (action === 'tip' && (npc.role === 'Broker' || npc.role === 'Journalist' || npc.role === 'Regulator')) {
    const fee = 3e5;
    if (actor.cash < fee) return { ok: false, error: 'Needs ₹300K for private briefing' };
    actor.cash -= fee;
    // Give private info about an undervalued or overvalued company
    const sorted = [...state.companies].sort(
      (a, b) => Math.abs(b.fairValue - b.price) / b.price - Math.abs(a.fairValue - a.price) / a.price
    );
    const pickComp = sorted[0];
    if (pickComp) {
      const dir = pickComp.fairValue > pickComp.price ? 'UNDERVALUED' : 'OVERVALUED';
      const diffPct = Math.abs((pickComp.fairValue - pickComp.price) / pickComp.price * 100).toFixed(0);
      const intelEntry = {
        id: ++state.uid,
        day: state.day,
        source: `${npc.name} (${npc.role})`,
        reliability: Math.round(npc.reliability * 100),
        text: `Private note: ${pickComp.sym} (${pickComp.name}) appears ~${diffPct}% ${dir} vs fundamentals (Quality ${(pickComp.quality * 100).toFixed(0)}%).`
      };
      state.privateIntel.unshift(intelEntry);
      if (state.privateIntel.length > 25) state.privateIntel.pop();
      rewardMsg = intelEntry.text;
    }
  } else if (action === 'loan' && npc.role === 'Moneylender') {
    if (npc.relationToPlayer < 45) {
      return { ok: false, error: `${npc.name} wants Relationship 45+ before lending` };
    }
    const amt = 5e6;
    const rate = state.macro.rate + 0.11;
    const due = amt * (1 + rate * (45 / 360));
    actor.cash += amt;
    actor.loans.push({
      id: ++state.uid,
      type: 'moneylender',
      principal: amt,
      rate,
      remaining: due,
      dailyPayment: due / 45,
      startDay: state.day,
      dueDay: state.day + 45
    });
    rewardMsg = `Borrowed ₹5M from ${npc.name} (45-day private note).`;
  }

  state.log.unshift({ day: state.day, tag: 'M', priority: 'info', msg: rewardMsg });
  return { ok: true, msg: rewardMsg, npc };
}

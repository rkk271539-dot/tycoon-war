/**
 * Startup Funnel (Pre-Seed -> Seed -> Series A/B/C -> Exit/Fail) + Cap Tables + Wife Pitches (GDD 3.10).
 */

import { STARTUP_THEMES, WIFE_PITCH_THEMES } from '../../data/worldData.js';
import { clamp } from '../../util/math.js';
import { adjustRelation } from '../social/relations.js';

const STAGES = ['Pre-Seed', 'Seed', 'Series A', 'Series B', 'Series C'];

export function spawnStartup(state, rng, founderActorId = null, custom = null) {
  const theme = custom || rng.pick(STARTUP_THEMES);
  const npcs = state.npcs.filter((n) => n.role === 'Founder');
  const founderNpc = npcs.length ? rng.pick(npcs) : null;
  const stageIdx = custom?.stageIdx ?? 0;
  const baseVal = [4e6, 10e6, 28e6, 75e6, 180e6][stageIdx];
  // Outcome distribution tuned for 60% fail, 25% 1-2x, 12% 3-10x, 3% 20x+
  const roll = rng();
  let pmf = 0.28 + rng() * 0.25;
  if (roll > 0.97) pmf = 0.93 + rng() * 0.06;        // 3% unicorn
  else if (roll > 0.85) pmf = 0.74 + rng() * 0.14;   // 12% big winner
  else if (roll > 0.60) pmf = 0.56 + rng() * 0.14;   // 25% modest return

  const startup = {
    id: ++state.uid,
    name: `${theme.name} #${rng.int(10, 99)}`,
    sector: theme.sector || 'Tech',
    founderName: founderActorId ? state.actors[founderActorId].name : (founderNpc?.name || 'Aarav Shah'),
    founderId: founderActorId || founderNpc?.id || null,
    stageIdx,
    stage: STAGES[stageIdx],
    status: 'raising', // raising | active | exited | failed
    valuation: baseVal * rng.range(0.85, 1.25),
    askAmount: baseVal * rng.range(0.18, 0.28),
    raisedThisRound: 0,
    burnMonthly: baseVal * 0.045,
    cash: baseVal * 0.15,
    runwayMonths: 3.5,
    pmf, // hidden product-market fit 0..1
    noisySignal: clamp(pmf + (rng() - 0.5) * 0.35, 0.1, 0.98),
    diligenceBy: {}, // actorId -> true if DD paid
    capTable: { founder: 1.0 },
    roundInvestors: {},
    roundExpiryDay: state.day + 12,
    ageDays: 0
  };
  state.startups.push(startup);
  return startup;
}

export function launchOwnStartup(state, actorId, seedAmount, sector = 'Tech') {
  const actor = state.actors[actorId];
  if (!actor || seedAmount < 1e6) return { ok: false, error: 'Minimum ₹1M seed required' };
  if (actor.cash < seedAmount) return { ok: false, error: 'Not enough cash' };
  actor.cash -= seedAmount;
  const theme = state.rngRef ? { name: `${actor.firm.split(' ')[0]} Labs`, sector } : { name: 'Venture Labs', sector };
  const s = {
    id: ++state.uid,
    name: `${theme.name} ${Math.floor(seedAmount / 1e6)}M`,
    sector,
    founderName: actor.name,
    founderId: actorId,
    stageIdx: 1,
    stage: 'Seed',
    status: 'active',
    valuation: seedAmount * 1.4,
    askAmount: 0,
    raisedThisRound: 0,
    burnMonthly: seedAmount * 0.12,
    cash: seedAmount,
    runwayMonths: 8,
    pmf: 0.52 + (actor.skills?.ventureSense || 0.5) * 0.22,
    noisySignal: 0.65,
    diligenceBy: { [actorId]: true },
    capTable: { [actorId]: 1.0 },
    roundInvestors: {},
    roundExpiryDay: 0,
    ageDays: 0
  };
  state.startups.push(s);
  return { ok: true, startup: s };
}

export function investInStartup(state, actorId, startupId, amount) {
  const actor = state.actors[actorId];
  const st = state.startups.find((x) => x.id === startupId);
  if (!actor || !st || st.status !== 'raising') return { ok: false, error: 'Round not open' };
  const remaining = Math.max(0, st.askAmount - st.raisedThisRound);
  const investAmt = Math.min(amount, remaining);
  if (investAmt < 1e5) return { ok: false, error: 'Round already filled' };
  if (actor.cash < investAmt) return { ok: false, error: 'Not enough cash' };

  actor.cash -= investAmt;
  st.raisedThisRound += investAmt;
  st.cash += investAmt;
  st.roundInvestors[actorId] = (st.roundInvestors[actorId] || 0) + investAmt;

  // Close round when filled
  if (st.raisedThisRound >= st.askAmount * 0.99) {
    closeStartupRound(state, st);
  }
  return { ok: true, invested: investAmt };
}

function closeStartupRound(state, st) {
  const postMoney = st.valuation + st.raisedThisRound;
  const newEquityPool = st.raisedThisRound / postMoney;
  // Dilute existing cap table
  for (const holder of Object.keys(st.capTable)) {
    st.capTable[holder] *= (1 - newEquityPool);
  }
  for (const [invId, amt] of Object.entries(st.roundInvestors)) {
    const share = amt / postMoney;
    st.capTable[invId] = (st.capTable[invId] || 0) + share;
  }
  st.valuation = postMoney;
  st.roundInvestors = {};
  st.raisedThisRound = 0;
  st.status = 'active';
  st.runwayMonths = st.cash / Math.max(1e5, st.burnMonthly);
}

export function runDueDiligence(state, actorId, startupId) {
  const actor = state.actors[actorId];
  const st = state.startups.find((x) => x.id === startupId);
  const fee = 4e5;
  if (!actor || !st) return { ok: false, error: 'Startup not found' };
  if (st.diligenceBy[actorId]) return { ok: false, error: 'Already audited' };
  if (actor.cash < fee) return { ok: false, error: 'Needs ₹400K for due diligence' };
  actor.cash -= fee;
  st.diligenceBy[actorId] = true;
  return { ok: true, pmf: st.pmf };
}

/* Wife Startup Pitches (inherited v1 mechanic, upgraded) */
export function spawnWifePitch(state, rng) {
  const wId = rng.pick(['w', 'v']);
  const wife = state.actors[wId];
  const amt = rng.int(5, 18) * 1e6;
  const tiers = [
    { label: 'LOW', prob: 0.74, profitRatio: 0.50 },
    { label: 'MEDIUM', prob: 0.64, profitRatio: 0.60 },
    { label: 'HIGH', prob: 0.54, profitRatio: 0.75 }
  ];
  const tier = rng.pick(tiers);
  const name = rng.pick(WIFE_PITCH_THEMES);

  state.wifePitch = {
    id: ++state.uid,
    wifeId: wId,
    name,
    amt,
    riskLabel: tier.label,
    prob: tier.prob,
    profitRatio: tier.profitRatio,
    expDay: state.day + 6,
    inv: { p: 0, r: 0 },
    declined: false
  };
  state.nextWifePitchDay = state.day + rng.int(75, 110);
  state.log.unshift({
    day: state.day,
    tag: wId.toUpperCase(),
    priority: 'important',
    msg: `${wife.name} pitches a ₹${(amt / 1e6).toFixed(0)}M venture: ${name} (${tier.label} risk)`
  });
}

export function fundWifePitch(state, actorId, fraction) {
  const P = state.wifePitch;
  const actor = state.actors[actorId];
  if (!P || !actor) return { ok: false, error: 'No active pitch' };
  const remaining = P.amt - P.inv.p - P.inv.r;
  const amt = Math.min(remaining, P.amt * fraction);
  if (amt <= 0) return { ok: false, error: 'Pitch already funded' };
  if (actor.cash < amt) return { ok: false, error: 'Not enough cash' };

  actor.cash -= amt;
  P.inv[actorId] = (P.inv[actorId] || 0) + amt;
  adjustRelation(state, actorId, P.wifeId, { bond: 3, trust: 4 });
  if (P.inv.p + P.inv.r >= P.amt - 100) {
    launchWifeVenture(state);
  }
  return { ok: true, amt };
}

export function declineWifePitch(state, actorId) {
  const P = state.wifePitch;
  if (!P) return { ok: false, error: 'No active pitch' };
  if (actorId === 'p') P.declined = true;
  P.expDay = Math.min(P.expDay, state.day + 1);
  adjustRelation(state, actorId, P.wifeId, { bond: -2, trust: -3 });
  return { ok: true };
}

function launchWifeVenture(state) {
  const P = state.wifePitch;
  if (!P) return;
  state.wifeVentures.push({
    id: ++state.uid,
    wifeId: P.wifeId,
    name: P.name,
    prob: P.prob,
    profitRatio: P.profitRatio,
    inv: { ...P.inv },
    dueDay: state.day + 50
  });
  state.log.unshift({
    day: state.day,
    tag: 'M',
    priority: 'info',
    msg: `${P.name} launched with ₹${((P.inv.p + P.inv.r) / 1e6).toFixed(1)}M invested!`
  });
  state.wifePitch = null;
}

export function stepStartups(state, rng, events) {
  // Maintain active deal flow of 3-4 raising startups
  const raisingCount = state.startups.filter((s) => s.status === 'raising').length;
  if (raisingCount < 3 && rng() < 0.25) {
    spawnStartup(state, rng);
  }

  for (const st of state.startups) {
    if (st.status === 'exited' || st.status === 'failed') continue;
    st.ageDays++;

    if (st.status === 'raising') {
      // NPC angels occasionally chip in
      if (rng() < 0.18 && st.raisedThisRound < st.askAmount) {
        const npcChunk = Math.min(st.askAmount - st.raisedThisRound, st.askAmount * rng.range(0.15, 0.35));
        st.raisedThisRound += npcChunk;
        st.cash += npcChunk;
        st.roundInvestors.npc_syndicate = (st.roundInvestors.npc_syndicate || 0) + npcChunk;
        if (st.raisedThisRound >= st.askAmount * 0.99) closeStartupRound(state, st);
      } else if (state.day >= st.roundExpiryDay) {
        if (st.raisedThisRound > st.askAmount * 0.35) {
          closeStartupRound(state, st);
        } else {
          st.status = 'failed';
        }
      }
      continue;
    }

    // Active startup daily burn & traction
    const secDemand = state.sectors[st.sector]?.demand || 1;
    st.cash -= st.burnMonthly / 30;
    st.runwayMonths = Math.max(0, st.cash / Math.max(1e5, st.burnMonthly));

    // Valuation drift driven by PMF & sector
    const growthDrift = (st.pmf - 0.50) * 0.0045 + (secDemand - 1) * 0.002;
    st.valuation = Math.max(1e6, st.valuation * (1 + growthDrift + (rng() - 0.49) * 0.015));

    // Failure check: out of runway or poor PMF shock
    if (st.runwayMonths <= 0.3 && st.stageIdx < 4) {
      if (st.pmf > 0.52 && rng() < 0.65) {
        // Opens next funding round
        st.stageIdx = Math.min(4, st.stageIdx + 1);
        st.stage = STAGES[st.stageIdx];
        st.status = 'raising';
        st.askAmount = st.valuation * 0.22;
        st.raisedThisRound = 0;
        st.roundExpiryDay = state.day + 10;
        st.burnMonthly *= 1.45;
      } else {
        st.status = 'failed';
        if (st.capTable.p) {
          events?.emit('news', { day: state.day, tag: 'P', priority: 'important', msg: `Startup ${st.name} shut down (out of runway)` });
        }
      }
      continue;
    }

    // Exit check (IPO or acquisition) for mature high-PMF startups
    if (st.ageDays > 45 && ((st.pmf > 0.72 && rng() < 0.015) || (st.stageIdx >= 3 && rng() < 0.012))) {
      st.status = 'exited';
      const exitMult = st.pmf > 0.9 ? rng.range(3.5, 6.5) : st.pmf > 0.75 ? rng.range(1.8, 3.2) : rng.range(1.1, 1.7);
      const exitVal = st.valuation * exitMult;
      for (const [holder, share] of Object.entries(st.capTable)) {
        if (state.actors[holder]) {
          const payout = exitVal * share;
          state.actors[holder].cash += payout;
          if (holder === 'p') {
            events?.emit('news', {
              day: state.day,
              tag: 'P',
              priority: 'important',
              msg: `STARTUP EXIT! ${st.name} acquired/IPO'd! Your payout: ₹${(payout / 1e6).toFixed(2)}M`
            });
          }
        }
      }
    }
  }

  // Prune old failed/exited startups after 30 days
  state.startups = state.startups.filter(
    (s) => s.status === 'raising' || s.status === 'active' || s.ageDays < 180
  );

  // Wife pitch & ventures step
  if (!state.wifePitch && state.day >= state.nextWifePitchDay) {
    spawnWifePitch(state, rng);
  }
  if (state.wifePitch) {
    const P = state.wifePitch;
    const rem = P.amt - P.inv.p - P.inv.r;
    if (state.day >= P.expDay - 1 && rem > 100) {
      const r = state.actors.r;
      const bond = state.relations.bond[[P.wifeId, 'r'].sort().join('')] || 40;
      if (bond >= 40 && r.cash > rem * 1.4) {
        r.cash -= rem;
        P.inv.r += rem;
        adjustRelation(state, 'r', P.wifeId, { bond: 3, trust: 4 });
        state.log.unshift({ day: state.day, tag: 'R', priority: 'info', msg: `${r.name} funded ₹${(rem / 1e6).toFixed(1)}M of ${P.name}` });
      }
    }
    if (state.wifePitch && state.day >= P.expDay) {
      if (P.inv.p + P.inv.r > 0) launchWifeVenture(state);
      else {
        state.log.unshift({ day: state.day, tag: 'M', priority: 'info', msg: `${P.name} pitch lapsed unfunded` });
        state.wifePitch = null;
      }
    }
  }

  for (const v of state.wifeVentures.slice()) {
    if (state.day >= v.dueDay) {
      state.wifeVentures = state.wifeVentures.filter((x) => x.id !== v.id);
      const wife = state.actors[v.wifeId];
      const ok = rng() < v.prob;
      for (const id of ['p', 'r']) {
        const amt = v.inv[id];
        if (!amt) continue;
        if (ok) {
          const profit = amt * v.profitRatio;
          state.actors[id].cash += amt + profit * 0.5;
          wife.cash += profit * 0.5;
          adjustRelation(state, id, v.wifeId, { bond: 6, trust: 6, respect: 5 });
          state.actors[id].charm = clamp(state.actors[id].charm + 10, 0, 100);
          events?.emit('news', {
            day: state.day,
            tag: id.toUpperCase(),
            priority: 'important',
            msg: `${v.name} SUCCEEDED! ${state.actors[id].name} +₹${(profit * 0.5 / 1e6).toFixed(2)}M, ${wife.name} +₹${(profit * 0.5 / 1e6).toFixed(2)}M`
          });
        } else {
          state.actors[id].cash += amt * 0.75;
          adjustRelation(state, id, v.wifeId, { bond: -1, trust: -2 });
          events?.emit('news', {
            day: state.day,
            tag: id.toUpperCase(),
            priority: 'info',
            msg: `${v.name} failed; investors recovered 75%`
          });
        }
      }
    }
  }
}

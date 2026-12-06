/**
 * Daily Tick Pipeline (GDD 8.4):
 * Fixed 11-step deterministic sequence.
 */

import { CORE_IDS, AI_CORE_IDS, CONFIG } from '../core/config.js';
import { createRng } from '../core/rng.js';
import { getCalendarInfo } from '../core/clock.js';
import { stepMacro } from './economy/macro.js';
import { stepSectors } from './economy/sectors.js';
import { stepCompanies } from './economy/companies.js';
import { stepMarkets } from './economy/market.js';
import { stepBondsAndFDs } from './economy/bonds.js';
import { stepCreditAndMargin } from './economy/credit.js';
import { stepRealEstate } from './economy/realestate.js';
import { stepStartups } from './economy/startups.js';
import { stepBusinesses } from './economy/operations.js';
import { stepTaxesAndAudits } from './economy/tax.js';
import { getActorNetWorth } from './economy/networth.js';
import { resetDailyAP } from './social/actionpoints.js';
import { stepRelations } from './social/relations.js';
import { stepAlliances, areAllied } from './social/alliances.js';
import { stepPartnerships } from './social/partnerships.js';
import { stepRumours } from './social/rumours.js';
import { startMeeting, autoSettleMeeting } from './social/meetings.js';
import { listNextBusiness, advanceAuctionRound, settleAuction } from './deals/auctions.js';
import { stepOffers } from './deals/offers.js';
import { stepNPCs } from './world/npcs.js';
import { refreshCityOpportunities } from './world/city.js';
import { stepWorldEvents } from './world/events.js';
import { stepRegulator } from './world/regulator.js';
import { checkVictory } from './victory.js';
import { recordNetWorthHistory } from './world.js';
import { runAgentTurn } from '../ai/agent.js';

export function stepDay(state, commandsRegistry, events) {
  if (state.over || state.meeting) return state;

  const rng = createRng(state);
  state.rngRef = rng;

  // Ensure every emitted news item is recorded in state.log AND forwarded to UI listeners
  const newsSink = {
    emit(evt, payload) {
      if (evt === 'news' && payload) {
        state.log.unshift(payload);
      }
      events?.emit(evt, payload);
    }
  };

  // Snapshot net worth before tick
  const nwBefore = {};
  for (const id of CORE_IDS) nwBefore[id] = getActorNetWorth(state, id);

  // 1. Advance clock & update macro
  state.day++;
  const cal = getCalendarInfo(state.day);
  stepMacro(state, rng, newsSink);

  // 2. Update sector demand
  stepSectors(state, rng);

  // 3. Update companies (revenue, costs, quarterly earnings)
  stepCompanies(state, rng, newsSink);

  // 4. AI agents act in randomized order each day (fairness: no fixed first-mover bias)
  const order = [...AI_CORE_IDS].sort(() => rng() - 0.5);
  const dispatch = (st, cmd) => commandsRegistry.dispatch(st, cmd, { events: newsSink });
  for (const aiId of order) {
    runAgentTurn(state, aiId, rng, dispatch);
  }

  // 5. Price formation (fair value pull + order imbalance + news + noise)
  stepMarkets(state, rng);

  // 6. Cash flows: businesses, real estate, bonds/FDs, credit/margin calls, startups, partnerships, taxes
  stepBusinesses(state);
  stepRealEstate(state, rng, newsSink);
  stepBondsAndFDs(state, rng, newsSink);
  stepCreditAndMargin(state, newsSink);
  stepStartups(state, rng, newsSink);
  stepPartnerships(state, rng);
  stepTaxesAndAudits(state, rng, newsSink);

  // 7. Deals: auction rounds (on days 1, 3, 5 like v1), deadlines & offer expiry
  for (const U of state.auctions.slice()) {
    const elapsed = state.day - U.startDay;
    if (state.day >= U.expDay || CORE_IDS.some((k) => U.bids[k] >= U.spec.reserve)) {
      settleAuction(state, U.id, newsSink);
    } else if ((elapsed === 1 || elapsed === 3 || elapsed === 5) && U.round < 3) {
      advanceAuctionRound(state, U.id, newsSink);
    }
  }
  if (rng() < 0.08) {
    listNextBusiness(state, rng, newsSink);
  }
  stepOffers(state);

  // 8. Social update: relationships, alliances, rumours, AP reset, city opportunities
  const nwAfter = {};
  for (const id of CORE_IDS) nwAfter[id] = getActorNetWorth(state, id);
  stepRelations(state, nwBefore, nwAfter, rng, areAllied);
  stepAlliances(state, newsSink);
  stepRumours(state);
  resetDailyAP(state);

  // 9. World NPCs, city daily refresh, world events & regulator
  stepNPCs(state, rng);
  if (cal.dayOfMonth % 2 === 1) {
    refreshCityOpportunities(state, rng);
  }
  stepWorldEvents(state, rng, newsSink);
  stepRegulator(state, rng, newsSink);

  // 10. Victory check & history record
  checkVictory(state);
  recordNetWorthHistory(state);

  // 11. 50-Day Business Meeting check
  if (!state.over && cal.isMeetingDay) {
    startMeeting(state);
    if (state.config.alertsMode === 'off') {
      autoSettleMeeting(state, rng);
      state.meeting = null;
      newsSink.emit('news', { day: state.day, tag: 'P', priority: 'info', msg: '50-Day Meeting auto-settled (Alerts Off)' });
    } else {
      newsSink.emit('news', {
        day: state.day,
        tag: 'P',
        priority: 'critical',
        msg: '50-Day Business Meeting begins! Present your pitch to the wives.'
      });
    }
  }

  // Trim log
  if (state.log.length > CONFIG.maxLogEntries) {
    state.log.length = CONFIG.maxLogEntries;
  }

  delete state.rngRef;
  return state;
}

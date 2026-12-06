/**
 * Goal-Driven Rival & Wife Agent Engine (GDD 5.2 - 5.9).
 * Implements: PERCEIVE -> BELIEVE -> REMEMBER -> GOAL -> PLAN -> CHOOSE -> ACT
 * All actions execute through the exact same command registry as the player.
 */

import { clamp, softmaxPick } from '../util/math.js';
import { getAgentDifficulty } from './difficulty.js';
import { getActorNetWorth, getStockPortfolioValue, getFDValue } from '../engine/economy/networth.js';
import { getBond, getTrust, pairKey } from '../engine/social/relations.js';
import { getAlliance, areAllied, getTeamMembers } from '../engine/social/alliances.js';
import { getMaxBankLimit } from '../engine/economy/credit.js';
import { REAL_ESTATE_CATALOG } from '../data/businesses.js';
import { CORE_IDS } from '../core/config.js';

function ensureAgentBrain(state, actorId) {
  if (!state.aiBrains[actorId]) {
    state.aiBrains[actorId] = {
      beliefs: {
        playerFavSector: 'Tech',
        playerCashRatio: 0.5,
        playerAggression: 0.3,
        estimatedPlayerNW: 55e6
      },
      memory: {
        grudges: {},
        gratitude: {}
      },
      lastCourtedDay: {},
      lastCourtAction: {},
      activePlan: null,
      goal: 'GROW_WEALTH',
      lastInspect: {
        goal: 'GROW_WEALTH',
        plan: 'None',
        topActions: []
      }
    };
  }
  return state.aiBrains[actorId];
}

function updateBeliefs(state, actorId, brain, diff, rng) {
  const playerNW = getActorNetWorth(state, 'p');
  const noise = 1 + (rng() - 0.5) * diff.beliefNoise * 2;
  brain.beliefs.estimatedPlayerNW = playerNW * noise;

  const p = state.actors.p;
  brain.beliefs.playerCashRatio = clamp(p.cash / Math.max(1e6, playerNW), 0, 1);

  // Track player's dominant stock sector
  const secVal = {};
  for (const [sym, qty] of Object.entries(p.stocks)) {
    const c = state.companyMap[sym];
    if (c) secVal[c.sector] = (secVal[c.sector] || 0) + qty * c.price;
  }
  const topSec = Object.entries(secVal).sort((a, b) => b[1] - a[1])[0];
  if (topSec) brain.beliefs.playerFavSector = topSec[0];
}

function updateGoalAndPlan(state, actorId, brain, rng) {
  const actor = state.actors[actorId];
  const traits = actor.traits || {};
  const myTeamNW = getTeamMembers(state, actorId).reduce((s, id) => s + getActorNetWorth(state, id), 0);
  const oppId = actorId === 'r' || actorId === 'v' ? 'p' : 'r';
  const oppTeamNW = getTeamMembers(state, oppId).reduce((s, id) => s + getActorNetWorth(state, id), 0);
  const ratio = myTeamNW / Math.max(1e6, oppTeamNW);

  if (actor.cash < actor.reserveBuffer * 0.4) {
    brain.goal = 'RAISE_LIQUIDITY';
  } else if (actorId === 'w' || actorId === 'v') {
    brain.goal = state.macro.regime === 'Recession' ? 'PROTECT_CAPITAL' : 'BUILD_PORTFOLIO_&_VENTURES';
  } else if (ratio < 0.7) {
    brain.goal = 'CATCH_UP_AGGRESSIVE';
  } else if (ratio > 2.5) {
    brain.goal = 'PROTECT_LEAD_&_CONSOLIDATE';
  } else {
    brain.goal = 'OUTPACE_RIVAL';
  }

  // Multi-day plan selection
  if (!brain.activePlan || state.day >= brain.activePlan.expiresDay) {
    if (actorId === 'r') {
      const targetWife = getBond(state, 'r', 'w') < 62 ? 'w' : 'v';
      if (state.macro.regime === 'Recession') {
        brain.activePlan = { name: 'Recovery & Distressed Buy', type: 'recovery', expiresDay: state.day + 18 };
      } else if ((actor.archetype === 'showman' || rng() < 0.35) && getBond(state, 'r', targetWife) < 75) {
        brain.activePlan = { name: `Win ${state.actors[targetWife].name}'s Trust`, type: 'court_wife', target: targetWife, expiresDay: state.day + 16 };
      } else if (actor.archetype === 'fox' || traits.honesty < 0.35) {
        brain.activePlan = { name: 'Isolate & Outbid Opponent', type: 'isolate', expiresDay: state.day + 15 };
      } else if (state.businesses.length > 0 && traits.aggression > 0.65) {
        brain.activePlan = { name: 'Creeping Business Takeover', type: 'takeover', expiresDay: state.day + 16 };
      } else {
        brain.activePlan = { name: 'Value & Growth Compounding', type: 'compound', expiresDay: state.day + 14 };
      }
    } else {
      brain.activePlan = {
        name: actor.style === 'Dealmaker' ? 'Estate & Deal Syndication' : 'Venture & Fair-Value Growth',
        type: 'wife_growth',
        expiresDay: state.day + 14
      };
    }
  }
}

function buildCandidates(state, actorId, brain) {
  const actor = state.actors[actorId];
  const traits = actor.traits || {};
  const skills = actor.skills || {};
  const m = state.macro;
  const freeCash = Math.max(0, actor.cash - actor.reserveBuffer);
  const candidates = [];

  // 1. Hold / Pass baseline
  candidates.push({
    label: 'Hold cash & observe market',
    utility: actor.cash < actor.reserveBuffer ? 35 : 8,
    cmd: null
  });

  // 2. Break FD / Sell losing assets if cash-tight
  if (actor.cash < actor.reserveBuffer * 0.6 && actor.fds.length > 0) {
    candidates.push({
      label: 'Break FDs for liquidity',
      utility: 55,
      cmd: { type: 'FD_BREAK', actor: actorId }
    });
  }

  // 3. Early loan repayment if flush with cash
  if (actor.loans.length > 0 && actor.cash > actor.loans[0].remaining + actor.reserveBuffer + 6e6) {
    candidates.push({
      label: 'Repay loan early to save interest',
      utility: 26 + (traits.patience || 0.5) * 14,
      cmd: { type: 'LOAN_REPAY', actor: actorId, loanId: actor.loans[0].id, amount: 0 }
    });
  }

  // 4. Stock buys (fundamental fair-value + sector demand + diversification caps)
  const myNW = Math.max(1e6, getActorNetWorth(state, actorId));
  const curStockVal = getStockPortfolioValue(state, actorId);
  const maxStockAlloc = myNW * (0.28 + (traits.riskAppetite || 0.5) * 0.25);

  if (freeCash > 2e6 && curStockVal < maxStockAlloc) {
    const analysisAccuracy = actorId === 'w' || actorId === 'v'
      ? (skills.analysis || 0.8)
      : 0.72;
    const scoredStocks = state.companies
      .map((c) => {
        const heldVal = (actor.stocks[c.sym] || 0) * c.price;
        if (heldVal >= myNW * 0.14) return { c, score: -1 };
        const upside = (c.fairValue - c.price) / Math.max(1, c.price);
        const secBoost = ((state.sectors[c.sector]?.demand || 1) - 1) * 0.25;
        const prefBoost = actor.expertiseSectors?.includes(c.sector) ? 0.04 : 0;
        const score = upside * analysisAccuracy + secBoost + prefBoost + c.trend * 0.005;
        return { c, score };
      })
      .sort((a, b) => b.score - a.score);

    const best = scoredStocks[0];
    if (best && best.score > 0.04) {
      const room = Math.max(0, Math.min(freeCash * 0.18, maxStockAlloc - curStockVal, myNW * 0.10));
      const qty = Math.floor(room / best.c.price);
      if (qty >= 10) {
        candidates.push({
          label: `Buy ${qty} ${best.c.sym} (upside ${(best.score * 100).toFixed(0)}%)`,
          utility: 24 + Math.min(25, best.score * 65) + (traits.greed || 0.5) * 8,
          cmd: { type: 'STOCK_BUY', actor: actorId, sym: best.c.sym, qty }
        });
      }
    }
  }

  // Sell overvalued / weak stocks
  for (const [sym, qty] of Object.entries(actor.stocks)) {
    const c = state.companyMap[sym];
    if (!c || qty <= 0) continue;
    const overval = (c.price - c.fairValue) / Math.max(1, c.fairValue);
    if (overval > 0.12 || c.trend < -1.8) {
      candidates.push({
        label: `Take profit / trim ${sym}`,
        utility: 28 + Math.max(0, overval) * 65,
        cmd: { type: 'STOCK_SELL', actor: actorId, sym, qty: Math.ceil(qty * 0.5) }
      });
      break;
    }
  }

  // 5. Mutual Funds / Bonds / FDs (safety & rate awareness)
  if (freeCash > 4e6) {
    if (m.regime === 'Recession' || m.rate >= 0.075) {
      candidates.push({
        label: 'Park surplus in Fixed Deposit / Sovereign Bond',
        utility: 24 + (1 - (traits.riskAppetite || 0.5)) * 22 + (m.rate - 0.05) * 200,
        cmd: { type: 'FD_OPEN', actor: actorId, amount: Math.min(freeCash * 0.25, 6e6) }
      });
    } else if (m.mood > 0) {
      candidates.push({
        label: 'Allocate to Bharat 50 Index Fund',
        utility: 20 + (traits.patience || 0.5) * 16,
        cmd: { type: 'FUND_BUY', actor: actorId, fundId: 'IDX50', amount: Math.min(freeCash * 0.22, 5e6) }
      });
    }
  }

  // 6. Real Estate (thrives when rates are low!)
  if (freeCash > 16e6) {
    const prop = REAL_ESTATE_CATALOG.find((x) => x.type === 'property' && x.price * state.estatePriceIndex < freeCash * 0.6);
    if (prop) {
      const rateBonus = (0.068 - m.rate) * 350;
      candidates.push({
        label: `Acquire ${prop.name}`,
        utility: 22 + rateBonus + (actor.expertiseSectors?.includes('Estate') ? 16 : 0),
        cmd: { type: 'ASSET_BUY', actor: actorId, catalogId: prop.id }
      });
    }
  }

  // 7. Startups (Wives & ambitious rivals launch or invest in raising startups)
  if (freeCash > 3e6) {
    const raising = state.startups
      .filter((s) => s.status === 'raising' && s.raisedThisRound < s.askAmount)
      .sort((a, b) => (b.diligenceBy[actorId] ? b.pmf : b.noisySignal) - (a.diligenceBy[actorId] ? a.pmf : a.noisySignal))[0];
    if (raising) {
      const estPmf = raising.diligenceBy[actorId] ? raising.pmf : raising.noisySignal;
      const amt = Math.min(freeCash * 0.2, raising.askAmount - raising.raisedThisRound, 4e6);
      if (amt >= 5e5 && estPmf > 0.54) {
        const wifeBonus = (skills.ventureSense || 0.5) * 18;
        candidates.push({
          label: `Back startup ${raising.name}`,
          utility: 24 + (estPmf - 0.5) * 70 + wifeBonus,
          cmd: { type: 'STARTUP_INVEST', actor: actorId, startupId: raising.id, amount: amt }
        });
      }
    }
    if ((actorId === 'w' || actorId === 'v') && freeCash > 7e6 && state.startups.filter((s) => s.founderId === actorId).length < 2) {
      candidates.push({
        label: `Launch venture from ${actor.firm}`,
        utility: 25 + (skills.ventureSense || 0.7) * 16,
        cmd: { type: 'STARTUP_LAUNCH', actor: actorId, seedAmount: 2.5e6, sector: actor.expertiseSectors?.[0] || 'Tech' }
      });
    }
  }

  // 8. Raw material restock for manufacturing businesses
  const mfgCount = state.businesses.filter((b) => b.mfg && b.sh[actorId]).length;
  if (mfgCount > 0 && actor.raw < mfgCount * 20 && actor.cash > 2.5e6) {
    candidates.push({
      label: 'Restock manufacturing raw material',
      utility: 68,
      cmd: { type: 'RAW_BUY', actor: actorId, units: mfgCount * 30 }
    });
  }

  // 9. Business Auctions (strategic bidding)
  if (state.auctions.length > 0 && freeCash > 2e6) {
    const U = state.auctions[0];
    const myBid = U.bids[actorId] || 0;
    const cap = freeCash * 0.45;
    if (myBid < cap && U.bids[actorId] < U.spec.reserve * 0.75) {
      const bidAmt = Math.min(cap - myBid, Math.max(1e6, U.spec.reserve * 0.25));
      if (bidAmt >= 1e6) {
        candidates.push({
          label: `Bid ₹${(bidAmt / 1e6).toFixed(1)}M on ${U.spec.name}`,
          utility: 38 + (traits.aggression || 0.5) * 15,
          cmd: { type: 'AUCTION_BID', actor: actorId, auctionId: U.id, amount: Math.round(bidAmt / 1e5) * 1e5 }
        });
      }
    }
  }

  // 10. Share blocks / Hostile takeover
  if (state.businesses.length > 0 && freeCash > 5e6 && state.day > 8) {
    const targetBiz = state.businesses.find((b) => (b.sh[actorId] || 0) < 0.9 && Object.keys(b.sh).some((k) => k !== actorId));
    if (targetBiz) {
      const holders = Object.keys(targetBiz.sh).filter((k) => k !== actorId && !(actorId === 'r' && k === 'v'));
      const targetHolder = holders.includes('p') && actorId === 'r' ? 'p' : holders[0];
      if (targetHolder) {
        const pct = Math.min(targetBiz.sh[targetHolder], 0.10);
        const forcePrice = pct * targetBiz.v * 1.20;
        if (actorId === 'r' && traits.aggression > 0.6 && actor.cash > forcePrice * 1.8 && state.day - (state.lastHostileDay || -99) > 40) {
          candidates.push({
            label: `Force 10% takeover of ${targetBiz.n} from ${state.actors[targetHolder].name}`,
            utility: 32 + traits.aggression * 24,
            cmd: { type: 'BIZ_FORCE_BUY', actor: actorId, bizId: targetBiz.id, sellerId: targetHolder }
          });
        } else if (targetHolder !== 'p') {
          candidates.push({
            label: `Buy 10% of ${targetBiz.n} from ${state.actors[targetHolder].name}`,
            utility: 26 + (traits.greed || 0.5) * 12,
            cmd: { type: 'BIZ_BUY_BLOCK', actor: actorId, bizId: targetBiz.id, sellerId: targetHolder }
          });
        } else if (state.offers.length < 4 && !state.offers.some((o) => o.bizId === targetBiz.id && o.from === actorId)) {
          candidates.push({
            label: `Send share offer to Player for ${targetBiz.n}`,
            utility: 25,
            cmd: { type: 'SEND_SHARE_OFFER', actor: actorId, bizId: targetBiz.id, targetId: 'p', pct, price: pct * targetBiz.v * 1.07 }
          });
        }
      }
    }
  }

  // 11. Courting the wives & social strategy (AP-aware + 4-day cooldown to prevent spam)
  if (actor.ap >= 1) {
    if (actorId === 'r') {
      const targetWife = brain.activePlan?.target || (getBond(state, 'r', 'w') < 65 ? 'w' : 'v');
      const daysSince = state.day - (brain.lastCourtedDay?.[targetWife] ?? -10);
      if (daysSince >= 4) {
        const lastAct = brain.lastCourtAction?.[targetWife];
        const ladder = freeCash > 5e6 && getBond(state, 'r', targetWife) > 45
          ? ['coinvest', 'advice', 'tip', 'lunch', 'intro']
          : ['advice', 'lunch', 'tip', 'intro'];
        const actionId = ladder.find((x) => x !== lastAct) || ladder[0];
        const isCourtPlan = brain.activePlan?.type === 'court_wife';
        candidates.push({
          label: `Court ${state.actors[targetWife].name} (${actionId})`,
          utility: 24 + (isCourtPlan ? 18 : 0) + (actor.archetype === 'showman' ? 12 : 0),
          cmd: { type: 'COURT_ACTION', actor: actorId, targetId: targetWife, actionId }
        });
      }

      // Propose partnership with wife if eligible
      if (getBond(state, 'r', targetWife) >= 52 && getTrust(state, targetWife, 'r') >= 50 && freeCash > 5e6 && actor.ap >= 2) {
        candidates.push({
          label: `Propose JV partnership with ${state.actors[targetWife].name}`,
          utility: 44,
          cmd: { type: 'PARTNERSHIP_PROPOSE', actor: actorId, partnerId: targetWife, sector: 'Tech', capital: 6e6 }
        });
      }

      // Low-impact rumour (only if dishonest archetype & max once every 8 days)
      if (traits.honesty < 0.4 && actor.ap >= 1 && state.day - (brain.lastRumourDay ?? -10) >= 8) {
        const aud = getBond(state, 'r', 'w') > 30 ? 'w' : 'v';
        candidates.push({
          label: `Plant rumour about Player to ${state.actors[aud].name}`,
          utility: 12 + (1 - traits.honesty) * 14,
          cmd: { type: 'RUMOUR_SPREAD', actor: actorId, targetId: 'p', audienceId: aud }
        });
      }
    } else {
      // Wives also network & build deals (cooldown 5 days)
      const partnerTarget = actorId === 'w' ? 'p' : 'r';
      if (freeCash > 5e6 && actor.ap >= 1 && state.day - (brain.lastCourtedDay?.[partnerTarget] ?? -10) >= 5) {
        candidates.push({
          label: `Meet with ${state.actors[partnerTarget].name}`,
          utility: 18,
          cmd: { type: 'MEET_PERSON', actor: actorId, targetId: partnerTarget }
        });
      }
    }
  }

  // 12. Alliance formation
  if (!getAlliance(state, actorId)) {
    const allyCand = CORE_IDS.find(
      (x) => x !== actorId && !getAlliance(state, x) && getBond(state, actorId, x) >= 62 && getTrust(state, x, actorId) >= 60
    );
    if (allyCand) {
      candidates.push({
        label: `Propose alliance to ${state.actors[allyCand].name}`,
        utility: 36,
        cmd: allyCand === 'p'
          ? { type: 'SEND_ALLY_OFFER', actor: actorId, targetId: 'p' }
          : { type: 'ALLY_JOIN', actor: actorId, targetId: allyCand }
      });
    }
  }

  // 13. Pre-meeting prep if 50-day meeting is close
  if (actorId === 'r' && 50 - (state.day % 50) <= 10 && freeCash > 3.5e6 && actor.ap >= 1 && actor.charm < 70) {
    candidates.push({
      label: 'Rehearse pitch for 50-Day Meeting',
      utility: 42,
      cmd: { type: 'MEETING_PREP', actor: actorId, mode: 'rehearse' }
    });
  }

  return candidates;
}

export function runAgentTurn(state, actorId, rng, dispatch) {
  const actor = state.actors[actorId];
  if (!actor) return;
  const brain = ensureAgentBrain(state, actorId);
  const diff = getAgentDifficulty(state, actorId);

  // 1. PERCEIVE & BELIEVE
  updateBeliefs(state, actorId, brain, diff, rng);

  // 2. GOAL & PLAN
  updateGoalAndPlan(state, actorId, brain, rng);

  // 3. CHOOSE & ACT (up to 2 actions per day within AP & cash)
  const steps = actorId === 'r' ? 2 : 1;
  for (let step = 0; step < steps; step++) {
    const candidates = buildCandidates(state, actorId, brain).slice(0, diff.candidateBudget);
    const sorted = [...candidates].sort((a, b) => b.utility - a.utility);

    if (step === 0) {
      brain.lastInspect = {
        goal: brain.goal,
        plan: brain.activePlan?.name || 'None',
        topActions: sorted.slice(0, 3).map((x) => ({ label: x.label, score: Number(x.utility.toFixed(1)) }))
      };
    }

    let chosen = null;
    if (rng() < diff.mistakeChance && sorted.length > 1) {
      chosen = rng.pick(sorted.slice(1));
    } else {
      chosen = softmaxPick(sorted, (c) => c.utility, diff.temperature * 20, rng);
    }

    if (chosen && chosen.cmd) {
      const res = dispatch(state, chosen.cmd);
      if (res.ok) {
        if (chosen.cmd.type === 'BIZ_FORCE_BUY') state.lastHostileDay = state.day;
        if (chosen.cmd.type === 'COURT_ACTION') {
          brain.lastCourtedDay[chosen.cmd.targetId] = state.day;
          brain.lastCourtAction[chosen.cmd.targetId] = chosen.cmd.actionId;
        }
        if (chosen.cmd.type === 'MEET_PERSON') {
          brain.lastCourtedDay[chosen.cmd.targetId] = state.day;
        }
        if (chosen.cmd.type === 'RUMOUR_SPREAD') {
          brain.lastRumourDay = state.day;
        }
      }
    }
  }
}

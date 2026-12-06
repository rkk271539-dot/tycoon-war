/**
 * Credit & Debt System (GDD 3.11):
 * Credit score (300-900), Bank term loans, Working capital, Mortgages, Margin loans (with margin calls!), NBFC, Moneylenders.
 */

import { clamp } from '../../util/math.js';
import { getStockPortfolioValue, getRealEstateValue, getActorNetWorth } from './networth.js';

export function getCreditSpread(score) {
  if (score >= 800) return 0.018;
  if (score >= 720) return 0.028;
  if (score >= 650) return 0.042;
  if (score >= 550) return 0.065;
  return 0.095;
}

export function getMaxBankLimit(state, actorId) {
  const actor = state.actors[actorId];
  const nw = Math.max(0, getActorNetWorth(state, actorId));
  const scoreMult = clamp((actor.creditScore - 350) / 500, 0.2, 1.0);
  const liqMult = clamp(state.macro.liquidity / 70, 0.4, 1.25);
  return Math.min(60e6, nw * 0.65 * scoreMult * liqMult);
}

export function getMaxMarginLimit(state, actorId) {
  const stockVal = getStockPortfolioValue(state, actorId);
  return stockVal * 0.55;
}

export function getMaxMortgageLimit(state, actorId) {
  const propVal = getRealEstateValue(state, actorId, true);
  return propVal * 0.70;
}

export function takeLoan(state, actorId, type, amount) {
  const actor = state.actors[actorId];
  if (!actor || amount <= 0) return { ok: false, error: 'Invalid loan request' };

  const existingOfType = actor.loans.filter((l) => l.type === type);
  if (type === 'bank' && existingOfType.length > 0) {
    return { ok: false, error: 'Repay existing bank term loan first' };
  }
  if (type === 'bank' && state.day < actor.loanCooldown) {
    return { ok: false, error: `Bank cooldown until Day ${actor.loanCooldown}` };
  }

  let limit = 0;
  let rate = state.macro.rate;
  let termDays = 100;

  if (type === 'bank') {
    limit = getMaxBankLimit(state, actorId);
    rate += getCreditSpread(actor.creditScore);
    termDays = 100;
  } else if (type === 'margin') {
    const used = existingOfType.reduce((s, l) => s + l.remaining, 0);
    limit = Math.max(0, getMaxMarginLimit(state, actorId) - used);
    rate += 0.035;
    termDays = 90;
  } else if (type === 'mortgage') {
    const used = existingOfType.reduce((s, l) => s + l.remaining, 0);
    limit = Math.max(0, getMaxMortgageLimit(state, actorId) - used);
    rate += 0.02;
    termDays = 240;
  } else if (type === 'nbfc') {
    limit = Math.min(25e6, Math.max(5e6, getActorNetWorth(state, actorId) * 0.35));
    rate += 0.09;
    termDays = 60;
  } else if (type === 'working') {
    const hasBiz = state.businesses.some((b) => (b.sh[actorId] || 0) >= 0.25);
    if (!hasBiz) return { ok: false, error: 'Requires 25%+ ownership in a business' };
    limit = 20e6;
    rate += 0.045;
    termDays = 90;
  } else {
    return { ok: false, error: 'Unknown loan type' };
  }

  if (amount > limit) {
    return { ok: false, error: `Exceeds limit (${(limit / 1e6).toFixed(1)}M)` };
  }

  const totalDue = amount * (1 + rate * (termDays / 360));
  actor.cash += amount;
  actor.loans.push({
    id: ++state.uid,
    type,
    principal: amount,
    rate,
    remaining: totalDue,
    dailyPayment: totalDue / termDays,
    startDay: state.day,
    dueDay: state.day + termDays
  });
  if (type === 'bank') actor.loanCooldown = state.day + 60;

  return { ok: true, rate, totalDue };
}

export function repayLoan(state, actorId, loanId, amount = 0) {
  const actor = state.actors[actorId];
  if (!actor) return { ok: false, error: 'Invalid actor' };
  const loan = loanId
    ? actor.loans.find((l) => l.id === loanId)
    : actor.loans[0];
  if (!loan) return { ok: false, error: 'No matching loan' };

  const pay = Math.min(loan.remaining, amount > 0 ? amount : loan.remaining);
  if (actor.cash < pay) return { ok: false, error: 'Not enough cash' };

  actor.cash -= pay;
  loan.remaining -= pay;
  if (loan.remaining < 1) {
    actor.loans = actor.loans.filter((l) => l.id !== loan.id);
    actor.creditScore = clamp(actor.creditScore + 18, 300, 900);
  }
  return { ok: true, paid: pay };
}

export function stepCreditAndMargin(state, events) {
  for (const actor of Object.values(state.actors)) {
    // 1. Margin call check (collateral < 130% of margin debt)
    const marginLoans = actor.loans.filter((l) => l.type === 'margin');
    if (marginLoans.length) {
      const marginDebt = marginLoans.reduce((s, l) => s + l.remaining, 0);
      const stockVal = getStockPortfolioValue(state, actor.id);
      if (stockVal < marginDebt * 1.3) {
        // Forced liquidation of stocks to cover shortfall
        const shortfall = marginDebt * 1.35 - stockVal;
        let raised = 0;
        for (const [sym, qty] of Object.entries(actor.stocks)) {
          if (raised >= shortfall) break;
          const comp = state.companyMap[sym];
          if (!comp) continue;
          const sellQty = Math.min(qty, Math.ceil((shortfall - raised) / comp.price));
          const proceeds = sellQty * comp.price * 0.99;
          actor.stocks[sym] -= sellQty;
          if (actor.stocks[sym] <= 0) delete actor.stocks[sym];
          raised += proceeds;
          state.orderFlow[sym] = (state.orderFlow[sym] || 0) - proceeds;
        }
        // Apply raised cash directly to margin loan
        let pay = Math.min(marginDebt, raised + Math.max(0, actor.cash));
        if (raised < shortfall && actor.cash > 0) {
          const extra = Math.min(actor.cash, shortfall - raised);
          actor.cash -= extra;
        }
        for (const l of marginLoans) {
          const cut = Math.min(l.remaining, pay);
          l.remaining -= cut;
          pay -= cut;
        }
        actor.loans = actor.loans.filter((l) => l.remaining >= 1);
        actor.creditScore = clamp(actor.creditScore - 25, 300, 900);
        if (actor.id === 'p') {
          events?.emit('news', {
            day: state.day,
            tag: 'P',
            priority: 'critical',
            msg: 'MARGIN CALL: Falling stocks triggered forced collateral liquidation!'
          });
        }
      }
    }

    // 2. Daily EMI repayments
    for (const loan of actor.loans.slice()) {
      const due = Math.min(loan.dailyPayment, loan.remaining);
      if (actor.cash >= due) {
        actor.cash -= due;
        loan.remaining -= due;
        actor.creditScore = clamp(actor.creditScore + 0.15, 300, 900);
      } else {
        // Missed payment / cash crunch penalty
        actor.cash -= due;
        loan.remaining -= due;
        actor.creditScore = clamp(actor.creditScore - 6, 300, 900);
        if (actor.id === 'p' && actor.cash < -2e6) {
          events?.emit('news', {
            day: state.day,
            tag: 'P',
            priority: 'critical',
            msg: 'DEFAULT RISK: Negative cash on loan EMI! Credit score falling.'
          });
        }
      }
      if (loan.remaining < 1) {
        actor.loans = actor.loans.filter((l) => l.id !== loan.id);
        actor.creditScore = clamp(actor.creditScore + 15, 300, 900);
      }
    }
  }
}

/**
 * Tax, GST audits & Compliance (GDD 3.12).
 */

import { getCalendarInfo } from '../../core/clock.js';
import { getActorNetWorth } from './networth.js';

export function stepTaxesAndAudits(state, rng, events) {
  const cal = getCalendarInfo(state.day);
  const m = state.macro;

  // Monthly income/wealth tax assessment
  if (cal.isMonthEnd) {
    for (const actor of Object.values(state.actors)) {
      const nw = Math.max(0, getActorNetWorth(state, actor.id));
      const estIncome = Math.max(0, actor.cash - (actor.lastMonthCash || actor.cash));
      actor.lastMonthCash = actor.cash;
      const tax = estIncome * (m.taxIncomeRate || 0.12) * 0.3 + nw * 0.0004;
      if (tax > 1000) {
        actor.cash -= tax;
        actor.totalTaxPaid = (actor.totalTaxPaid || 0) + tax;
      }
    }
  }

  // Rare compliance / GST / operational penalty events
  for (const actor of Object.values(state.actors)) {
    if (rng() < 0.018) {
      const nw = Math.max(0, getActorNetWorth(state, actor.id));
      const penalty = nw * (0.0015 + rng() * 0.004);
      actor.cash -= penalty;
      const reasons = ['GST audit adjustment', 'Legal compliance fee', 'Facility maintenance', 'Cyber defense upgrade'];
      const reason = rng.pick(reasons);
      if (actor.id === 'p') {
        events?.emit('news', {
          day: state.day,
          tag: 'P',
          priority: 'info',
          msg: `${reason}: -₹${(penalty / 1e6).toFixed(2)}M`
        });
      }
    }
  }
}

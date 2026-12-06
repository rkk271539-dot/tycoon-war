/**
 * Dynamic World & People Event Chains (GDD 4.7):
 * Events trigger cascading effects across relationships, companies, and markets.
 */

import { adjustRelation } from '../social/relations.js';
import { CORE_IDS } from '../../core/config.js';
import { getCalendarInfo } from '../../core/clock.js';

export function stepWorldEvents(state, rng, events) {
  const cal = getCalendarInfo(state.day);

  // Seasonal festive retail boost in Months 9-10
  if (cal.month === 9 && cal.dayOfMonth === 1) {
    state.sectors.Retail.demand = Math.min(1.6, state.sectors.Retail.demand + 0.12);
    state.sectors.Travel.demand = Math.min(1.6, state.sectors.Travel.demand + 0.08);
    events?.emit('news', { day: state.day, tag: 'M', priority: 'info', msg: 'Festive season begins: Retail & Travel demand surges!' });
  }

  // Quarrel / people drama (~3.5% per day)
  if (rng() < 0.035) {
    const pairs = [['p', 'w'], ['r', 'v'], ['p', 'r'], ['w', 'v'], ['p', 'v'], ['w', 'r']];
    const [a, b] = rng.pick(pairs);
    adjustRelation(state, a, b, { bond: -7 - rng() * 6, mutualTrust: -4 });
    events?.emit('news', {
      day: state.day,
      tag: 'M',
      priority: 'info',
      msg: `${state.actors[a].name} and ${state.actors[b].name} clashed over business strategy`
    });
  }

  // Cascading company scandal event (~1.2% per day)
  if (rng() < 0.012) {
    const lowQ = state.companies.filter((c) => c.quality < 0.72);
    const target = lowQ.length ? rng.pick(lowQ) : rng.pick(state.companies);
    target.newsImpact -= 0.14;
    target.quality = Math.max(0.35, target.quality - 0.05);
    events?.emit('news', {
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `EXECUTIVE EXIT: Key director resigns at ${target.name} (${target.sym}); stock under pressure!`
    });
  }
}

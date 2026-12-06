/**
 * SEBI-Style Regulator (GDD 3.12):
 * Monitors market manipulation / false rumours and enforces penalties.
 */

import { CORE_IDS } from '../../core/config.js';
import { clamp } from '../../util/math.js';

export function stepRegulator(state, rng, events) {
  for (const id of CORE_IDS) {
    const susp = state.regulator.suspicion[id] || 0;
    if (susp <= 0) continue;

    state.regulator.suspicion[id] = Math.max(0, susp - 1.5);
    if (susp >= 30 && rng() < 0.25) {
      const actor = state.actors[id];
      const fine = Math.min(actor.cash * 0.08, 3.5e6);
      if (fine > 1e5) {
        actor.cash -= fine;
        actor.creditScore = clamp(actor.creditScore - 20, 300, 900);
        state.regulator.suspicion[id] = 0;
        state.regulator.fines.push({ day: state.day, actorId: id, fine });
        events?.emit('news', {
          day: state.day,
          tag: id.toUpperCase(),
          priority: id === 'p' ? 'critical' : 'important',
          msg: `REGULATOR FINE: ${actor.name} penalized ₹${(fine / 1e6).toFixed(2)}M for market conduct violations!`
        });
      }
    }
  }
}

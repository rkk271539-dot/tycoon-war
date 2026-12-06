/**
 * Layer 2: Sector Demand Engine (GDD 3.5).
 */

import { clamp } from '../../util/math.js';
import { SECTORS } from '../../data/sectors.js';

export function createInitialSectors() {
  const out = {};
  for (const [id, s] of Object.entries(SECTORS)) {
    out[id] = {
      id,
      demand: s.baseDemand,
      momentum: 0,
      lastDelta: 0
    };
  }
  return out;
}

export function stepSectors(state, rng) {
  const m = state.macro;
  const neutralRate = 0.06;
  const neutralGrowth = 0.05;
  const neutralInflation = 0.045;
  const oilPressure = (m.commodities.OIL.price / m.commodities.OIL.basePrice) - 1;

  for (const [id, spec] of Object.entries(SECTORS)) {
    const sec = state.sectors[id];
    const eqDemand = 1.0
      + spec.growthBeta * (m.gdpGrowth - neutralGrowth) * 2.2
      + spec.rateBeta * (m.rate - neutralRate) * 2.5
      + spec.inflationBeta * (m.inflation - neutralInflation) * 1.8
      + spec.oilBeta * oilPressure * 0.45
      + spec.monsoonBeta * m.monsoon * 0.14;

    const target = clamp(eqDemand, 0.55, 1.65);
    const prev = sec.demand;
    const noise = (rng() - 0.5) * 0.012;
    sec.demand = clamp(prev + (target - prev) * 0.06 + noise, 0.55, 1.65);
    sec.lastDelta = sec.demand - prev;
    sec.momentum = sec.momentum * 0.8 + sec.lastDelta * 20;
  }
}

/**
 * Layer 1: Macro Economy (GDD 3.4).
 * Policy rate, inflation, GDP growth, liquidity, market mood, regimes, commodities, shocks.
 */

import { clamp, weightedPick } from '../../util/math.js';
import { MACRO_REGIMES } from '../../data/worldData.js';
import { getCalendarInfo } from '../../core/clock.js';

export function createInitialMacro() {
  return {
    rate: 0.0625,         // 6.25% policy repo rate
    inflation: 0.048,     // 4.8% CPI
    gdpGrowth: 0.058,     // 5.8% GDP growth
    liquidity: 60,        // 0..100 credit ease
    mood: 0.05,           // -1..+1 risk appetite (neutral start)
    monsoon: 0.10,        // -1..+1 monsoon quality
    regime: 'Recovery',
    regimeDays: 0,
    taxIncomeRate: 0.12,
    taxCapGainsRate: 0.10,
    commodities: {
      OIL: { id: 'OIL', name: 'Crude Oil', price: 6800, basePrice: 6800, ch: 0 },
      METALS: { id: 'METALS', name: 'Industrial Metals', price: 54000, basePrice: 54000, ch: 0 },
      CROPS: { id: 'CROPS', name: 'Agri Basket', price: 3200, basePrice: 3200, ch: 0 }
    },
    lastShock: null
  };
}

export function applyPolicyRateDelta(state, delta, reason = 'Policy rate change') {
  const m = state.macro;
  const old = m.rate;
  m.rate = clamp(m.rate + delta, 0.03, 0.10);
  if (delta < 0) {
    m.liquidity = clamp(m.liquidity + Math.abs(delta) * 700, 0, 100);
    m.mood = clamp(m.mood + Math.abs(delta) * 14, -1, 1);
  } else if (delta > 0) {
    m.liquidity = clamp(m.liquidity - delta * 650, 0, 100);
    m.mood = clamp(m.mood - delta * 12, -1, 1);
  }
  if (Math.abs(m.rate - old) > 0.0005) {
    state.log.unshift({
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `${reason}: Policy rate ${(old * 100).toFixed(2)}% → ${(m.rate * 100).toFixed(2)}%`
    });
  }
}

export function stepMacro(state, rng, events) {
  const m = state.macro;
  const cal = getCalendarInfo(state.day);
  const target = MACRO_REGIMES[m.regime] || MACRO_REGIMES.Recovery;
  m.regimeDays++;

  // Gentle daily drift toward regime targets
  m.rate = clamp(m.rate + (target.targetRate - m.rate) * 0.015 + (rng() - 0.5) * 0.0004, 0.03, 0.10);
  m.inflation = clamp(m.inflation + (target.targetInflation - m.inflation) * 0.02 + (rng() - 0.5) * 0.0012, 0.01, 0.12);
  m.gdpGrowth = clamp(m.gdpGrowth + (target.targetGrowth - m.gdpGrowth) * 0.02 + (rng() - 0.5) * 0.001, -0.03, 0.09);
  m.liquidity = clamp(m.liquidity + (target.targetLiquidity - m.liquidity) * 0.03 + (rng() - 0.5) * 1.2, 5, 98);
  m.mood = clamp(m.mood + (target.targetMood - m.mood) * 0.025 + (rng() - 0.5) * 0.03, -1, 1);

  // Commodities daily fluctuation
  for (const [id, c] of Object.entries(m.commodities)) {
    const vol = id === 'OIL' ? 0.02 : id === 'METALS' ? 0.016 : 0.014;
    const meanRev = (c.basePrice * (1 + (m.inflation - 0.04) * 2) - c.price) / c.basePrice * 0.02;
    const pct = meanRev + (rng() - 0.5) * 2 * vol + (m.gdpGrowth - 0.04) * 0.04;
    c.ch = pct;
    c.price = Math.max(c.basePrice * 0.45, Math.min(c.basePrice * 2.2, c.price * (1 + pct)));
  }

  // Monthly regime transition & central bank review
  if (cal.isMonthEnd && m.regimeDays >= 180) {
    const entries = Object.entries(target.transitions);
    const chosen = weightedPick(entries, (e) => e[1], rng);
    if (chosen && chosen[0] !== m.regime) {
      m.regime = chosen[0];
      m.regimeDays = 0;
      events?.emit('news', {
        day: state.day,
        tag: 'M',
        priority: 'important',
        msg: `Macro shift: Economy enters ${m.regime} phase`
      });
    }
    // Monsoon seasonal update
    if (cal.month >= 6 && cal.month <= 9) {
      m.monsoon = clamp((rng() - 0.42) * 1.6, -1, 1);
    }
  }

  // Annual Union Budget on Day 360, 720, ...
  if (cal.isBudgetDay) {
    const rateCut = m.regime === 'Slowdown' || m.regime === 'Recession' || m.gdpGrowth < 0.04
      ? -0.005
      : m.inflation > 0.075 ? 0.005 : (rng() < 0.55 ? -0.0025 : 0);
    if (rateCut !== 0) {
      applyPolicyRateDelta(state, rateCut, 'Union Budget & RBI Policy');
    }
    if (rng() < 0.5) {
      m.taxIncomeRate = clamp(m.taxIncomeRate + (rng() < 0.5 ? -0.01 : 0.01), 0.08, 0.20);
    }
    events?.emit('news', {
      day: state.day,
      tag: 'M',
      priority: 'important',
      msg: `Union Budget Day ${state.day}: Income tax ${(m.taxIncomeRate * 100).toFixed(0)}%, Policy rate ${(m.rate * 100).toFixed(2)}%`
    });
  }

  // Rare macro shocks (~0.8% per day)
  if (rng() < 0.008) {
    const roll = rng();
    if (roll < 0.25) {
      m.commodities.OIL.price *= 1.18;
      m.commodities.OIL.ch = 0.18;
      m.inflation = clamp(m.inflation + 0.012, 0.01, 0.12);
      m.lastShock = 'Oil price spike';
      events?.emit('news', { day: state.day, tag: 'M', priority: 'important', msg: 'SHOCK: Global crude oil spikes +18%!' });
    } else if (roll < 0.5) {
      m.liquidity = clamp(m.liquidity - 18, 5, 98);
      m.mood = clamp(m.mood - 0.25, -1, 1);
      m.lastShock = 'NBFC liquidity crunch';
      events?.emit('news', { day: state.day, tag: 'M', priority: 'important', msg: 'SHOCK: Credit market tightens after NBFC liquidity crunch!' });
    } else if (roll < 0.75) {
      m.gdpGrowth = clamp(m.gdpGrowth + 0.012, -0.03, 0.09);
      m.mood = clamp(m.mood + 0.22, -1, 1);
      m.lastShock = 'Tech & export boom';
      events?.emit('news', { day: state.day, tag: 'M', priority: 'important', msg: 'SURGE: Global tech & manufacturing orders boost growth!' });
    } else {
      m.monsoon = 0.85;
      m.commodities.CROPS.price *= 0.92;
      m.lastShock = 'Bumper monsoon';
      events?.emit('news', { day: state.day, tag: 'M', priority: 'info', msg: 'GOOD NEWS: Bumper monsoon lifts rural & retail demand' });
    }
  }
}

/**
 * Layer 3: Companies (revenue, margin, debt, earnings surprises, hidden quality) (GDD 3.6).
 */

import { clamp } from '../../util/math.js';
import { COMPANIES_DATA } from '../../data/companies.js';
import { SECTORS } from '../../data/sectors.js';
import { getCalendarInfo } from '../../core/clock.js';

export function createInitialCompanies() {
  // Neutral Day-1 macro baseline for calibrating shares so fairValue ≈ starting price (±12%)
  const baseRate = 0.0625;
  const baseMood = 0.05;

  const list = COMPANIES_DATA.map((c, idx) => {
    const spec = SECTORS[c.sector];
    const basePE = spec ? spec.basePE : 16;
    const riskPremium = 0.055 - baseMood * 0.022 + (1 - c.quality) * 0.025;
    const reqRet = Math.max(0.05, baseRate + riskPremium);
    const cappedGrowth = Math.min(c.growth * 0.65, reqRet - 0.022);
    const estAnnualEarnings = Math.max(5e6, c.rev * c.margin - c.debt * (baseRate + 0.02));

    // Blend Gordon + P/E value per ₹1 EPS, then choose shares so initial fairValue is within 0.89x..1.12x of c.price
    const multPerEps = 0.6 / Math.max(0.022, reqRet - cappedGrowth) + 0.4 * basePE * (0.065 / baseRate);
    // Alternate slight under/overvaluation at start so market isn't one-sided
    const startOffset = 0.90 + ((idx * 7) % 11) * 0.022; // 0.90 .. 1.12
    const targetFairPrice = c.price * startOffset;
    const calibratedShares = Math.max(50000, Math.round((estAnnualEarnings * multPerEps) / targetFairPrice));
    const eps = estAnnualEarnings / calibratedShares;

    return {
      sym: c.sym,
      name: c.name,
      sector: c.sector,
      price: c.price,
      prevPrice: c.price,
      fairValue: targetFairPrice,
      shares: calibratedShares,
      rev: c.rev,
      margin: c.margin,
      debt: c.debt,
      growth: c.growth,
      quality: c.quality,
      depth: c.depth,
      expectedEps: eps,
      lastActualEps: eps,
      lastSurprise: 0,
      ch: 0,           // daily % change (e.g. +2.4)
      trend: 0,        // smoothed trend
      newsImpact: 0,   // decaying 1-day news impulse
      scandalRisk: 0,
      history: [c.price]
    };
  });
  const map = {};
  for (const c of list) map[c.sym] = c;
  return { list, map };
}

export function stepCompanies(state, rng, events) {
  const cal = getCalendarInfo(state.day);
  const m = state.macro;

  for (const c of state.companies) {
    const sec = state.sectors[c.sector];
    // Daily revenue & margin adjustment toward sector demand
    const demandFactor = sec ? sec.demand : 1;
    const revTarget = c.rev * (1 + (c.growth * 0.5 + (demandFactor - 1) * 0.35) / 360);
    c.rev = Math.max(50e6, c.rev * 0.995 + revTarget * 0.005);

    const spread = 0.015 + (1 - c.quality) * 0.035;
    const interest = c.debt * (m.rate + spread);
    const taxRate = m.taxIncomeRate || 0.12;
    const estEarnings = (c.rev * demandFactor * c.margin - interest) * (1 - taxRate);
    c.expectedEps = Math.max(1, estEarnings / c.shares);

    // Quarterly earnings reports on Quarter End (every 90 days)
    if (cal.isQuarterEnd) {
      // Hidden quality determines positive or negative accounting surprises
      const qualityBias = (c.quality - 0.72) * 0.25;
      const surprise = clamp(qualityBias + (rng() - 0.48) * 0.24, -0.35, 0.38);
      c.lastActualEps = Math.max(1, c.expectedEps * (1 + surprise));
      c.lastSurprise = surprise;
      c.newsImpact += surprise * 0.35;

      if (Math.abs(surprise) >= 0.12) {
        events?.emit('news', {
          day: state.day,
          tag: 'T',
          priority: 'info',
          msg: `${c.sym} Q${cal.quarter} earnings ${surprise > 0 ? 'BEAT' : 'MISS'} expectations (${(surprise * 100).toFixed(1)}%)`
        });
      }

      // Low-quality companies face rare restatement / audit scandals
      if (c.quality < 0.65 && rng() < (0.68 - c.quality) * 0.35) {
        c.newsImpact -= 0.16;
        c.margin = Math.max(0.04, c.margin * 0.85);
        events?.emit('news', {
          day: state.day,
          tag: 'M',
          priority: 'important',
          msg: `SCANDAL: ${c.name} (${c.sym}) hit by accounting restatement & audit probe!`
        });
      }
    }
  }
}

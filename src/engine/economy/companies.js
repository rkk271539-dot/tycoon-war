/**
 * Layer 3: Companies (revenue, margin, debt, earnings surprises, hidden quality) (GDD 3.6).
 */

import { clamp } from '../../util/math.js';
import { COMPANIES_DATA } from '../../data/companies.js';
import { getCalendarInfo } from '../../core/clock.js';

export function createInitialCompanies() {
  const list = COMPANIES_DATA.map((c) => {
    const annualEarnings = Math.max(1e6, c.rev * c.margin - c.debt * 0.075);
    return {
      sym: c.sym,
      name: c.name,
      sector: c.sector,
      price: c.price,
      prevPrice: c.price,
      fairValue: c.price,
      shares: c.shares,
      rev: c.rev,
      margin: c.margin,
      debt: c.debt,
      growth: c.growth,
      quality: c.quality,
      depth: c.depth,
      expectedEps: annualEarnings / c.shares,
      lastActualEps: annualEarnings / c.shares,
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

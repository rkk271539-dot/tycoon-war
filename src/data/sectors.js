/**
 * 9 Sectors with macro sensitivities and valuation parameters (GDD 3.5).
 */

export const SECTORS = {
  Tech: {
    id: 'Tech',
    icon: '💻',
    baseDemand: 1.05,
    growthBeta: 1.6,
    rateBeta: -2.0,
    inflationBeta: -0.4,
    oilBeta: -0.1,
    monsoonBeta: 0.0,
    basePE: 24,
    defensive: false,
    note: 'High growth, sensitive to interest rates'
  },
  Agri: {
    id: 'Agri',
    icon: '🌾',
    baseDemand: 1.0,
    growthBeta: 0.5,
    rateBeta: -0.4,
    inflationBeta: 0.6,
    oilBeta: -0.3,
    monsoonBeta: 1.4,
    basePE: 14,
    defensive: true,
    note: 'Monsoon-driven, benefits from crop prices'
  },
  Travel: {
    id: 'Travel',
    icon: '✈️',
    baseDemand: 1.0,
    growthBeta: 1.5,
    rateBeta: -0.7,
    inflationBeta: -0.6,
    oilBeta: -1.3,
    monsoonBeta: -0.1,
    basePE: 16,
    defensive: false,
    note: 'Cyclical; hurt by oil spikes & recessions'
  },
  Estate: {
    id: 'Estate',
    icon: '🏢',
    baseDemand: 1.0,
    growthBeta: 1.1,
    rateBeta: -2.4,
    inflationBeta: 0.4,
    oilBeta: -0.1,
    monsoonBeta: 0.0,
    basePE: 18,
    defensive: false,
    note: 'Thrives on low rates & easy credit'
  },
  Energy: {
    id: 'Energy',
    icon: '⚡',
    baseDemand: 1.0,
    growthBeta: 0.7,
    rateBeta: -0.5,
    inflationBeta: 0.5,
    oilBeta: 1.4,
    monsoonBeta: 0.0,
    basePE: 13,
    defensive: false,
    note: 'Tracks oil & power demand'
  },
  Pharma: {
    id: 'Pharma',
    icon: '💊',
    baseDemand: 1.02,
    growthBeta: 0.4,
    rateBeta: -0.3,
    inflationBeta: 0.1,
    oilBeta: -0.1,
    monsoonBeta: 0.0,
    basePE: 20,
    defensive: true,
    note: 'Defensive; steady earnings in downturns'
  },
  Finance: {
    id: 'Finance',
    icon: '🏦',
    baseDemand: 1.0,
    growthBeta: 1.2,
    rateBeta: 0.7,
    inflationBeta: -0.5,
    oilBeta: -0.1,
    monsoonBeta: 0.1,
    basePE: 15,
    defensive: false,
    note: 'Profits from credit growth & healthy spreads'
  },
  Retail: {
    id: 'Retail',
    icon: '🛍️',
    baseDemand: 1.0,
    growthBeta: 1.0,
    rateBeta: -0.6,
    inflationBeta: -1.0,
    oilBeta: -0.2,
    monsoonBeta: 0.3,
    basePE: 19,
    defensive: false,
    note: 'Consumer spending; squeezed by inflation'
  },
  Industry: {
    id: 'Industry',
    icon: '🏭',
    baseDemand: 1.0,
    growthBeta: 1.4,
    rateBeta: -1.1,
    inflationBeta: -0.3,
    oilBeta: -0.8,
    monsoonBeta: 0.0,
    basePE: 14,
    defensive: false,
    note: 'Manufacturing; requires steady raw materials'
  }
};

export const SECTOR_LIST = Object.keys(SECTORS);

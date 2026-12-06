/**
 * 5 Rival Archetypes (GDD 5.7) + Personality Trait definitions (GDD 5.6).
 */

export const ARCHETYPES = {
  shark: {
    id: 'shark',
    name: 'The Shark',
    tagline: 'Hostile takeovers, aggressive bidding, fast and loud.',
    traits: {
      greed: 0.85,
      aggression: 0.90,
      patience: 0.25,
      riskAppetite: 0.78,
      honesty: 0.35,
      loyalty: 0.30,
      vanity: 0.80
    },
    preferredSectors: ['Industry', 'Energy', 'Finance'],
    preferredPlan: 'takeover'
  },
  heir: {
    id: 'heir',
    name: 'The Heir',
    tagline: 'Old money, wide defensive holdings, patient capital.',
    traits: {
      greed: 0.50,
      aggression: 0.30,
      patience: 0.85,
      riskAppetite: 0.32,
      honesty: 0.75,
      loyalty: 0.78,
      vanity: 0.65
    },
    preferredSectors: ['Estate', 'Pharma', 'Retail'],
    preferredPlan: 'recovery'
  },
  fox: {
    id: 'fox',
    name: 'The Fox',
    tagline: 'Information broker, patient strategist, traps and whispers.',
    traits: {
      greed: 0.70,
      aggression: 0.55,
      patience: 0.80,
      riskAppetite: 0.55,
      honesty: 0.22,
      loyalty: 0.35,
      vanity: 0.45
    },
    preferredSectors: ['Tech', 'Finance', 'Travel'],
    preferredPlan: 'isolate'
  },
  banker: {
    id: 'banker',
    name: 'The Banker',
    tagline: 'Leverage, credit lines, bonds, and squeezing distressed sellers.',
    traits: {
      greed: 0.78,
      aggression: 0.62,
      patience: 0.70,
      riskAppetite: 0.68,
      honesty: 0.60,
      loyalty: 0.55,
      vanity: 0.50
    },
    preferredSectors: ['Finance', 'Estate', 'Industry'],
    preferredPlan: 'squeeze'
  },
  showman: {
    id: 'showman',
    name: 'The Showman',
    tagline: 'Courts the wives relentlessly with partnerships, events, and big pitches.',
    traits: {
      greed: 0.65,
      aggression: 0.48,
      patience: 0.50,
      riskAppetite: 0.72,
      honesty: 0.45,
      loyalty: 0.45,
      vanity: 0.92
    },
    preferredSectors: ['Tech', 'Travel', 'Retail'],
    preferredPlan: 'court_wife'
  }
};

export const ARCHETYPE_LIST = Object.values(ARCHETYPES);

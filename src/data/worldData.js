/**
 * City districts, NPC templates, startups, macro regimes, and world events.
 */

export const DISTRICTS = [
  {
    id: 'financial',
    name: 'Financial Quarter',
    icon: '🏛️',
    desc: 'Stock Exchange, major banks, brokers, and SEBI-style regulators.',
    roles: ['Banker', 'Broker', 'Regulator', 'CA / Lawyer']
  },
  {
    id: 'startup',
    name: 'Startup Lane',
    icon: '🚀',
    desc: 'Founders, accelerators, demo days, and venture capital syndicates.',
    roles: ['Founder', 'VC Investor', 'Angel Investor']
  },
  {
    id: 'industrial',
    name: 'Industrial Belt',
    icon: '⚙️',
    desc: 'Factories, textile & steel mills, raw material depots, and executives.',
    roles: ['Industrialist', 'Executive', 'Supplier']
  },
  {
    id: 'bazaar',
    name: 'Old Bazaar',
    icon: '🏮',
    desc: 'Wholesale traders, private moneylenders, retail networks, and whispers.',
    roles: ['Moneylender', 'Trader', 'Journalist']
  },
  {
    id: 'waterfront',
    name: 'Waterfront Estates',
    icon: '🌊',
    desc: 'Luxury real estate, private clubs, old-money families, and society dinners.',
    roles: ['Industrialist', 'Family', 'VC Investor']
  },
  {
    id: 'airport',
    name: 'Airport City',
    icon: '🛫',
    desc: 'Logistics hubs, aviation, visiting foreign funds, and cross-border deals.',
    roles: ['Executive', 'Broker', 'Journalist']
  }
];

export const NPC_FIRST_NAMES = [
  'Aarav', 'Rohan', 'Vikramaditya', 'Siddharth', 'Karan', 'Nikhil', 'Aditya', 'Pranav',
  'Dev', 'Harsh', 'Manish', 'Rajesh', 'Suresh', 'Nitin', 'Gautam', 'Sanjay',
  'Kavita', 'Neha', 'Riya', 'Pooja', 'Shruti', 'Deepika', 'Anjali', 'Nandini',
  'Divya', 'Radhika', 'Meenakshi', 'Sunita', 'Tanya', 'Isha', 'Shreya', 'Komal'
];

export const NPC_LAST_NAMES = [
  'Shah', 'Patel', 'Mehta', 'Desai', 'Agarwal', 'Bansal', 'Goenka', 'Singhania',
  'Bhatia', 'Nair', 'Iyer', 'Rao', 'Reddy', 'Kulkarni', 'Joshi', 'Chopra',
  'Malhotra', 'Kapoor', 'Verma', 'Khanna', 'Menon', 'Chatterjee', 'Bose', 'Gupta'
];

export const NPC_ROLES = [
  { role: 'Banker', tier: 'A', count: 2, district: 'financial', baseWealth: 45e6 },
  { role: 'Broker', tier: 'A', count: 2, district: 'financial', baseWealth: 35e6 },
  { role: 'VC Investor', tier: 'A', count: 2, district: 'startup', baseWealth: 80e6 },
  { role: 'Industrialist', tier: 'A', count: 2, district: 'industrial', baseWealth: 95e6 },
  { role: 'Journalist', tier: 'A', count: 1, district: 'bazaar', baseWealth: 12e6 },
  { role: 'Regulator', tier: 'A', count: 1, district: 'financial', baseWealth: 18e6 },
  { role: 'Moneylender', tier: 'A', count: 1, district: 'bazaar', baseWealth: 60e6 },
  { role: 'Founder', tier: 'A', count: 1, district: 'startup', baseWealth: 20e6 },
  // Tier B (~28)
  { role: 'Founder', tier: 'B', count: 6, district: 'startup', baseWealth: 14e6 },
  { role: 'Executive', tier: 'B', count: 5, district: 'industrial', baseWealth: 18e6 },
  { role: 'Angel Investor', tier: 'B', count: 4, district: 'startup', baseWealth: 42e6 },
  { role: 'Broker', tier: 'B', count: 4, district: 'financial', baseWealth: 24e6 },
  { role: 'Journalist', tier: 'B', count: 3, district: 'bazaar', baseWealth: 9e6 },
  { role: 'CA / Lawyer', tier: 'B', count: 3, district: 'financial', baseWealth: 22e6 },
  { role: 'Family', tier: 'B', count: 3, district: 'waterfront', baseWealth: 30e6 },
  // Tier C (~30)
  { role: 'Trader', tier: 'C', count: 10, district: 'bazaar', baseWealth: 8e6 },
  { role: 'Founder', tier: 'C', count: 8, district: 'startup', baseWealth: 6e6 },
  { role: 'Executive', tier: 'C', count: 6, district: 'airport', baseWealth: 12e6 },
  { role: 'Family', tier: 'C', count: 6, district: 'waterfront', baseWealth: 15e6 }
];

export const STARTUP_THEMES = [
  { name: 'VoltGrid EV Charging', sector: 'Energy' },
  { name: 'KisanFresh Cold Chain', sector: 'Agri' },
  { name: 'RupeeFlow Fintech', sector: 'Finance' },
  { name: 'MediScan Diagnostics', sector: 'Pharma' },
  { name: 'SkyPort Drones', sector: 'Travel' },
  { name: 'BazaarLoop Quick Commerce', sector: 'Retail' },
  { name: 'Sarathi AI Copilot', sector: 'Tech' },
  { name: 'GreenSteel Alloys', sector: 'Industry' },
  { name: 'PropLedger Fractional', sector: 'Estate' },
  { name: 'SolarRoof Microgrid', sector: 'Energy' },
  { name: 'EduSpark Vernacular', sector: 'Tech' },
  { name: 'BioGenix Therapeutics', sector: 'Pharma' }
];

export const WIFE_PITCH_THEMES = [
  'EV Charging Grid',
  'Organic Foods Chain',
  'Fintech Lending App',
  'Boutique Heritage Stays',
  'Solar Rooftops Network',
  'Ed-Tech Academy',
  'Pharma Generics Lab',
  'AI Supply-Chain SaaS'
];

export const MACRO_REGIMES = {
  Boom: {
    targetRate: 0.068,
    targetGrowth: 0.075,
    targetInflation: 0.055,
    targetLiquidity: 78,
    targetMood: 0.55,
    transitions: { Boom: 0.72, Overheating: 0.22, Slowdown: 0.06 }
  },
  Overheating: {
    targetRate: 0.085,
    targetGrowth: 0.045,
    targetInflation: 0.088,
    targetLiquidity: 52,
    targetMood: 0.10,
    transitions: { Overheating: 0.58, Slowdown: 0.34, Boom: 0.08 }
  },
  Slowdown: {
    targetRate: 0.072,
    targetGrowth: 0.020,
    targetInflation: 0.052,
    targetLiquidity: 40,
    targetMood: -0.30,
    transitions: { Slowdown: 0.55, Recession: 0.28, Recovery: 0.17 }
  },
  Recession: {
    targetRate: 0.042,
    targetGrowth: -0.015,
    targetInflation: 0.028,
    targetLiquidity: 28,
    targetMood: -0.65,
    transitions: { Recession: 0.52, Recovery: 0.45, Slowdown: 0.03 }
  },
  Recovery: {
    targetRate: 0.048,
    targetGrowth: 0.058,
    targetInflation: 0.038,
    targetLiquidity: 66,
    targetMood: 0.25,
    transitions: { Recovery: 0.62, Boom: 0.32, Slowdown: 0.06 }
  }
};

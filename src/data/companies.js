/**
 * Listed companies (27 across 9 sectors), Mutual Funds, Bonds & Commodities.
 */

export const COMPANIES_DATA = [
  // Tech
  { sym: 'INFY', name: 'Infyra Tech', sector: 'Tech', price: 1450, shares: 800000, rev: 1200e6, margin: 0.22, debt: 120e6, growth: 0.14, quality: 0.88, depth: 5e6 },
  { sym: 'QUAN', name: 'Quantix AI', sector: 'Tech', price: 820, shares: 600000, rev: 520e6, margin: 0.19, debt: 180e6, growth: 0.18, quality: 0.74, depth: 3e6 },
  { sym: 'CLOU', name: 'CloudNine Sys', sector: 'Tech', price: 460, shares: 700000, rev: 390e6, margin: 0.16, debt: 95e6, growth: 0.16, quality: 0.65, depth: 2.5e6 },
  // Agri
  { sym: 'KISA', name: 'KisanCorp', sector: 'Agri', price: 320, shares: 900000, rev: 610e6, margin: 0.12, debt: 140e6, growth: 0.07, quality: 0.78, depth: 3.5e6 },
  { sym: 'GREE', name: 'GreenHarvest', sector: 'Agri', price: 215, shares: 750000, rev: 340e6, margin: 0.11, debt: 90e6, growth: 0.08, quality: 0.68, depth: 2.2e6 },
  { sym: 'AGRO', name: 'AgroMax Foods', sector: 'Agri', price: 540, shares: 550000, rev: 590e6, margin: 0.13, debt: 110e6, growth: 0.09, quality: 0.72, depth: 2.8e6 },
  // Travel
  { sym: 'SKYJ', name: 'SkyJet Air', sector: 'Travel', price: 680, shares: 650000, rev: 980e6, margin: 0.10, debt: 420e6, growth: 0.11, quality: 0.66, depth: 3.2e6 },
  { sym: 'WAND', name: 'Wanderly Tours', sector: 'Travel', price: 290, shares: 500000, rev: 280e6, margin: 0.13, debt: 70e6, growth: 0.12, quality: 0.70, depth: 1.8e6 },
  { sym: 'RAIL', name: 'RailRover Logistics', sector: 'Travel', price: 410, shares: 700000, rev: 540e6, margin: 0.14, debt: 180e6, growth: 0.09, quality: 0.75, depth: 2.6e6 },
  // Estate
  { sym: 'SKYT', name: 'SkyTowers Realty', sector: 'Estate', price: 960, shares: 600000, rev: 790e6, margin: 0.24, debt: 460e6, growth: 0.10, quality: 0.73, depth: 3.4e6 },
  { sym: 'HOME', name: 'HomeNest Dev', sector: 'Estate', price: 510, shares: 680000, rev: 620e6, margin: 0.19, debt: 310e6, growth: 0.11, quality: 0.64, depth: 2.6e6 },
  { sym: 'LAND', name: 'LandKing Infra', sector: 'Estate', price: 380, shares: 720000, rev: 510e6, margin: 0.18, debt: 390e6, growth: 0.09, quality: 0.56, depth: 2.2e6 },
  // Energy
  { sym: 'SOLA', name: 'SolarSun Power', sector: 'Energy', price: 610, shares: 650000, rev: 670e6, margin: 0.18, debt: 290e6, growth: 0.13, quality: 0.80, depth: 3.5e6 },
  { sym: 'PETR', name: 'PetroGas India', sector: 'Energy', price: 1180, shares: 950000, rev: 2400e6, margin: 0.11, debt: 550e6, growth: 0.06, quality: 0.82, depth: 6.5e6 },
  { sym: 'WIND', name: 'WindWorks Grid', sector: 'Energy', price: 345, shares: 580000, rev: 360e6, margin: 0.17, debt: 190e6, growth: 0.12, quality: 0.71, depth: 2.0e6 },
  // Pharma
  { sym: 'MEDI', name: 'MediCure Labs', sector: 'Pharma', price: 1320, shares: 620000, rev: 940e6, margin: 0.21, debt: 110e6, growth: 0.11, quality: 0.87, depth: 4.5e6 },
  { sym: 'BIOH', name: 'BioHeal Biotech', sector: 'Pharma', price: 740, shares: 500000, rev: 460e6, margin: 0.19, debt: 85e6, growth: 0.13, quality: 0.77, depth: 2.9e6 },
  { sym: 'VITA', name: 'VitaLabs Formulations', sector: 'Pharma', price: 495, shares: 640000, rev: 530e6, margin: 0.16, debt: 120e6, growth: 0.09, quality: 0.69, depth: 2.5e6 },
  // Finance
  { sym: 'BHAR', name: 'BharatBank', sector: 'Finance', price: 1120, shares: 900000, rev: 1850e6, margin: 0.23, debt: 400e6, growth: 0.10, quality: 0.86, depth: 6.0e6 },
  { sym: 'WEAL', name: 'WealthWise NBFC', sector: 'Finance', price: 580, shares: 600000, rev: 640e6, margin: 0.21, debt: 480e6, growth: 0.12, quality: 0.62, depth: 2.8e6 },
  { sym: 'INSU', name: 'InsureOne Life', sector: 'Finance', price: 790, shares: 660000, rev: 920e6, margin: 0.17, debt: 90e6, growth: 0.10, quality: 0.81, depth: 3.6e6 },
  // Retail
  { sym: 'BAZA', name: 'BazaarBig Retail', sector: 'Retail', price: 640, shares: 740000, rev: 1260e6, margin: 0.09, debt: 210e6, growth: 0.10, quality: 0.76, depth: 3.8e6 },
  { sym: 'STYL', name: 'StyleHub Apparel', sector: 'Retail', price: 375, shares: 560000, rev: 410e6, margin: 0.13, debt: 130e6, growth: 0.11, quality: 0.66, depth: 2.1e6 },
  { sym: 'FOOD', name: 'FoodMart Staples', sector: 'Retail', price: 890, shares: 680000, rev: 1150e6, margin: 0.12, debt: 100e6, growth: 0.08, quality: 0.84, depth: 4.2e6 },
  // Industry
  { sym: 'STEL', name: 'BharatSteel Works', sector: 'Industry', price: 710, shares: 800000, rev: 1650e6, margin: 0.12, debt: 520e6, growth: 0.08, quality: 0.79, depth: 4.8e6 },
  { sym: 'APEX', name: 'ApexMotors EV', sector: 'Industry', price: 940, shares: 720000, rev: 1420e6, margin: 0.13, debt: 360e6, growth: 0.13, quality: 0.81, depth: 4.5e6 },
  { sym: 'TITA', name: 'TitanCement Corp', sector: 'Industry', price: 530, shares: 640000, rev: 780e6, margin: 0.15, debt: 240e6, growth: 0.09, quality: 0.74, depth: 3.1e6 }
];

export const FUNDS_DATA = [
  { id: 'IDX50', name: 'Bharat 50 Index Fund', desc: 'Broad basket across all 9 sectors', sectors: null, expenseRatio: 0.002 },
  { id: 'TECHF', name: 'Digital Growth Fund', desc: 'Tech, Finance & EV Industry leaders', sectors: ['Tech', 'Finance', 'Industry'], expenseRatio: 0.008 },
  { id: 'DEFF', name: 'Defensive Shield Fund', desc: 'Pharma, Agri & Retail staples', sectors: ['Pharma', 'Agri', 'Retail'], expenseRatio: 0.006 }
];

export const BONDS_DATA = [
  { id: 'GOV5Y', name: 'GOI Sovereign 5Y Bond', issuer: 'Govt of India', rating: 'SOV', baseSpread: 0.006, maturityDays: 360, unitPrice: 100000, defaultProb: 0 },
  { id: 'CORP_AAA', name: 'Infyra-Bharat AAA Bond', issuer: 'AAA Corporate Pool', rating: 'AAA', baseSpread: 0.018, maturityDays: 270, unitPrice: 100000, defaultProb: 0.002 },
  { id: 'CORP_BBB', name: 'SkyTowers High-Yield Bond', issuer: 'BBB Realty Credit', rating: 'BBB', baseSpread: 0.045, maturityDays: 180, unitPrice: 100000, defaultProb: 0.025 }
];

export const COMMODITIES_DATA = [
  { id: 'OIL', name: 'Crude Oil (bbl)', unit: 'bbl', basePrice: 6800, volatility: 0.022 },
  { id: 'METALS', name: 'Industrial Metals (t)', unit: 'tonne', basePrice: 54000, volatility: 0.018 },
  { id: 'CROPS', name: 'Agri Basket (qtl)', unit: 'quintal', basePrice: 3200, volatility: 0.016 }
];

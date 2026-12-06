/**
 * Operating businesses (private companies) and Real Estate / Personal Assets.
 */

export const BUSINESS_POOL = [
  { name: 'Chai Stall Chain', sector: 'Retail', reserve: 8e6, baseYield: 0.0014, capacity: 120, mfg: false, district: 'Old Bazaar' },
  { name: 'Cloud Kitchen Network', sector: 'Retail', reserve: 15e6, baseYield: 0.0015, capacity: 160, mfg: false, district: 'Startup Lane' },
  { name: 'Textile Mill', sector: 'Industry', reserve: 30e6, baseYield: 0.0016, capacity: 220, mfg: true, district: 'Industrial Belt' },
  { name: 'Heritage Hotel', sector: 'Travel', reserve: 40e6, baseYield: 0.0015, capacity: 180, mfg: false, district: 'Waterfront Estates' },
  { name: 'Pharma Plant', sector: 'Pharma', reserve: 55e6, baseYield: 0.0017, capacity: 250, mfg: true, district: 'Industrial Belt' },
  { name: 'Steel Factory', sector: 'Industry', reserve: 70e6, baseYield: 0.0018, capacity: 300, mfg: true, district: 'Industrial Belt' },
  { name: 'Private Airline', sector: 'Travel', reserve: 90e6, baseYield: 0.0017, capacity: 280, mfg: false, district: 'Airport City' },
  { name: 'Shipping Port', sector: 'Industry', reserve: 110e6, baseYield: 0.0018, capacity: 350, mfg: true, district: 'Airport City' },
  { name: 'Diagnostic Lab Chain', sector: 'Pharma', reserve: 24e6, baseYield: 0.0016, capacity: 170, mfg: false, district: 'Financial Quarter' },
  { name: 'Solar Module Plant', sector: 'Energy', reserve: 45e6, baseYield: 0.0016, capacity: 230, mfg: true, district: 'Industrial Belt' },
  { name: 'Cold-Chain Logistics', sector: 'Agri', reserve: 22e6, baseYield: 0.0015, capacity: 190, mfg: false, district: 'Airport City' },
  { name: 'Luxury Mall Complex', sector: 'Estate', reserve: 65e6, baseYield: 0.0016, capacity: 240, mfg: false, district: 'Waterfront Estates' }
];

export const REAL_ESTATE_CATALOG = [
  { id: 're_bandra', name: 'Flat in Bandra', zone: 'Waterfront Estates', type: 'property', price: 18e6, rentYieldAnnual: 0.045, growthAnnual: 0.08, luxury: false },
  { id: 're_villa', name: 'Sea-View Villa', zone: 'Waterfront Estates', type: 'property', price: 32e6, rentYieldAnnual: 0.04, growthAnnual: 0.09, luxury: true },
  { id: 're_nashik', name: 'Land Plot Nashik', zone: 'Industrial Belt', type: 'property', price: 10e6, rentYieldAnnual: 0.015, growthAnnual: 0.12, luxury: false },
  { id: 're_bkc', name: 'Commercial Suite BKC', zone: 'Financial Quarter', type: 'property', price: 28e6, rentYieldAnnual: 0.072, growthAnnual: 0.07, luxury: false },
  { id: 're_warehouse', name: 'Airport Logistics Park', zone: 'Airport City', type: 'property', price: 22e6, rentYieldAnnual: 0.08, growthAnnual: 0.065, luxury: false },
  { id: 'as_sedan', name: 'Executive Sedan', zone: 'Old Bazaar', type: 'vehicle', price: 2.2e6, rentYieldAnnual: 0, growthAnnual: -0.09, luxury: false },
  { id: 'as_suv', name: 'Luxury Flagship SUV', zone: 'Waterfront Estates', type: 'vehicle', price: 8.5e6, rentYieldAnnual: 0, growthAnnual: -0.11, luxury: true }
];

export const MANAGERS_POOL = [
  { name: 'Raghav Menon', skill: 0.72, salaryDaily: 35000, specialty: 'Industry' },
  { name: 'Sneha Kulkarni', skill: 0.85, salaryDaily: 65000, specialty: 'Tech' },
  { name: 'Devansh Kapoor', skill: 0.78, salaryDaily: 48000, specialty: 'Retail' },
  { name: 'Ananya Sen', skill: 0.90, salaryDaily: 85000, specialty: 'Pharma' },
  { name: 'Kabir Malhotra', skill: 0.81, salaryDaily: 55000, specialty: 'Travel' },
  { name: 'Farhan Siddiqui', skill: 0.88, salaryDaily: 78000, specialty: 'Finance' }
];

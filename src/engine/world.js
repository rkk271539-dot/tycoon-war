/**
 * World Factory: creates a fresh, deterministic game state from setup options.
 */

import { hashSeed, createRng } from '../core/rng.js';
import { CONFIG, CORE_IDS } from '../core/config.js';
import { ARCHETYPES } from '../data/archetypes.js';
import { WIFE_DEFAULTS } from '../data/wives.js';
import { BUSINESS_POOL } from '../data/businesses.js';
import { createInitialMacro } from './economy/macro.js';
import { createInitialSectors } from './economy/sectors.js';
import { createInitialFunds } from './economy/market.js';
import { createInitialCompanies as initComps } from './economy/companies.js';
import { createInitialBonds } from './economy/bonds.js';
import { spawnStartup } from './economy/startups.js';
import { createInitialNPCs } from './world/npcs.js';
import { refreshCityOpportunities } from './world/city.js';
import { listNextBusiness } from './deals/auctions.js';
import { getActorNetWorth } from './economy/networth.js';
import { pairKey, dirKey } from './social/relations.js';

export function createNewWorld(setup = {}) {
  const seedNum = hashSeed(setup.seed || Date.now());
  const state = {
    version: 2,
    seed: setup.seed || String(seedNum),
    rngState: seedNum,
    uid: 100,
    day: 1,
    config: {
      difficulty: setup.difficulty || 'normal',
      archetype: setup.archetype || 'shark',
      numberFormat: setup.numberFormat || 'MK',
      theme: setup.theme || 'dark',
      retroSkin: !!setup.retroSkin,
      alertsMode: setup.alertsMode || 'critical' // critical | all | off
    },
    actors: {},
    relations: {
      bond: {},
      trust: {},
      respect: {},
      fear: {},
      debtOfHonour: {}
    },
    lastMetDay: {},
    alliances: [],
    partnerships: [],
    courtingHistory: {},
    macro: createInitialMacro(),
    sectors: createInitialSectors(),
    companies: [],
    companyMap: {},
    funds: [],
    bonds: [],
    estatePriceIndex: 1.0,
    orderFlow: {},
    bizPool: BUSINESS_POOL.map((b) => ({ ...b })),
    businesses: [],
    auctions: [],
    startups: [],
    wifePitch: null,
    wifeVentures: [],
    nextWifePitchDay: 35,
    offers: [],
    npcs: [],
    cityOpportunities: [],
    rumours: [],
    privateIntel: [],
    regulator: { suspicion: { p: 0, w: 0, r: 0, v: 0 }, fines: [] },
    aiBrains: {},
    meeting: null,
    autoRaw: false,
    lastHostileDay: -99,
    history: { p: [], w: [], r: [], v: [] },
    log: [],
    commandLog: [],
    over: null
  };

  const rng = createRng(state);
  const startCash = () => rng.range(CONFIG.startingCashMin, CONFIG.startingCashMax);

  const arch = ARCHETYPES[state.config.archetype] || ARCHETYPES.shark;

  const makeActor = (id, defaults) => ({
    id,
    name: defaults.name,
    age: defaults.age || '',
    firm: defaults.firm || '',
    bio: defaults.bio || '',
    photo: defaults.photo || '',
    gender: id === 'w' || id === 'v' ? 'f' : 'm',
    cash: startCash(),
    reserveBuffer: id === 'r' ? 8e6 : 7e6,
    ap: CONFIG.defaultAP,
    maxAp: CONFIG.defaultAP,
    visitedDistricts: [],
    creditScore: 740,
    charm: Math.round(18 + rng() * 10),
    meetingPrep: 0,
    raw: 0,
    stocks: {},
    funds: {},
    bonds: [],
    commodities: {},
    fds: [],
    loans: [],
    loanCooldown: 0,
    assets: [],
    stakes: [],
    totalTaxPaid: 0,
    lastMonthCash: 0,
    traits: defaults.traits || null,
    skills: defaults.skills || null,
    style: defaults.style || null,
    expertiseSectors: defaults.expertiseSectors || null,
    archetype: defaults.archetype || null
  });

  state.actors.p = makeActor('p', {
    name: setup.pName || 'Arjun Mehta',
    age: setup.pAge || '34',
    firm: setup.pFirm || 'Mehta Holdings',
    bio: setup.pBio || 'Ambitious founder building a multi-sector Indian conglomerate.',
    photo: setup.pPhoto || ''
  });

  state.actors.w = makeActor('w', {
    name: setup.wName || WIFE_DEFAULTS.w.defaultName,
    age: setup.wAge || WIFE_DEFAULTS.w.defaultAge,
    firm: setup.wFirm || WIFE_DEFAULTS.w.defaultFirm,
    bio: setup.wBio || WIFE_DEFAULTS.w.defaultBio,
    photo: setup.wPhoto || '',
    traits: { ...WIFE_DEFAULTS.w.traits },
    skills: { ...WIFE_DEFAULTS.w.skills },
    style: WIFE_DEFAULTS.w.style,
    expertiseSectors: [...WIFE_DEFAULTS.w.expertiseSectors]
  });

  state.actors.r = makeActor('r', {
    name: setup.rName || 'Vikram Rao',
    age: setup.rAge || '36',
    firm: setup.rFirm || 'Rao Conglomerate',
    bio: setup.rBio || arch.tagline,
    photo: setup.rPhoto || '',
    traits: { ...arch.traits },
    archetype: arch.id
  });

  state.actors.v = makeActor('v', {
    name: setup.vName || WIFE_DEFAULTS.v.defaultName,
    age: setup.vAge || WIFE_DEFAULTS.v.defaultAge,
    firm: setup.vFirm || WIFE_DEFAULTS.v.defaultFirm,
    bio: setup.vBio || WIFE_DEFAULTS.v.defaultBio,
    photo: setup.vPhoto || '',
    traits: { ...WIFE_DEFAULTS.v.traits },
    skills: { ...WIFE_DEFAULTS.v.skills },
    style: WIFE_DEFAULTS.v.style,
    expertiseSectors: [...WIFE_DEFAULTS.v.expertiseSectors]
  });

  for (const a of Object.values(state.actors)) {
    a.lastMonthCash = a.cash;
  }

  // Initialize 5-dimensional relationships among core 4
  for (const a of CORE_IDS) {
    for (const b of CORE_IDS) {
      if (a === b) continue;
      const pk = pairKey(a, b);
      const isSpouse = pk === 'p_w' || pk === 'r_v';
      const isRivalSpouse = pk === 'r_v';
      state.relations.trust[dirKey(a, b)] = isSpouse ? (isRivalSpouse ? 54 + rng() * 12 : 64 + rng() * 8) : 34 + rng() * 14;
      state.relations.respect[dirKey(a, b)] = isSpouse ? 62 : 42 + rng() * 10;
      state.relations.fear[dirKey(a, b)] = 10;
      state.relations.debtOfHonour[dirKey(a, b)] = 0;
      if (a < b) {
        state.relations.bond[pk] = isSpouse ? (isRivalSpouse ? 58 + rng() * 12 : 70) : 30 + rng() * 18;
      }
    }
  }

  // Economy init
  const compInit = initComps();
  state.companies = compInit.list;
  state.companyMap = compInit.map;
  state.funds = createInitialFunds(state.companies);
  state.bonds = createInitialBonds(state.macro);
  state.npcs = createInitialNPCs(rng);
  refreshCityOpportunities(state, rng);

  // Seed initial startups & 2 listed auctions
  for (let i = 0; i < 3; i++) spawnStartup(state, rng);
  listNextBusiness(state, rng);
  listNextBusiness(state, rng);

  state.log.unshift({
    day: 1,
    tag: 'P',
    priority: 'info',
    msg: `Dynasty begins! Reach 8x ${state.actors.r.name}'s team net worth.`
  });

  recordNetWorthHistory(state);
  return state;
}

export function recordNetWorthHistory(state) {
  for (const id of CORE_IDS) {
    state.history[id].push(getActorNetWorth(state, id));
    if (state.history[id].length > CONFIG.maxHistoryDays) {
      state.history[id].shift();
    }
  }
}

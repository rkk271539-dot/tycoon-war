/**
 * Real Estate & Personal Assets (GDD 3.8):
 * Rent yields, interest-rate-sensitive appreciation, slow listing vs instant distressed sale.
 */

import { REAL_ESTATE_CATALOG } from '../../data/businesses.js';
import { clamp } from '../../util/math.js';

export function buyAsset(state, actorId, catalogId) {
  const actor = state.actors[actorId];
  const item = REAL_ESTATE_CATALOG.find((x) => x.id === catalogId);
  if (!actor || !item) return { ok: false, error: 'Asset not found' };
  const mult = item.type === 'property' ? state.estatePriceIndex : 1;
  const cost = item.price * mult;
  if (actor.cash < cost) return { ok: false, error: 'Not enough cash' };

  actor.cash -= cost;
  actor.assets.push({
    id: ++state.uid,
    catalogId: item.id,
    name: item.name,
    zone: item.zone,
    type: item.type,
    value: cost,
    costBasis: cost,
    rentYieldAnnual: item.rentYieldAnnual,
    growthAnnual: item.growthAnnual,
    listedForSale: false,
    saleDueDay: 0,
    dailyNet: 0
  });
  return { ok: true, cost, name: item.name };
}

export function sellAsset(state, actorId, assetId, instant = false) {
  const actor = state.actors[actorId];
  const asset = actor?.assets.find((a) => a.id === assetId);
  if (!actor || !asset) return { ok: false, error: 'Asset not found' };

  if (asset.type === 'vehicle' || instant) {
    // Instant sale has 12% distressed haircut for property, 3% for vehicles
    const fee = asset.type === 'property' ? 0.12 : 0.03;
    const proceeds = asset.value * (1 - fee);
    actor.cash += proceeds;
    actor.assets = actor.assets.filter((a) => a.id !== assetId);
    return { ok: true, proceeds, instant: true };
  }

  // Slow real-estate sale (10 to 22 days, 5% transaction cost)
  if (asset.listedForSale) return { ok: false, error: `Already listed; closes Day ${asset.saleDueDay}` };
  asset.listedForSale = true;
  asset.saleDueDay = state.day + 12 + Math.floor((state.macro.liquidity < 45 ? 10 : 4));
  return { ok: true, listed: true, saleDueDay: asset.saleDueDay };
}

export function stepRealEstate(state, rng, events) {
  const m = state.macro;
  const estateSec = state.sectors.Estate;
  // Estate price index responds directly to policy rate & liquidity (GDD 3.15)
  const rateEffect = (0.0625 - m.rate) * 0.25;
  const demandEffect = ((estateSec?.demand || 1) - 1) * 0.015;
  const dailyIndexCh = clamp((rateEffect + demandEffect) / 60 + (rng() - 0.5) * 0.0008, -0.006, 0.007);
  state.estatePriceIndex = clamp(state.estatePriceIndex * (1 + dailyIndexCh), 0.7, 1.8);

  for (const actor of Object.values(state.actors)) {
    for (const a of actor.assets.slice()) {
      if (a.type === 'property') {
        const ch = a.growthAnnual / 360 + dailyIndexCh;
        a.value = Math.max(a.costBasis * 0.45, a.value * (1 + ch));
        const occupancy = clamp(0.85 + (estateSec.demand - 1) * 0.25, 0.6, 0.98);
        const rent = (a.value * a.rentYieldAnnual * occupancy) / 360;
        const upkeep = a.value * 0.00008;
        a.dailyNet = rent - upkeep;
        actor.cash += a.dailyNet;

        if (a.listedForSale && state.day >= a.saleDueDay) {
          const proceeds = a.value * 0.95; // 5% closing cost
          actor.cash += proceeds;
          actor.assets = actor.assets.filter((x) => x.id !== a.id);
          if (actor.id === 'p') {
            events?.emit('news', {
              day: state.day,
              tag: 'P',
              priority: 'info',
              msg: `Property sold: ${a.name} closed for ₹${(proceeds / 1e6).toFixed(2)}M`
            });
          }
        }
      } else {
        a.value = Math.max(2e5, a.value * (1 + a.growthAnnual / 360));
        const upkeep = a.value * 0.0002;
        a.dailyNet = -upkeep;
        actor.cash -= upkeep;
      }
    }
  }
}

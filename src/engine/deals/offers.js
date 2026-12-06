/**
 * Inbox Offers (Share buy/sell offers, Alliance proposals) with expiry (GDD 8.2).
 */

import { joinAlliance } from '../social/alliances.js';
import { transferBizShare } from './shares.js';
import { formatMoney, formatPct } from '../../util/format.js';

export function acceptOffer(state, offerId) {
  const o = state.offers.find((x) => x.id === offerId);
  if (!o) return { ok: false, error: 'Offer expired' };
  state.offers = state.offers.filter((x) => x.id !== offerId);

  if (o.type === 'ally') {
    return joinAlliance(state, o.from, 'p', true);
  }

  const biz = state.businesses.find((b) => b.id === o.bizId);
  if (!biz) return { ok: false, error: 'Business no longer exists' };

  if (o.type === 'sale') {
    if ((biz.sh[o.from] || 0) < o.pct - 0.001 || state.actors.p.cash < o.price) {
      return { ok: false, error: 'Cannot complete purchase' };
    }
    transferBizShare(state, biz, o.from, 'p', o.pct, o.price);
    state.log.unshift({
      day: state.day,
      tag: 'T',
      priority: 'info',
      msg: `You bought ${formatPct(o.pct)} of ${biz.n} from ${state.actors[o.from].name} for ${formatMoney(o.price)}`
    });
    return { ok: true };
  }

  // o.type === 'share' (AI wants to buy from player)
  if ((biz.sh.p || 0) < o.pct - 0.001 || state.actors[o.from].cash < o.price) {
    return { ok: false, error: 'Offer no longer valid' };
  }
  transferBizShare(state, biz, 'p', o.from, o.pct, o.price);
  state.log.unshift({
    day: state.day,
    tag: 'T',
    priority: 'info',
    msg: `You sold ${formatPct(o.pct)} of ${biz.n} to ${state.actors[o.from].name} for ${formatMoney(o.price)}`
  });
  return { ok: true };
}

export function declineOffer(state, offerId) {
  state.offers = state.offers.filter((x) => x.id !== offerId);
  return { ok: true };
}

export function stepOffers(state) {
  state.offers = state.offers.filter((o) => o.expDay > state.day);
}

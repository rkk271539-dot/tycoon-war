/**
 * Registers all game commands into a unified CommandRegistry (GDD 8.1).
 * Both Player UI and Rival/Wife AI execute identically through this registry.
 */

import { createCommandRegistry } from '../core/commands.js';
import { buyStock, sellStock, buyFund, sellFund, buyCommodity, sellCommodity } from './economy/market.js';
import { openFD, breakAllFDs, buyBond, sellBond } from './economy/bonds.js';
import { takeLoan, repayLoan } from './economy/credit.js';
import { buyAsset, sellAsset } from './economy/realestate.js';
import {
  investInStartup,
  launchOwnStartup,
  runDueDiligence,
  fundWifePitch,
  declineWifePitch
} from './economy/startups.js';
import { buyRawMaterial, hireManager, expandBusinessCapex } from './economy/operations.js';
import { placeAuctionBid, runAuctionDueDiligence, advanceAuctionRound, settleAuction } from './deals/auctions.js';
import {
  buyBizShareBlock,
  sellBizShareBlock,
  stakeInPerson,
  unstakeFromPerson,
  tradePersonAsset
} from './deals/shares.js';
import { acceptOffer, declineOffer } from './deals/offers.js';
import { performCourtingAction, callMeeting } from './social/courting.js';
import { proposePartnership, buyoutPartnership } from './social/partnerships.js';
import { joinAlliance, leaveAlliance } from './social/alliances.js';
import { spreadRumour, factCheckRumour } from './social/rumours.js';
import { prepForMeeting } from './social/meetings.js';
import { interactWithNPC } from './world/npcs.js';
import { visitDistrict, claimCityOpportunity } from './world/city.js';

export function buildGameCommands() {
  const reg = createCommandRegistry();

  const guardOverdrawn = (state, actorId) => {
    if (state.actors[actorId]?.cash < 0) {
      return { ok: false, error: 'Overdrawn: cash is negative. Sell assets or repay debt first.' };
    }
    return null;
  };

  // Markets
  reg.register('STOCK_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyStock(s, c.actor, c.sym, c.qty));
  reg.register('STOCK_SELL', (s, c) => sellStock(s, c.actor, c.sym, c.qty));
  reg.register('FUND_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyFund(s, c.actor, c.fundId, c.amount));
  reg.register('FUND_SELL', (s, c) => sellFund(s, c.actor, c.fundId, c.fraction ?? 1));
  reg.register('BOND_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyBond(s, c.actor, c.bondId, c.qty));
  reg.register('BOND_SELL', (s, c) => sellBond(s, c.actor, c.bondId, c.qty));
  reg.register('COMMODITY_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyCommodity(s, c.actor, c.commId, c.amount));
  reg.register('COMMODITY_SELL', (s, c) => sellCommodity(s, c.actor, c.commId, c.fraction ?? 1));

  // Banking & Credit
  reg.register('FD_OPEN', (s, c) => guardOverdrawn(s, c.actor) || openFD(s, c.actor, c.amount, c.termDays));
  reg.register('FD_BREAK', (s, c) => breakAllFDs(s, c.actor));
  reg.register('LOAN_TAKE', (s, c) => takeLoan(s, c.actor, c.loanType, c.amount));
  reg.register('LOAN_REPAY', (s, c) => repayLoan(s, c.actor, c.loanId, c.amount));

  // Real Estate & Assets
  reg.register('ASSET_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyAsset(s, c.actor, c.catalogId));
  reg.register('ASSET_SELL', (s, c) => sellAsset(s, c.actor, c.assetId, !!c.instant));

  // Startups & Wife Pitches
  reg.register('STARTUP_INVEST', (s, c) => guardOverdrawn(s, c.actor) || investInStartup(s, c.actor, c.startupId, c.amount));
  reg.register('STARTUP_LAUNCH', (s, c) => guardOverdrawn(s, c.actor) || launchOwnStartup(s, c.actor, c.seedAmount, c.sector));
  reg.register('STARTUP_DD', (s, c) => runDueDiligence(s, c.actor, c.startupId));
  reg.register('WIFE_PITCH_FUND', (s, c) => guardOverdrawn(s, c.actor) || fundWifePitch(s, c.actor, c.fraction));
  reg.register('WIFE_PITCH_DECLINE', (s, c) => declineWifePitch(s, c.actor));

  // Operating Businesses & Auctions
  reg.register('AUCTION_BID', (s, c) => guardOverdrawn(s, c.actor) || placeAuctionBid(s, c.actor, c.auctionId, c.amount));
  reg.register('AUCTION_DD', (s, c) => runAuctionDueDiligence(s, c.actor, c.auctionId));
  reg.register('AUCTION_NEXT_ROUND', (s, c, ctx) => advanceAuctionRound(s, c.auctionId, ctx?.events));
  reg.register('AUCTION_SETTLE', (s, c, ctx) => settleAuction(s, c.auctionId, ctx?.events));
  reg.register('BIZ_BUY_BLOCK', (s, c) => guardOverdrawn(s, c.actor) || buyBizShareBlock(s, c.actor, c.sellerId, c.bizId, false));
  reg.register('BIZ_FORCE_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyBizShareBlock(s, c.actor, c.sellerId, c.bizId, true));
  reg.register('BIZ_SELL_BLOCK', (s, c) => sellBizShareBlock(s, c.actor, c.buyerId, c.bizId));
  reg.register('BIZ_HIRE_MGR', (s, c) => hireManager(s, c.actor, c.bizId, c.managerIdx));
  reg.register('BIZ_CAPEX', (s, c) => guardOverdrawn(s, c.actor) || expandBusinessCapex(s, c.actor, c.bizId));
  reg.register('RAW_BUY', (s, c) => guardOverdrawn(s, c.actor) || buyRawMaterial(s, c.actor, c.units));

  // Stakes, Person Assets & Offers
  reg.register('STAKE_IN', (s, c) => guardOverdrawn(s, c.actor) || stakeInPerson(s, c.actor, c.targetId, c.amount));
  reg.register('STAKE_OUT', (s, c) => unstakeFromPerson(s, c.actor, c.targetId, c.fraction ?? 1));
  reg.register('PERSON_ASSET_BUY', (s, c) => guardOverdrawn(s, c.actor) || tradePersonAsset(s, c.actor, c.targetId, c.assetId, false));
  reg.register('PERSON_ASSET_SELL', (s, c) => tradePersonAsset(s, c.targetId, c.actor, c.assetId, true));
  reg.register('OFFER_ACCEPT', (s, c) => acceptOffer(s, c.offerId));
  reg.register('OFFER_DECLINE', (s, c) => declineOffer(s, c.offerId));

  reg.register('SEND_SHARE_OFFER', (s, c) => {
    if (s.offers.length >= 5) return { ok: false, error: 'Inbox full' };
    s.offers.push({
      id: ++s.uid,
      type: 'share',
      from: c.actor,
      bizId: c.bizId,
      pct: c.pct,
      price: c.price,
      expDay: s.day + 4
    });
    const biz = s.businesses.find((b) => b.id === c.bizId);
    s.log.unshift({
      day: s.day,
      tag: c.actor.toUpperCase(),
      priority: 'important',
      msg: `${s.actors[c.actor].name} offered ₹${(c.price / 1e6).toFixed(2)}M for ${(c.pct * 100).toFixed(0)}% of your ${biz?.n || 'business'}`
    });
    return { ok: true };
  });

  reg.register('SEND_ALLY_OFFER', (s, c) => {
    if (s.offers.some((o) => o.type === 'ally' && o.from === c.actor)) return { ok: false };
    s.offers.push({
      id: ++s.uid,
      type: 'ally',
      from: c.actor,
      expDay: s.day + 5
    });
    s.log.unshift({
      day: s.day,
      tag: c.actor.toUpperCase(),
      priority: 'important',
      msg: `${s.actors[c.actor].name} proposed an alliance to YOU!`
    });
    return { ok: true };
  });

  // Social, Courting, Partnerships, Alliances, Rumours, Meetings
  reg.register('COURT_ACTION', (s, c) => performCourtingAction(s, c.actor, c.targetId, c.actionId));
  reg.register('MEET_PERSON', (s, c) => callMeeting(s, c.actor, c.targetId));
  reg.register('PARTNERSHIP_PROPOSE', (s, c) => proposePartnership(s, c.actor, c.partnerId, c.sector, c.capital));
  reg.register('PARTNERSHIP_BUYOUT', (s, c) => buyoutPartnership(s, c.actor, c.partnershipId));
  reg.register('ALLY_JOIN', (s, c) => joinAlliance(s, c.actor, c.targetId, false));
  reg.register('ALLY_LEAVE', (s, c) => leaveAlliance(s, c.actor));
  reg.register('RUMOUR_SPREAD', (s, c) => spreadRumour(s, c.actor, c.targetId, c.audienceId, c.targetSym));
  reg.register('RUMOUR_CHECK', (s, c) => factCheckRumour(s, c.actor, c.rumourId));
  reg.register('MEETING_PREP', (s, c) => prepForMeeting(s, c.actor, c.mode));

  // City & NPCs
  reg.register('NPC_INTERACT', (s, c) => interactWithNPC(s, c.actor, c.npcId, c.action));
  reg.register('CITY_VISIT', (s, c) => visitDistrict(s, c.actor, c.districtId));
  reg.register('CITY_CLAIM', (s, c) => claimCityOpportunity(s, c.actor, c.oppId));

  return reg;
}

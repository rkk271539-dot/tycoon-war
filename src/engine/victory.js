/**
 * Victory & Defeat Conditions (GDD 1.2, 2.4):
 * Team combined net worth reaches 8x the rival team (or <= 0.125x).
 */

import { CONFIG } from '../core/config.js';
import { getActorNetWorth } from './economy/networth.js';
import { getTeamMembers } from './social/alliances.js';

export function getTeamNetWorth(state, actorId) {
  return getTeamMembers(state, actorId).reduce((s, id) => s + getActorNetWorth(state, id), 0);
}

export function getPlayerRivalRatio(state) {
  const sameTeam = getTeamMembers(state, 'p').includes('r');
  const pVal = sameTeam ? getActorNetWorth(state, 'p') : getTeamNetWorth(state, 'p');
  const rVal = sameTeam ? getActorNetWorth(state, 'r') : getTeamNetWorth(state, 'r');
  if (rVal <= 0) return pVal > 0 ? 99 : 1;
  return pVal / rVal;
}

export function checkVictory(state) {
  if (state.over) return state.over;
  const sameTeam = getTeamMembers(state, 'p').includes('r');
  const a = sameTeam ? getActorNetWorth(state, 'p') : getTeamNetWorth(state, 'p');
  const b = sameTeam ? getActorNetWorth(state, 'r') : getTeamNetWorth(state, 'r');

  if (a >= CONFIG.winRatio * b || (b <= 0 && a > 0)) {
    state.over = {
      winner: 'p',
      title: 'DYNASTY VICTORY! YOU REACHED 8x THE RIVAL!',
      ratio: b > 0 ? a / b : 99
    };
  } else if (b >= CONFIG.winRatio * a || a <= 0) {
    state.over = {
      winner: 'r',
      title: 'DEFEAT: THE RIVAL REACHED 8x YOUR NET WORTH',
      ratio: b > 0 ? a / b : 0
    };
  }
  return state.over;
}

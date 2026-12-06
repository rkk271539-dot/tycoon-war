/**
 * Rivals & Leaderboard Screen (GDD 7.4).
 */

import { CORE_IDS, COLORS } from '../../core/config.js';
import { esc, avatarImg, photoUploadControl, fmt, fmtPct, logItemsHtml } from '../components/common.js';
import { getActorNetWorth, getStockPortfolioValue, getFDValue, getTotalDebt } from '../../engine/economy/networth.js';
import { getAlliance } from '../../engine/social/alliances.js';

export function renderRivalsScreen(state) {
  // Build Team Leaderboard
  const seen = new Set();
  const teams = [];
  for (const id of CORE_IDS) {
    const al = getAlliance(state, id);
    if (al) {
      if (seen.has(al.id)) continue;
      seen.add(al.id);
      teams.push({ name: `${al.name} (Alliance)`, members: al.members });
    } else {
      teams.push({ name: state.actors[id].name, members: [id] });
    }
  }
  teams.forEach((t) => {
    t.nw = t.members.reduce((s, m) => s + getActorNetWorth(state, m), 0);
    t.cash = t.members.reduce((s, m) => s + state.actors[m].cash, 0);
  });
  teams.sort((a, b) => b.nw - a.nw);

  return `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Dynasty Leaderboard</h3></div>
      ${teams.map((t, i) => `
        <div class="row">
          <div>
            <div><b>#${i + 1} ${i === 0 ? '👑 ' : ''}${esc(t.name)}</b></div>
            <div class="m" style="font-size:12px;">${t.members.map((m) => esc(state.actors[m].name)).join(' + ')}</div>
          </div>
          <div style="text-align:right;">
            <b class="mono">${fmt(state, t.nw)}</b>
            <div class="m mono" style="font-size:11px;">${i === 0 ? 'LEADING' : `${(teams[0].nw / Math.max(1, t.nw)).toFixed(2)}x behind`}</div>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="grid-2">
      ${['r', 'v'].map((id) => {
        const e = state.actors[id];
        const nw = getActorNetWorth(state, id);
        const holdings = state.businesses.filter((b) => b.sh[id]);
        return `
          <div class="card" style="margin-bottom:0;">
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px;">
              ${avatarImg(e, 'avatar-lg')}
              <div style="flex:1;min-width:150px;">
                <input class="input" style="font-weight:700;" data-rename-actor="${id}" value="${esc(e.name)}">
                <div class="m" style="font-size:12px;margin-top:4px;">${esc(e.firm)}${e.archetype ? ` · ${e.archetype.toUpperCase()}` : ''}</div>
                ${photoUploadControl(id, !!e.photo)}
              </div>
            </div>
            <div class="row" style="padding:4px 0;"><span class="m">Net Worth</span><b class="mono ${COLORS[id]}">${fmt(state, nw)}</b></div>
            <div class="row" style="padding:4px 0;"><span class="m">Cash</span><span class="mono">${fmt(state, e.cash)}</span></div>
            <div class="row" style="padding:4px 0;"><span class="m">Stocks</span><span class="mono">${fmt(state, getStockPortfolioValue(state, id))}</span></div>
            <div class="row" style="padding:4px 0;"><span class="m">FDs / Debt</span><span class="mono">${fmt(state, getFDValue(state, id))} / <span class="d">${fmt(state, getTotalDebt(state, id))}</span></span></div>
            <div style="margin-top:8px;font-size:12px;">
              <b>Holdings:</b>
              ${holdings.length ? holdings.map((b) => `<div>• ${esc(b.n)} (${fmtPct(b.sh[id])})</div>`).join('') : '<div class="m">No private businesses</div>'}
              ${e.assets.map((a) => `<div>• ${esc(a.name)} (${fmt(state, a.value)})</div>`).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="card" style="margin-top:12px;">
      <div class="card-header"><h3 class="card-title">Rival Activity Log</h3></div>
      ${logItemsHtml(state.log, ['R', 'V', 'T'], 16)}
    </div>
  `;
}

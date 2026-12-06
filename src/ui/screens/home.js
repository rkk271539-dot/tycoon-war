/**
 * Home / Command Center Screen (GDD 7.4).
 */

import { CORE_IDS, COLORS } from '../../core/config.js';
import { getCalendarInfo } from '../../core/clock.js';
import { esc, avatarImg, fmt, fmtPct, logItemsHtml } from '../components/common.js';
import { getActorNetWorth, getNetWorthBreakdown } from '../../engine/economy/networth.js';
import { getTeamNetWorth, getPlayerRivalRatio } from '../../engine/victory.js';
import { getAlliance } from '../../engine/social/alliances.js';
import { clamp } from '../../util/math.js';

export function renderHomeScreen(state) {
  const cal = getCalendarInfo(state.day);
  const m = state.macro;
  const ratio = getPlayerRivalRatio(state);
  const p = state.actors.p;
  const pBd = getNetWorthBreakdown(state, 'p');
  const al = getAlliance(state, 'p');
  const pctBar = clamp((Math.log(Math.max(0.125, ratio)) / Math.log(8)) * 50 + 50, 0, 100);

  const pitch = state.wifePitch;
  const offers = state.offers;

  return `
    ${state.day <= 5 ? `
      <div class="card" style="border-color:var(--accent);background:linear-gradient(135deg,rgba(245,158,11,0.12),transparent);">
        <div class="card-header">
          <h3 class="card-title ac">👋 Quick Start Guide (First 10 Days)</h3>
        </div>
        <div style="font-size:13px;" class="m">
          1. Check <b>Markets</b> to buy undervalued stocks (compare Price vs Fair Value) or Real Estate.<br>
          2. Use your <b>3 daily Action Points (AP)</b> in <b>City Map</b> or <b>People</b> to build trust & uncover intel.<br>
          3. Join <b>Business Auctions</b> in the Business tab & prepare for the <b>Day 50 Meeting</b>!
        </div>
      </div>
    ` : ''}

    ${pitch ? `
      <div class="card" style="border-color:var(--blue);">
        <div class="card-header">
          <h3 class="card-title b">💡 Startup Pitch from ${esc(state.actors[pitch.wifeId].name)}</h3>
          <span class="tag">Expires D${pitch.expDay}</span>
        </div>
        <div><b>${esc(pitch.name)}</b> · Needs <b class="mono">${fmt(state, pitch.amt)}</b> · Risk: <b>${pitch.riskLabel}</b></div>
        <div class="m" style="font-size:13px;margin:6px 0;">
          Success pays ${(pitch.profitRatio * 100).toFixed(0)}% profit split 50-50 plus Bond, Trust & Charm. Funded: ${fmt(state, pitch.inv.p)} (You), ${fmt(state, pitch.inv.r)} (Rival).
        </div>
        ${!pitch.inv.p && !pitch.declined ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn" data-cmd='{"type":"WIFE_PITCH_FUND","fraction":1}'>Fund Full (${fmt(state, pitch.amt - pitch.inv.r)})</button>
            <button class="btn secondary" data-cmd='{"type":"WIFE_PITCH_FUND","fraction":0.5}'>Fund Half (${fmt(state, pitch.amt * 0.5)})</button>
            <button class="btn danger" data-cmd='{"type":"WIFE_PITCH_DECLINE"}'>Decline</button>
          </div>
        ` : '<div class="g" style="font-size:13px;">Response recorded.</div>'}
      </div>
    ` : ''}

    ${offers.length ? `
      <div class="card" style="border-color:var(--accent);">
        <div class="card-header">
          <h3 class="card-title ac">📩 Pending Inbox Offers (${offers.length})</h3>
        </div>
        ${offers.map((o) => {
          const from = state.actors[o.from]?.name || o.from;
          const biz = state.businesses.find((b) => b.id === o.bizId);
          const text = o.type === 'ally'
            ? `${esc(from)} proposes an Alliance`
            : o.type === 'sale'
            ? `${esc(from)} offers you ${fmtPct(o.pct)} of ${esc(biz?.n || '?')} for ${fmt(state, o.price)}`
            : `${esc(from)} bids ${fmt(state, o.price)} for ${fmtPct(o.pct)} of your ${esc(biz?.n || '?')}`;
          return `
            <div class="row">
              <div>
                <div>${text}</div>
                <div class="m" style="font-size:12px;">Expires Day ${o.expDay}</div>
              </div>
              <div style="display:flex;gap:6px;">
                <button class="btn btn-sm success" data-cmd='{"type":"OFFER_ACCEPT","offerId":${o.id}}'>Accept</button>
                <button class="btn btn-sm danger" data-cmd='{"type":"OFFER_DECLINE","offerId":${o.id}}'>Decline</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    <!-- Morning Brief & Dynasty Ratio -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Morning Brief · Y${cal.year} M${cal.month} (${cal.season})</h3>
        <span class="tag">${m.regime}</span>
      </div>
      <div class="grid-4" style="margin-bottom:12px;">
        <div><div class="m" style="font-size:11px;">Policy Rate</div><b class="mono">${(m.rate * 100).toFixed(2)}%</b></div>
        <div><div class="m" style="font-size:11px;">Inflation</div><b class="mono">${(m.inflation * 100).toFixed(1)}%</b></div>
        <div><div class="m" style="font-size:11px;">GDP Growth</div><b class="mono">${(m.gdpGrowth * 100).toFixed(1)}%</b></div>
        <div><div class="m" style="font-size:11px;">Market Mood</div><b class="mono ${m.mood >= 0 ? 'g' : 'd'}">${m.mood >= 0 ? 'Bullish' : 'Fearful'} (${m.mood.toFixed(2)})</b></div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;">
        <span>${al ? `Team (${esc(al.name)}) vs Rival Team` : 'Your Net Worth vs Rival'}</span>
        <b class="mono ${ratio >= 1 ? 'g' : 'd'}">${ratio.toFixed(2)}x <span class="m">/ 8.00x Goal</span></b>
      </div>
      <div class="progress"><i style="width:${pctBar}%"></i></div>
      <div class="m" style="font-size:12px;margin-bottom:10px;">
        Your Team: <b class="mono">${fmt(state, getTeamNetWorth(state, 'p'))}</b> · Rival Team: <b class="mono">${fmt(state, getTeamNetWorth(state, 'r'))}</b> · Next 50-Day Meeting in <b>${cal.daysUntilMeeting}d</b>
      </div>
      <canvas id="nw-chart" class="chart-box"></canvas>
      <div style="display:flex;gap:12px;font-size:12px;margin-top:6px;flex-wrap:wrap;">
        <span class="g">● ${esc(state.actors.p.name)}</span>
        <span class="b">● ${esc(state.actors.w.name)}</span>
        <span class="d">● ${esc(state.actors.r.name)}</span>
        <span class="u">● ${esc(state.actors.v.name)}</span>
      </div>
    </div>

    <!-- 4 Cast Cards -->
    <div class="grid-2">
      ${CORE_IDS.map((id) => {
        const e = state.actors[id];
        const nw = getActorNetWorth(state, id);
        return `
          <div class="card" style="margin-bottom:0;">
            <div style="display:flex;gap:12px;align-items:center;">
              ${avatarImg(e)}
              <div style="min-width:0;flex:1;">
                <div class="${COLORS[id]}" style="font-weight:700;font-size:15px;">${esc(e.name)}</div>
                <div class="m" style="font-size:12px;">${esc(e.firm)}${e.style ? ` · ${e.style}` : ''}</div>
                <div style="display:flex;justify-content:space-between;font-size:13px;margin-top:6px;">
                  <span class="m">Net Worth</span><b class="mono">${fmt(state, nw)}</b>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:12px;">
                  <span class="m">Cash</span><span class="mono">${fmt(state, e.cash)}</span>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <!-- Portfolio Snapshot -->
    <div class="card" style="margin-top:12px;">
      <div class="card-header">
        <h3 class="card-title">Your Balance Sheet</h3>
        <button class="btn btn-sm secondary" data-nav="reports">Full Report</button>
      </div>
      <div class="grid-4" style="font-size:13px;">
        <div><div class="m" style="font-size:11px;">Cash</div><b class="mono">${fmt(state, pBd.cash)}</b></div>
        <div><div class="m" style="font-size:11px;">Stocks & Funds</div><b class="mono">${fmt(state, pBd.stocks + pBd.funds)}</b></div>
        <div><div class="m" style="font-size:11px;">Real Estate</div><b class="mono">${fmt(state, pBd.realEstate)}</b></div>
        <div><div class="m" style="font-size:11px;">Biz & Startups</div><b class="mono">${fmt(state, pBd.businesses + pBd.startups)}</b></div>
        <div><div class="m" style="font-size:11px;">FDs & Bonds</div><b class="mono">${fmt(state, pBd.fds + pBd.bonds)}</b></div>
        <div><div class="m" style="font-size:11px;">Charm</div><b class="mono">${Math.round(p.charm)}/100</b></div>
        <div><div class="m" style="font-size:11px;">Credit Score</div><b class="mono">${Math.round(p.creditScore)}</b></div>
        <div><div class="m" style="font-size:11px;">Debt</div><b class="mono d">${fmt(state, pBd.debt)}</b></div>
      </div>
    </div>

    <!-- Mobile News Feed (Desktop shows right rail too) -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Latest News & Events</h3>
        <button class="btn btn-sm secondary" data-nav="intel">Intel & Rumours</button>
      </div>
      ${logItemsHtml(state.log, null, 10)}
    </div>
  `;
}

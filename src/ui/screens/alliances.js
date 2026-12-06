/**
 * Alliances & 50-Day Meeting Prep Screen (GDD 6.3, 6.4).
 */

import { AI_CORE_IDS, CONFIG } from '../../core/config.js';
import { getCalendarInfo } from '../../core/clock.js';
import { esc, fmt } from '../components/common.js';
import { getAlliance } from '../../engine/social/alliances.js';
import { getBond, getTrust } from '../../engine/social/relations.js';

export function renderAlliancesScreen(state) {
  const myAl = getAlliance(state, 'p');
  const cal = getCalendarInfo(state.day);
  const p = state.actors.p;

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Alliances & Coalitions</h3>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:10px;">
        Requires Bond & Mutual Trust 60+ to join. Locked for 30 days, then renewed only if average Bond & Trust >= 85. Allies share team net worth for the 8x victory race!
      </div>
      ${myAl ? `
        <div style="background:var(--card-alt);border:1px solid var(--green);border-radius:10px;padding:12px;">
          <div class="g" style="font-weight:800;font-size:15px;">★ ${esc(myAl.name)}</div>
          <div style="margin:6px 0;">Members: <b>${myAl.members.map((m) => esc(state.actors[m].name)).join(', ')}</b></div>
          <div class="m" style="font-size:12px;">Review in ${Math.max(0, CONFIG.allianceLockDays - (state.day - myAl.reviewDay))} days</div>
          <button class="btn btn-sm danger" style="margin-top:8px;" data-cmd='{"type":"ALLY_LEAVE"}'>Leave Alliance</button>
        </div>
      ` : `
        <div class="m" style="margin-bottom:8px;">You are currently independent. Invite a partner:</div>
        ${AI_CORE_IDS.map((id) => {
          const b = getBond(state, 'p', id);
          const t1 = getTrust(state, id, 'p');
          const t2 = getTrust(state, 'p', id);
          const ready = b >= 60 && t1 >= 60 && t2 >= 60 && !getAlliance(state, id);
          return `
            <div class="row">
              <div>
                <b>${esc(state.actors[id].name)}</b>
                <div class="m mono" style="font-size:12px;">Bond ${Math.round(b)}/60 · Mutual Trust ${Math.round(Math.min(t1, t2))}/60</div>
              </div>
              <button class="btn btn-sm ${ready ? 'success' : 'secondary'}" data-cmd='{"type":"ALLY_JOIN","targetId":"${id}"}'>Invite</button>
            </div>
          `;
        }).join('')}
      `}
    </div>

    ${state.alliances.length ? `
      <div class="card">
        <div class="card-header"><h3 class="card-title">All Active Coalitions</h3></div>
        ${state.alliances.map((a) => `
          <div class="row">
            <span><b>${esc(a.name)}</b>: ${a.members.map((m) => esc(state.actors[m].name)).join(', ')}</span>
            <span class="m mono" style="font-size:12px;">Next Review D${a.reviewDay + 30}</span>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">50-Day Business Meeting Prep</h3>
        <span class="tag ac">In ${cal.daysUntilMeeting} days</span>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:8px;">
        Current Charm: <b class="mono">${Math.round(p.charm)}/100</b> · Prep Bonus: <b class="mono">+${Math.round(p.meetingPrep || 0)}</b>. Charm halves after each meeting.
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm" data-cmd='{"type":"MEETING_PREP","mode":"research"}'>Research Brief (1 AP, ${fmt(state, 1e6)})</button>
        <button class="btn btn-sm" data-cmd='{"type":"MEETING_PREP","mode":"rehearse"}'>Pitch Deck Rehearsal (1 AP, ${fmt(state, 3e6)})</button>
        <button class="btn btn-sm" data-cmd='{"type":"MEETING_PREP","mode":"roadshow"}'>Investor Roadshow (1 AP, ${fmt(state, 6e6)})</button>
      </div>
    </div>
  `;
}

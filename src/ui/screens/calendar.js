/**
 * Calendar & Upcoming Deadlines Screen (GDD 2.2, 7.4).
 */

import { getCalendarInfo } from '../../core/clock.js';
import { esc, fmt } from '../components/common.js';

export function renderCalendarScreen(state) {
  const cal = getCalendarInfo(state.day);
  const nextQuarter = state.day + (90 - ((state.day - 1) % 90));
  const nextBudget = state.day + (360 - ((state.day - 1) % 360));
  const nextMeeting = state.day + cal.daysUntilMeeting;

  const events = [
    { day: nextMeeting, title: '50-Day Business Meeting (Wives Capital Allocation)', kind: 'Critical' },
    { day: nextQuarter, title: 'Quarterly Company Earnings Season', kind: 'Market' },
    { day: nextBudget, title: 'Annual Union Budget & RBI Policy Review', kind: 'Macro' },
    ...state.auctions.map((a) => ({ day: a.expDay, title: `Auction Closes: ${a.spec.name}`, kind: 'Auction' })),
    ...state.actors.p.fds.map((f) => ({ day: f.dueDay, title: `FD Matures: ${fmt(state, f.amt)}`, kind: 'Bank' })),
    ...state.wifeVentures.filter((v) => v.inv.p).map((v) => ({ day: v.dueDay, title: `Venture Result: ${v.name}`, kind: 'Startup' }))
  ].sort((a, b) => a.day - b.day);

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Financial Calendar · Year ${cal.year}, Month ${cal.month}, Day ${cal.dayOfMonth}</h3>
        <span class="tag">${cal.season}</span>
      </div>
      ${events.map((e) => `
        <div class="row">
          <div>
            <div><b>${esc(e.title)}</b></div>
            <div class="m" style="font-size:12px;">${e.kind} · In <b>${Math.max(0, e.day - state.day)}</b> days</div>
          </div>
          <span class="tag mono">Day ${e.day}</span>
        </div>
      `).join('')}
    </div>
  `;
}

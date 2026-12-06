/**
 * City Map Screen: 6 Districts, Daily NPC Presence & Time-Limited Opportunities (GDD 4.6).
 */

import { DISTRICTS } from '../../data/worldData.js';
import { esc, fmt } from '../components/common.js';

export function renderMapScreen(state) {
  const p = state.actors.p;

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">City Districts</h3>
        <span class="ap-badge">⚡ ${p.ap}/${p.maxAp} AP Left Today</span>
      </div>
      <div class="m" style="font-size:12px;">
        Visiting a district costs <b>1 AP</b> and reveals who is around plus today's time-limited opportunities.
      </div>
    </div>

    <div class="grid-2">
      ${DISTRICTS.map((d) => {
        const visited = p.visitedDistricts.includes(d.id);
        const npcsHere = state.npcs.filter((n) => n.currentDistrict === d.id && n.tier !== 'C').slice(0, 5);
        const opps = state.cityOpportunities.filter((o) => o.district === d.id && !o.claimed);
        return `
          <div class="card" style="margin-bottom:0;">
            <div class="card-header">
              <h3 class="card-title">${d.icon} ${esc(d.name)}</h3>
              ${visited ? '<span class="tag g">Visited Today</span>' : `<button class="btn btn-sm" data-cmd='{"type":"CITY_VISIT","districtId":"${d.id}"}'>Visit (1 AP)</button>`}
            </div>
            <div class="m" style="font-size:12px;margin-bottom:8px;">${esc(d.desc)}</div>
            ${visited ? `
              <div style="font-size:12px;margin-bottom:8px;">
                <b>Key Contacts Here:</b>
                ${npcsHere.length ? npcsHere.map((n) => `<div class="row" style="padding:4px 0;"><span>${esc(n.name)} (${n.role})</span><button class="btn btn-sm secondary" data-cmd='{"type":"NPC_INTERACT","npcId":"${n.id}","action":"meet"}'>Meet</button></div>`).join('') : '<div class="m">Quiet today.</div>'}
              </div>
              ${opps.map((o) => `
                <div style="background:var(--card-alt);border:1px solid var(--accent);border-radius:8px;padding:8px;margin-top:6px;">
                  <div style="font-weight:700;font-size:13px;" class="ac">${esc(o.title)}</div>
                  <div class="m" style="font-size:12px;margin:3px 0;">${esc(o.desc)}</div>
                  <button class="btn btn-sm" data-cmd='{"type":"CITY_CLAIM","oppId":${o.id}}'>Claim (${fmt(state, o.cost)})</button>
                </div>
              `).join('')}
            ` : '<div class="m" style="font-size:12px;">Visit to scout contacts & daily deals.</div>'}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

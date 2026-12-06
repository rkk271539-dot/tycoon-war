/**
 * Intel, Rumours & AI Inspector Screen (GDD 3.13, 5.11, 6.6).
 */

import { AI_CORE_IDS, COLORS } from '../../core/config.js';
import { esc, logItemsHtml } from '../components/common.js';

export function renderIntelScreen(state, ui) {
  const showInspector = !!ui.showInspector;

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Private Intelligence Desk (${state.privateIntel.length})</h3>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:6px;">
        Confirmed tips from Brokers, Journalists & Financial Quarter briefings.
      </div>
      ${state.privateIntel.length ? state.privateIntel.map((item) => `
        <div class="row">
          <div>
            <div>${esc(item.text)}</div>
            <div class="m" style="font-size:11px;">Day ${item.day} · Source: ${esc(item.source)} (${item.reliability}% reliable)</div>
          </div>
        </div>
      `).join('') : '<div class="m">No private intelligence yet. Visit Financial Quarter or talk to Brokers in People.</div>'}
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Rumours & Information Warfare</h3>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:8px;">
        Rumours are weak signals (max ±3 pts, fade in 3 days). Spreading false stories risks SEBI fines & trust loss if caught.
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button class="btn btn-sm secondary" data-cmd='{"type":"RUMOUR_SPREAD","targetId":"r","audienceId":"w"}'>Whisper vs Rival to Your Wife (1 AP)</button>
        <button class="btn btn-sm secondary" data-cmd='{"type":"RUMOUR_SPREAD","targetId":"r","audienceId":"v"}'>Whisper vs Rival to Rival Wife (1 AP)</button>
      </div>
      ${state.rumours.length ? state.rumours.map((r) => `
        <div class="row">
          <div>
            <div>${esc(r.text)}</div>
            <div class="m" style="font-size:11px;">Day ${r.day} · Source reliability: ${r.reliability}% · ${r.factChecked ? '<span class="d">Debunked</span>' : `Fades D${r.expiresDay}`}</div>
          </div>
          ${!r.factChecked ? `<button class="btn btn-sm secondary" data-cmd='{"type":"RUMOUR_CHECK","rumourId":${r.id}}'>Fact-Check (1 AP, 250K)</button>` : ''}
        </div>
      `).join('') : '<div class="m">No active rumours circulating today.</div>'}
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Agent AI Inspector (Explainability)</h3>
        <button class="btn btn-sm ${showInspector ? 'active' : 'secondary'}" data-ui="showInspector:${!showInspector}">
          ${showInspector ? 'Hide Inspector' : 'Inspect AI Minds'}
        </button>
      </div>
      ${showInspector ? `
        <div class="m" style="font-size:12px;margin-bottom:8px;">Shows each AI agent's current Goal, Multi-Day Plan, Beliefs & Top 3 Utility-Scored Actions (GDD 5.11).</div>
        ${AI_CORE_IDS.map((id) => {
          const b = state.aiBrains[id];
          if (!b) return '';
          return `
            <div style="border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px;">
              <div class="${COLORS[id]}" style="font-weight:700;">${esc(state.actors[id].name)}</div>
              <div class="m" style="font-size:12px;">Goal: <b>${esc(b.goal)}</b> · Plan: <b>${esc(b.lastInspect.plan)}</b></div>
              <div class="m" style="font-size:11px;">Beliefs: Player favors <b>${b.beliefs.playerFavSector}</b>, Cash ratio ${(b.beliefs.playerCashRatio * 100).toFixed(0)}%</div>
              <div style="margin-top:4px;font-size:12px;">
                ${(b.lastInspect.topActions || []).map((a, idx) => `<div>#${idx + 1} ${esc(a.label)} <span class="mono ac">[${a.score}]</span></div>`).join('')}
              </div>
            </div>
          `;
        }).join('')}
      ` : '<div class="m" style="font-size:12px;">Toggle to inspect live AI utility scores & multi-day plans.</div>'}
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">Full News Archive</h3></div>
      ${logItemsHtml(state.log, null, 40)}
    </div>
  `;
}

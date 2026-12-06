/**
 * Startups Screen: Deal Flow, Cap Tables, Due Diligence, Launch Own Venture (GDD 3.10).
 */

import { esc, fmt, fmtPct } from '../components/common.js';
import { SECTOR_LIST } from '../../data/sectors.js';

export function renderStartupsScreen(state) {
  const raising = state.startups.filter((s) => s.status === 'raising');
  const active = state.startups.filter((s) => s.status === 'active' && (s.capTable.p || s.founderId === 'p'));

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Launch Your Own Startup</h3>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:8px;">
        Found a Seed startup under ${esc(state.actors.p.firm)}. High risk, high upside via Series rounds & IPO/acquisition exits.
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <select id="startup-sector-sel" class="select" style="width:auto;min-height:38px;">
          ${SECTOR_LIST.map((s) => `<option value="${s}">${s}</option>`).join('')}
        </select>
        <button class="btn btn-sm" data-launch-startup="1000000">Seed ₹1M</button>
        <button class="btn btn-sm" data-launch-startup="3000000">Seed ₹3M</button>
        <button class="btn btn-sm" data-launch-startup="6000000">Seed ₹6M</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Startup Deal Flow (${raising.length} Open Rounds)</h3>
      </div>
      ${raising.length ? raising.map((st) => {
        const dd = st.diligenceBy.p;
        const signal = dd ? st.pmf : st.noisySignal;
        const pctFilled = Math.min(100, (st.raisedThisRound / Math.max(1, st.askAmount)) * 100);
        return `
          <div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px;">
            <div class="card-header">
              <div>
                <b>${esc(st.name)}</b> <span class="tag">${st.stage}</span> <span class="tag">${st.sector}</span>
              </div>
              <span class="m mono" style="font-size:12px;">Closes D${st.roundExpiryDay}</span>
            </div>
            <div class="m" style="font-size:12px;">Founder: <b>${esc(st.founderName)}</b> · Valuation: <b class="mono">${fmt(state, st.valuation)}</b> · Ask: <b class="mono">${fmt(state, st.askAmount)}</b></div>
            <div class="progress"><i style="width:${pctFilled}%"></i></div>
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px;">
              <span>Raised: <b class="mono">${fmt(state, st.raisedThisRound)}</b></span>
              <span>${dd ? `<b class="g">Audited PMF: ${(signal * 100).toFixed(0)}%</b>` : `Est. Traction: ~${(signal * 100).toFixed(0)}% (noisy)`}</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm" data-cmd='{"type":"STARTUP_INVEST","startupId":${st.id},"amount":1000000}'>Invest 1M</button>
              <button class="btn btn-sm" data-cmd='{"type":"STARTUP_INVEST","startupId":${st.id},"amount":3000000}'>Invest 3M</button>
              ${!dd ? `<button class="btn btn-sm secondary" data-cmd='{"type":"STARTUP_DD","startupId":${st.id}}'>Due Diligence (400K)</button>` : ''}
            </div>
          </div>
        `;
      }).join('') : '<div class="m">No open rounds today. New startups pitch frequently.</div>'}
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Your Venture Portfolio (${active.length + state.wifeVentures.filter((v) => v.inv.p).length})</h3>
      </div>
      ${active.map((st) => {
        const mySh = st.capTable.p || 0;
        return `
          <div class="row">
            <div style="flex:1;">
              <div><b>${esc(st.name)}</b> <span class="tag">${st.stage}</span></div>
              <div class="m mono" style="font-size:12px;">Val ${fmt(state, st.valuation)} · Your Stake: <b>${fmtPct(mySh)}</b> (${fmt(state, st.valuation * mySh)}) · Runway ${st.runwayMonths.toFixed(1)}m</div>
            </div>
          </div>
        `;
      }).join('')}
      ${state.wifeVentures.filter((v) => v.inv.p).map((v) => `
        <div class="row">
          <div>
            <div><b>${esc(v.name)}</b> <span class="tag b">With ${esc(state.actors[v.wifeId].name)}</span></div>
            <div class="m mono" style="font-size:12px;">Invested ${fmt(state, v.inv.p)} · Outcome Day ${v.dueDay}</div>
          </div>
        </div>
      `).join('')}
      ${!active.length && !state.wifeVentures.some((v) => v.inv.p) ? '<div class="m">No startup equity held yet.</div>' : ''}
    </div>
  `;
}

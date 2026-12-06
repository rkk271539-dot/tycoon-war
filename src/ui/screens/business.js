/**
 * Business Screen: Auctions, Operating Businesses (P&L, Managers, Capex, Supply Chain, Share Blocks) (GDD 3.9, 6.1, 6.2).
 */

import { CORE_IDS, AI_CORE_IDS, COLORS } from '../../core/config.js';
import { MANAGERS_POOL } from '../../data/businesses.js';
import { esc, fmt, fmtPct } from '../components/common.js';
import { clamp } from '../../util/math.js';

export function renderBusinessScreen(state, ui) {
  const activeAuction = state.auctions.find((a) => a.id === ui.auctionId) || state.auctions[0];
  const p = state.actors.p;

  return `
    <!-- Raw Material Supply Chain -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Supply Chain · Raw Materials</h3>
        <span class="tag mono">${p.raw} units in stock</span>
      </div>
      <div class="m" style="font-size:12px;margin-bottom:8px;">
        [MFG] businesses consume 1 unit/day from their largest owner with stock for <b>2.15x</b> output (vs 0.5x without).
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm" data-cmd='{"type":"RAW_BUY","units":100}'>+100 Units</button>
        <button class="btn btn-sm" data-cmd='{"type":"RAW_BUY","units":500}'>+500 Units</button>
        <button class="btn btn-sm ${state.autoRaw ? 'active' : 'secondary'}" data-action="toggle-autoraw">
          Auto-Restock: ${state.autoRaw ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>

    <!-- Listed Business Auctions -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Listed Business Auctions (${state.auctions.length})</h3>
        <span class="m" style="font-size:12px;">${state.bizPool.length} unlisted left</span>
      </div>
      ${state.auctions.length ? `
        <div class="pill-bar">
          ${state.auctions.map((a) => `
            <button class="pill ${activeAuction?.id === a.id ? 'active' : ''}" data-ui="auctionId:${a.id}">
              ${esc(a.spec.name)} (${fmt(state, a.spec.reserve)})
            </button>
          `).join('')}
        </div>
      ` : '<div class="m">No auctions open today. New businesses list automatically.</div>'}

      ${activeAuction ? (() => {
        const total = CORE_IDS.reduce((s, k) => s + (activeAuction.bids[k] || 0), 0);
        const pct = clamp((total / activeAuction.spec.reserve) * 100, 0, 100);
        const dd = activeAuction.diligenceBy.p;
        return `
          <div style="background:var(--card-alt);border:1px solid var(--border);border-radius:10px;padding:12px;">
            <div class="card-header">
              <div>
                <b>${esc(activeAuction.spec.name)}</b>
                ${activeAuction.spec.mfg ? '<span class="tag ac">MFG</span>' : ''}
                <span class="tag">${activeAuction.spec.sector}</span>
              </div>
              <span class="m mono" style="font-size:12px;">Round ${activeAuction.round}/3 · Ends D${activeAuction.expDay}</span>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:13px;">
              <span>Pooled Bids: <b class="mono">${fmt(state, total)}</b></span>
              <span>Reserve: <b class="mono">${fmt(state, activeAuction.spec.reserve)}</b></span>
            </div>
            <div class="progress"><i style="width:${pct}%"></i></div>
            <div style="margin:8px 0;">
              ${CORE_IDS.map((k) => `
                <div style="display:flex;justify-content:space-between;font-size:12px;padding:2px 0;">
                  <span class="${COLORS[k]}">${esc(state.actors[k].name)}</span>
                  <span class="mono">${fmt(state, activeAuction.bids[k] || 0)} (${total ? fmtPct((activeAuction.bids[k] || 0) / total) : '0%'})</span>
                </div>
              `).join('')}
            </div>
            <div class="m" style="font-size:12px;margin-bottom:8px;">
              ${dd ? `Due Diligence Quality: <b class="g">${(activeAuction.hiddenQuality * 100).toFixed(0)}/100</b>` : 'Run Due Diligence (₹300K) to inspect true asset quality.'}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm" data-cmd='{"type":"AUCTION_BID","auctionId":${activeAuction.id},"amount":1000000}'>+1M</button>
              <button class="btn btn-sm" data-cmd='{"type":"AUCTION_BID","auctionId":${activeAuction.id},"amount":5000000}'>+5M</button>
              <button class="btn btn-sm" data-cmd='{"type":"AUCTION_BID","auctionId":${activeAuction.id},"amount":10000000}'>+10M</button>
              ${!dd ? `<button class="btn btn-sm secondary" data-cmd='{"type":"AUCTION_DD","auctionId":${activeAuction.id}}'>Due Diligence (300K)</button>` : ''}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
              <button class="btn btn-sm active" data-cmd='{"type":"AUCTION_NEXT_ROUND","auctionId":${activeAuction.id}}' ${activeAuction.round >= 3 ? 'disabled' : ''}>NEXT ROUND (Rival Bids)</button>
              <button class="btn btn-sm danger" data-cmd='{"type":"AUCTION_SETTLE","auctionId":${activeAuction.id}}'>FINISH NOW</button>
            </div>
          </div>
        `;
      })() : ''}
    </div>

    <!-- Operating Private Businesses -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Operating Businesses & Share Market (${state.businesses.length})</h3>
      </div>
      ${state.businesses.length ? state.businesses.map((b) => {
        const myShare = b.sh.p || 0;
        const isController = myShare >= 0.5;
        return `
          <div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px;">
            <div class="card-header">
              <div>
                <b>${esc(b.n)}</b> ${b.mfg ? '<span class="tag ac">MFG</span>' : ''} <span class="tag">${b.sector}</span>
              </div>
              <div class="mono" style="font-size:13px;">Val <b>${fmt(state, b.v)}</b></div>
            </div>
            <div class="grid-4" style="font-size:12px;margin-bottom:8px;">
              <div><span class="m">Daily Profit</span><br><b class="mono ${b.dailyProfit >= 0 ? 'g' : 'd'}">${fmt(state, b.dailyProfit)}/d</b></div>
              <div><span class="m">Utilisation</span><br><b class="mono">${(b.utilisation * 100).toFixed(0)}%</b></div>
              <div><span class="m">Capacity</span><br><b class="mono">${b.capacity}</b></div>
              <div><span class="m">Manager</span><br><b>${b.manager ? esc(b.manager.name) : 'Default'}</b></div>
            </div>

            <div style="font-size:13px;margin-bottom:8px;">
              <span class="g"><b>YOU: ${fmtPct(myShare)}</b></span>
              ${AI_CORE_IDS.map((x) => {
                const s = b.sh[x] || 0;
                if (!s && !myShare) return '';
                return `
                  <div class="row" style="padding:5px 0;">
                    <span class="${COLORS[x]}">${esc(state.actors[x].name)}: <b class="mono">${fmtPct(s)}</b></span>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;">
                      ${s > 0 ? `<button class="btn btn-sm" data-cmd='{"type":"BIZ_BUY_BLOCK","bizId":${b.id},"sellerId":"${x}"}'>Buy 10%</button>` : ''}
                      ${myShare > 0 ? `<button class="btn btn-sm secondary" data-cmd='{"type":"BIZ_SELL_BLOCK","bizId":${b.id},"buyerId":"${x}"}'>Sell 10%</button>` : ''}
                      ${s > 0 ? `<button class="btn btn-sm danger" data-cmd='{"type":"BIZ_FORCE_BUY","bizId":${b.id},"sellerId":"${x}"}'>Force 10% (+20%)</button>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            ${isController ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:8px;border-top:1px dashed var(--border);">
                <button class="btn btn-sm success" data-cmd='{"type":"BIZ_CAPEX","bizId":${b.id}}'>Expand Capex (${fmt(state, b.v * 0.15)})</button>
                <select class="select" style="width:auto;min-height:36px;padding:4px 8px;font-size:12px;" data-hire-mgr="${b.id}">
                  <option value="">Hire Manager...</option>
                  ${MANAGERS_POOL.map((m, idx) => `<option value="${idx}">${esc(m.name)} (${m.specialty}, ${(m.skill * 100).toFixed(0)}%)</option>`).join('')}
                </select>
              </div>
            ` : '<div class="m" style="font-size:11px;">Hold 50%+ to hire managers & expand capacity.</div>'}
          </div>
        `;
      }).join('') : '<div class="m">No private businesses acquired yet. Bid in an auction above!</div>'}
    </div>
  `;
}

/**
 * Markets Screen: Stocks (with Fair Value hints & charts), Mutual Funds, Bonds, Commodities, Real Estate (GDD 3.7, 3.8, 7.4).
 */

import { SECTOR_LIST, SECTORS } from '../../data/sectors.js';
import { REAL_ESTATE_CATALOG } from '../../data/businesses.js';
import { esc, fmt } from '../components/common.js';
import { formatPrice } from '../../util/format.js';
import { getStockPortfolioValue, getFundPortfolioValue, getBondPortfolioValue, getRealEstateValue } from '../../engine/economy/networth.js';

export function renderMarketsScreen(state, ui) {
  const sub = ui.marketTab || 'stocks';
  const secFilter = ui.marketSector || 'ALL';
  const qty = ui.stockQty || 10;
  const p = state.actors.p;

  return `
    <div class="pill-bar">
      <button class="pill ${sub === 'stocks' ? 'active' : ''}" data-ui="marketTab:stocks">Stocks</button>
      <button class="pill ${sub === 'funds' ? 'active' : ''}" data-ui="marketTab:funds">Funds</button>
      <button class="pill ${sub === 'bonds' ? 'active' : ''}" data-ui="marketTab:bonds">Bonds</button>
      <button class="pill ${sub === 'commodities' ? 'active' : ''}" data-ui="marketTab:commodities">Commodities</button>
      <button class="pill ${sub === 'estate' ? 'active' : ''}" data-ui="marketTab:estate">Real Estate</button>
    </div>

    ${sub === 'stocks' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Equities · Portfolio: <span class="mono">${fmt(state, getStockPortfolioValue(state, 'p'))}</span></h3>
          <div style="display:flex;gap:4px;">
            ${[1, 10, 100, 500].map((q) => `<button class="btn btn-sm ${qty === q ? 'active' : 'secondary'}" data-ui="stockQty:${q}">${q}</button>`).join('')}
          </div>
        </div>
        <div class="pill-bar" style="margin-bottom:4px;">
          <button class="pill ${secFilter === 'ALL' ? 'active' : ''}" data-ui="marketSector:ALL">All</button>
          ${SECTOR_LIST.map((s) => `<button class="pill ${secFilter === s ? 'active' : ''}" data-ui="marketSector:${s}">${SECTORS[s].icon} ${s}</button>`).join('')}
        </div>
        <div class="m" style="font-size:12px;margin-bottom:6px;">
          Tap a stock name for its price chart & fair-value breakdown. Prices respond to earnings, interest rates, and order depth.
        </div>
        ${state.companies
          .filter((c) => secFilter === 'ALL' || c.sector === secFilter)
          .map((c) => {
            const held = p.stocks[c.sym] || 0;
            const valGap = ((c.fairValue - c.price) / c.price) * 100;
            const hint = valGap > 10 ? '<span class="tag g">Undervalued</span>' : valGap < -10 ? '<span class="tag d">Rich</span>' : '<span class="tag">Fair</span>';
            return `
              <div class="row">
                <div style="min-width:130px;flex:1;cursor:pointer;" data-open-stock="${c.sym}">
                  <div><b>${c.sym}</b> <span class="m" style="font-size:12px;">${esc(c.name)}</span> ${hint}</div>
                  <div class="m mono" style="font-size:12px;">
                    ${formatPrice(c.price)} · Held: <b>${held}</b> · Fair ~${formatPrice(c.fairValue)}
                  </div>
                </div>
                <canvas class="spark-box" data-spark-sym="${c.sym}" width="84" height="28"></canvas>
                <div class="mono ${c.ch >= 0 ? 'g' : 'd'}" style="min-width:56px;text-align:right;font-size:13px;">
                  ${c.ch >= 0 ? '▲' : '▼'}${Math.abs(c.ch).toFixed(1)}%
                </div>
                <div style="display:flex;gap:4px;">
                  <button class="btn btn-sm success" data-cmd='{"type":"STOCK_BUY","sym":"${c.sym}","qty":${qty}}'>Buy</button>
                  <button class="btn btn-sm danger" data-cmd='{"type":"STOCK_SELL","sym":"${c.sym}","qty":${qty}}' ${held ? '' : 'disabled'}>Sell</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    ` : ''}

    ${sub === 'funds' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Index & Mutual Funds · <span class="mono">${fmt(state, getFundPortfolioValue(state, 'p'))}</span></h3>
        </div>
        ${state.funds.map((f) => {
          const units = p.funds[f.id] || 0;
          return `
            <div class="row">
              <div style="flex:1;">
                <div><b>${esc(f.name)}</b> <span class="tag">${f.id}</span></div>
                <div class="m" style="font-size:12px;">${esc(f.desc)} · NAV <span class="mono">${formatPrice(f.nav)}</span> · Held: <b class="mono">${fmt(state, units * f.nav)}</b></div>
              </div>
              <div class="mono ${f.ch >= 0 ? 'g' : 'd'}">${f.ch >= 0 ? '+' : ''}${f.ch.toFixed(2)}%</div>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-sm" data-cmd='{"type":"FUND_BUY","fundId":"${f.id}","amount":1000000}'>+1M</button>
                <button class="btn btn-sm" data-cmd='{"type":"FUND_BUY","fundId":"${f.id}","amount":5000000}'>+5M</button>
                <button class="btn btn-sm danger" data-cmd='{"type":"FUND_SELL","fundId":"${f.id}","fraction":1}' ${units > 0 ? '' : 'disabled'}>Sell All</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    ${sub === 'bonds' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Government & Corporate Bonds · <span class="mono">${fmt(state, getBondPortfolioValue(state, 'p'))}</span></h3>
        </div>
        <div class="m" style="font-size:12px;margin-bottom:6px;">Coupons pay monthly. Bond prices rise when policy interest rates fall!</div>
        ${state.bonds.map((b) => {
          const h = p.bonds.find((x) => x.bondId === b.id);
          const qtyHeld = h ? h.qty : 0;
          return `
            <div class="row">
              <div style="flex:1;">
                <div><b>${esc(b.name)}</b> <span class="tag">${b.rating}</span></div>
                <div class="m" style="font-size:12px;">Coupon ${(b.couponRate * 100).toFixed(2)}% · Price <span class="mono">${fmt(state, b.price)}</span> · Held: <b>${qtyHeld}</b></div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-sm" data-cmd='{"type":"BOND_BUY","bondId":"${b.id}","qty":10}'>Buy 10 (1M)</button>
                <button class="btn btn-sm danger" data-cmd='{"type":"BOND_SELL","bondId":"${b.id}","qty":10}' ${qtyHeld >= 1 ? '' : 'disabled'}>Sell 10</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    ${sub === 'commodities' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Commodities Spot Market</h3>
        </div>
        ${Object.values(state.macro.commodities).map((c) => {
          const units = p.commodities[c.id] || 0;
          return `
            <div class="row">
              <div style="flex:1;">
                <div><b>${esc(c.name)}</b></div>
                <div class="m mono" style="font-size:12px;">Spot: ${formatPrice(c.price)} · Held: ${fmt(state, units * c.price)}</div>
              </div>
              <div class="mono ${c.ch >= 0 ? 'g' : 'd'}">${(c.ch * 100).toFixed(1)}%</div>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-sm" data-cmd='{"type":"COMMODITY_BUY","commId":"${c.id}","amount":1000000}'>+1M</button>
                <button class="btn btn-sm danger" data-cmd='{"type":"COMMODITY_SELL","commId":"${c.id}","fraction":1}' ${units > 0 ? '' : 'disabled'}>Sell All</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    ${sub === 'estate' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Real Estate & Luxury Assets · Index: <span class="mono">${state.estatePriceIndex.toFixed(2)}x</span></h3>
        </div>
        <div class="m" style="font-size:12px;margin-bottom:6px;">
          Owned value: <b class="mono">${fmt(state, getRealEstateValue(state, 'p'))}</b>. Properties earn rent & qualify for 70% low-rate Mortgages.
        </div>
        ${REAL_ESTATE_CATALOG.map((item) => {
          const price = item.price * (item.type === 'property' ? state.estatePriceIndex : 1);
          return `
            <div class="row">
              <div style="flex:1;">
                <div><b>${esc(item.name)}</b> <span class="tag">${esc(item.zone)}</span></div>
                <div class="m" style="font-size:12px;">
                  Price: <b class="mono">${fmt(state, price)}</b> · Rent: ${(item.rentYieldAnnual * 100).toFixed(1)}%/yr · Growth: ${(item.growthAnnual * 100).toFixed(1)}%/yr
                </div>
              </div>
              <button class="btn btn-sm" data-cmd='{"type":"ASSET_BUY","catalogId":"${item.id}"}'>Buy</button>
            </div>
          `;
        }).join('')}
      </div>

      ${p.assets.length ? `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Your Properties & Vehicles</h3></div>
          ${p.assets.map((a) => `
            <div class="row">
              <div>
                <div><b>${esc(a.name)}</b> ${a.listedForSale ? `<span class="tag ac">Closing D${a.saleDueDay}</span>` : ''}</div>
                <div class="m mono" style="font-size:12px;">Value ${fmt(state, a.value)} · Net ${a.dailyNet >= 0 ? '+' : ''}${fmt(state, a.dailyNet)}/d</div>
              </div>
              <div style="display:flex;gap:4px;">
                ${a.type === 'property' && !a.listedForSale ? `<button class="btn btn-sm secondary" data-cmd='{"type":"ASSET_SELL","assetId":${a.id},"instant":false}'>List Sale (-5%)</button>` : ''}
                <button class="btn btn-sm danger" data-cmd='{"type":"ASSET_SELL","assetId":${a.id},"instant":true}'>Quick Sell ${a.type === 'property' ? '(-12%)' : ''}</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
    ` : ''}
  `;
}

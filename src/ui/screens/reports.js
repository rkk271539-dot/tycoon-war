/**
 * Financial Reports & Net Worth Breakdown Screen (GDD 3.14, 7.4).
 */

import { esc, fmt } from '../components/common.js';
import { getNetWorthBreakdown } from '../../engine/economy/networth.js';

export function renderReportsScreen(state) {
  const bd = getNetWorthBreakdown(state, 'p');
  const p = state.actors.p;
  const items = [
    ['Liquid Cash', bd.cash],
    ...(bd.escrow > 0 ? [['Auction Bids (Escrow)', bd.escrow]] : []),
    ['Fixed Deposits (accrued)', bd.fds],
    ['Listed Stocks', bd.stocks],
    ['Index & Mutual Funds', bd.funds],
    ['Sovereign & Corporate Bonds', bd.bonds],
    ['Commodities', bd.commodities],
    ['Real Estate & Vehicles (after haircut)', bd.realEstate],
    ['Private Businesses (80% valuation)', bd.businesses],
    ['Startups & Ventures (70% valuation)', bd.startups],
    ['Cross-Stakes in People', bd.stakes]
  ];

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Personal Financial Statement · ${esc(p.name)}</h3>
        <b class="mono g">${fmt(state, bd.total)}</b>
      </div>
      ${items.map(([label, val]) => `
        <div class="row">
          <span>${label}</span>
          <b class="mono">${fmt(state, val)}</b>
        </div>
      `).join('')}
      <div class="row">
        <span class="d">Total Liabilities (Debt)</span>
        <b class="mono d">-${fmt(state, bd.debt)}</b>
      </div>
      <div class="row" style="border-top:2px solid var(--border);margin-top:4px;">
        <b>Net Worth (8x Comparison Basis)</b>
        <b class="mono g" style="font-size:16px;">${fmt(state, bd.total)}</b>
      </div>
      <div class="m" style="font-size:12px;margin-top:8px;">
        Cumulative Taxes Paid: <b class="mono">${fmt(state, p.totalTaxPaid || 0)}</b> · Raw Material Inventory: <b class="mono">${p.raw} units</b>
      </div>
    </div>
  `;
}

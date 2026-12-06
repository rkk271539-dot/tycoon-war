/**
 * Bank & Credit Screen (GDD 3.11):
 * Credit Score (300-900), Bank Term Loans, Margin Loans, Mortgages, Working Capital, NBFC, FDs.
 */

import { AI_CORE_IDS, COLORS } from '../../core/config.js';
import { esc, fmt, meterBar } from '../components/common.js';
import {
  getMaxBankLimit,
  getMaxMarginLimit,
  getMaxMortgageLimit,
  getCreditSpread
} from '../../engine/economy/credit.js';
import { getFDValue } from '../../engine/economy/networth.js';

export function renderCreditScreen(state) {
  const p = state.actors.p;
  const bankLimit = getMaxBankLimit(state, 'p');
  const marginLimit = getMaxMarginLimit(state, 'p');
  const mortgageLimit = getMaxMortgageLimit(state, 'p');
  const baseRate = state.macro.rate;
  const bankRate = baseRate + getCreditSpread(p.creditScore);
  const fdRate = Math.max(0.03, baseRate - 0.008);

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Credit Profile & Active Debt</h3>
        <span class="tag mono">Score ${Math.round(p.creditScore)} / 900</span>
      </div>
      ${meterBar('Credit Score (affects Bank Loan spread & limit)', p.creditScore, 900, p.creditScore >= 720 ? 'g' : 'ac')}

      ${p.loans.length ? p.loans.map((l) => `
        <div class="row">
          <div>
            <div><b style="text-transform:uppercase;">${l.type} Loan</b> <span class="tag">${(l.rate * 100).toFixed(1)}% p.a.</span></div>
            <div class="m mono" style="font-size:12px;">Remaining: <b class="d">${fmt(state, l.remaining)}</b> · EMI ${fmt(state, Math.min(l.dailyPayment, l.remaining))}/d · Due D${l.dueDay}</div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="btn btn-sm" data-cmd='{"type":"LOAN_REPAY","loanId":${l.id},"amount":5000000}'>Pay 5M</button>
            <button class="btn btn-sm danger" data-cmd='{"type":"LOAN_REPAY","loanId":${l.id},"amount":0}'>Pay Off</button>
          </div>
        </div>
      `).join('') : '<div class="m" style="font-size:13px;">No active loans. Clean balance sheet!</div>'}
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Borrowing Facilities (Policy Rate: ${(baseRate * 100).toFixed(2)}%)</h3>
      </div>

      <div class="row">
        <div style="flex:1;">
          <div><b>Bank Term Loan</b> <span class="tag">${(bankRate * 100).toFixed(1)}% / 100d</span></div>
          <div class="m" style="font-size:12px;">Limit: <b class="mono">${fmt(state, bankLimit)}</b> · ${state.day < p.loanCooldown ? `Cooldown until D${p.loanCooldown}` : 'Available'}</div>
        </div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${[5e6, 10e6, 20e6, 30e6].map((amt) => `<button class="btn btn-sm ${amt <= bankLimit ? '' : 'secondary'}" data-cmd='{"type":"LOAN_TAKE","loanType":"bank","amount":${amt}}'>${amt / 1e6}M</button>`).join('')}
        </div>
      </div>

      <div class="row">
        <div style="flex:1;">
          <div><b>Margin Loan (Stocks Collateral)</b> <span class="tag">${((baseRate + 0.035) * 100).toFixed(1)}% / 90d</span></div>
          <div class="m" style="font-size:12px;">Max 55% of Stocks: <b class="mono">${fmt(state, marginLimit)}</b> · <span class="d">Margin call if stocks drop &lt; 130% debt</span></div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-sm" data-cmd='{"type":"LOAN_TAKE","loanType":"margin","amount":5000000}'>5M</button>
          <button class="btn btn-sm" data-cmd='{"type":"LOAN_TAKE","loanType":"margin","amount":10000000}'>10M</button>
        </div>
      </div>

      <div class="row">
        <div style="flex:1;">
          <div><b>Property Mortgage</b> <span class="tag">${((baseRate + 0.02) * 100).toFixed(1)}% / 240d</span></div>
          <div class="m" style="font-size:12px;">Max 70% of Real Estate: <b class="mono">${fmt(state, mortgageLimit)}</b></div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-sm" data-cmd='{"type":"LOAN_TAKE","loanType":"mortgage","amount":5000000}'>5M</button>
          <button class="btn btn-sm" data-cmd='{"type":"LOAN_TAKE","loanType":"mortgage","amount":10000000}'>10M</button>
        </div>
      </div>

      <div class="row">
        <div style="flex:1;">
          <div><b>Working Capital Line</b> <span class="tag">${((baseRate + 0.045) * 100).toFixed(1)}% / 90d</span></div>
          <div class="m" style="font-size:12px;">Requires 25%+ stake in an operating business.</div>
        </div>
        <button class="btn btn-sm" data-cmd='{"type":"LOAN_TAKE","loanType":"working","amount":5000000}'>Draw 5M</button>
      </div>

      <div class="row">
        <div style="flex:1;">
          <div><b>NBFC Fast Credit</b> <span class="tag d">${((baseRate + 0.09) * 100).toFixed(1)}% / 60d</span></div>
          <div class="m" style="font-size:12px;">Instant liquidity, expensive spread.</div>
        </div>
        <button class="btn btn-sm secondary" data-cmd='{"type":"LOAN_TAKE","loanType":"nbfc","amount":5000000}'>5M</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Fixed Deposits · Rate ${(fdRate * 100).toFixed(2)}% p.a.</h3>
        <span class="mono g"><b>${fmt(state, getFDValue(state, 'p'))}</b></span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <button class="btn btn-sm" data-cmd='{"type":"FD_OPEN","amount":1000000}'>+1M FD</button>
        <button class="btn btn-sm" data-cmd='{"type":"FD_OPEN","amount":5000000}'>+5M FD</button>
        <button class="btn btn-sm" data-cmd='{"type":"FD_OPEN","amount":10000000}'>+10M FD</button>
        ${p.fds.length ? `<button class="btn btn-sm danger" data-cmd='{"type":"FD_BREAK"}'>Break All (No Interest)</button>` : ''}
      </div>
      ${p.fds.map((f) => `<div class="m mono" style="font-size:12px;">• ${fmt(state, f.amt)} @ ${(f.rate * 100).toFixed(2)}% matures Day ${f.dueDay}</div>`).join('')}
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">Competitor Debt Snapshot</h3></div>
      ${AI_CORE_IDS.map((id) => {
        const a = state.actors[id];
        const debt = a.loans.reduce((s, l) => s + l.remaining, 0);
        return `<div class="row"><span class="${COLORS[id]}">${esc(a.name)}</span><span class="mono">${debt > 0 ? `<span class="d">Owes ${fmt(state, debt)}</span>` : 'Debt-free'}</span></div>`;
      }).join('')}
    </div>
  `;
}

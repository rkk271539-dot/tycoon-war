/**
 * People & Relationships Screen (GDD 4.4, 6.5, 6.7):
 * Relationship Graph, 5-Dimension Meters, Wife Courting Ladder, Joint Partnerships, Cross-Staking, NPC Directory.
 */

import { AI_CORE_IDS, COLORS } from '../../core/config.js';
import { esc, avatarImg, photoUploadControl, meterBar, fmt } from '../components/common.js';
import { getBond, getTrust, getRespect, getFear, getDebtOfHonour } from '../../engine/social/relations.js';
import { COURTING_ACTIONS } from '../../engine/social/courting.js';
import { getActorNetWorth, getStandaloneNetWorth } from '../../engine/economy/networth.js';
import { getAlliance } from '../../engine/social/alliances.js';
import { SECTOR_LIST } from '../../data/sectors.js';

export function renderPeopleScreen(state, ui) {
  const sub = ui.peopleTab || 'core';
  const selId = ui.selectedPerson || 'w';
  const target = state.actors[selId];
  const p = state.actors.p;
  const isWife = selId === 'w' || selId === 'v';

  const bond = getBond(state, 'p', selId);
  const trustInYou = getTrust(state, selId, 'p');
  const respect = getRespect(state, selId, 'p');
  const fear = getFear(state, selId, 'p');
  const debtHonour = getDebtOfHonour(state, selId, 'p');
  const targetAlliance = getAlliance(state, selId);

  const myStake = p.stakes.find((s) => s.to === selId);
  const stakeVal = myStake ? (myStake.amt * getStandaloneNetWorth(state, selId)) / Math.max(1e6, myStake.base) : 0;

  const activeJVs = state.partnerships.filter((jv) => jv.status === 'active' && jv.members.includes('p'));

  return `
    <div class="pill-bar">
      <button class="pill ${sub === 'core' ? 'active' : ''}" data-ui="peopleTab:core">Core Cast & Partnerships</button>
      <button class="pill ${sub === 'npcs' ? 'active' : ''}" data-ui="peopleTab:npcs">City Directory (${state.npcs.length} NPCs)</button>
      <button class="pill ${sub === 'graph' ? 'active' : ''}" data-ui="peopleTab:graph">Relationship Graph</button>
    </div>

    ${sub === 'graph' ? `
      <div class="card">
        <div class="card-header"><h3 class="card-title">Dynasty Social Graph</h3></div>
        <div class="m" style="font-size:12px;margin-bottom:8px;">Numbers show Bond (0-100). Gold lines (★) indicate active Alliances.</div>
        <canvas id="rel-graph" class="chart-box" style="height:220px;"></canvas>
      </div>
    ` : ''}

    ${sub === 'core' ? `
      <div class="pill-bar">
        ${AI_CORE_IDS.map((id) => `
          <button class="pill ${selId === id ? 'active' : ''}" data-ui="selectedPerson:${id}">
            ${esc(state.actors[id].name)}
          </button>
        `).join('')}
      </div>

      <div class="card">
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">
          ${avatarImg(target, 'avatar-lg')}
          <div style="flex:1;min-width:180px;">
            <div class="${COLORS[selId]}" style="font-size:18px;font-weight:800;">${esc(target.name)}</div>
            <div class="m" style="font-size:13px;">${esc(target.firm)}${target.style ? ` · ${target.style}` : ''}${target.archetype ? ` · ${target.archetype.toUpperCase()}` : ''}</div>
            <div class="m" style="font-size:12px;margin-top:4px;">${esc(target.bio)}</div>
            ${photoUploadControl(selId, !!target.photo)}
          </div>
        </div>

        <div class="grid-2" style="margin-top:12px;">
          <div>
            <div class="row" style="padding:4px 0;"><span class="m">Net Worth</span><b class="mono">${fmt(state, getActorNetWorth(state, selId))}</b></div>
            <div class="row" style="padding:4px 0;"><span class="m">Liquid Cash</span><b class="mono">${fmt(state, target.cash)}</b></div>
            <div class="row" style="padding:4px 0;"><span class="m">AP Today</span><b class="mono">${target.ap}/${target.maxAp}</b></div>
            <div class="row" style="padding:4px 0;"><span class="m">Alliance</span><b>${targetAlliance ? esc(targetAlliance.name) : 'None'}</b></div>
          </div>
          <div>
            ${meterBar('Bond (Warmth)', bond, 100, 'g')}
            ${meterBar('Their Trust in You', trustInYou, 100, 'b')}
            ${meterBar('Respect (Competence)', respect, 100, 'ac')}
            ${meterBar('Fear', fear, 100, 'd')}
            <div class="m" style="font-size:12px;">Debt of Honour: <b class="mono">${debtHonour >= 0 ? '+' : ''}${debtHonour.toFixed(1)}</b></div>
          </div>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;">
          <button class="btn btn-sm" data-cmd='{"type":"MEET_PERSON","targetId":"${selId}"}'>Formal Meeting (1 AP)</button>
          <button class="btn btn-sm success" data-cmd='{"type":"ALLY_JOIN","targetId":"${selId}"}'>Invite to Alliance</button>
        </div>
      </div>

      ${isWife ? `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title ${COLORS[selId]}">Build Business Relationship · ${esc(target.name)}</h3>
            <span class="tag">${target.style}</span>
          </div>
          <div class="m" style="font-size:12px;margin-bottom:8px;">
            Professional courtship: results beat flattery. Repeating actions within 30 days has diminishing returns.
          </div>
          <div class="grid-2">
            ${COURTING_ACTIONS.map((a) => `
              <button class="btn btn-sm secondary" style="justify-content:space-between;text-align:left;" data-cmd='{"type":"COURT_ACTION","targetId":"${selId}","actionId":"${a.id}"}'>
                <span><b>${esc(a.name)}</b><br><span class="m" style="font-size:11px;">${esc(a.desc)}</span></span>
                <span class="mono" style="white-space:nowrap;">${a.ap ? `${a.ap} AP` : ''}${a.cash ? ` · ${fmt(state, a.cash)}` : ''}</span>
              </button>
            `).join('')}
          </div>

          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);">
            <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Propose Joint Business Partnership (Requires Bond 52+ & Trust 50+, 2 AP, ₹3M each)</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <select id="jv-sector" class="select" style="width:auto;min-height:36px;">
                ${SECTOR_LIST.map((s) => `<option value="${s}">${s}</option>`).join('')}
              </select>
              <button class="btn btn-sm" data-propose-jv="${selId}">Propose Joint Venture (₹6M JV)</button>
            </div>
          </div>
        </div>
      ` : ''}

      ${activeJVs.length ? `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Active Joint Ventures (${activeJVs.length})</h3></div>
          ${activeJVs.map((jv) => `
            <div class="row">
              <div>
                <div><b>${esc(jv.name)}</b> <span class="tag">${jv.sector}</span></div>
                <div class="m mono" style="font-size:12px;">Val ${fmt(state, jv.valuation)} · Total Profit ${fmt(state, jv.totalProfit)}</div>
              </div>
              <button class="btn btn-sm secondary" data-cmd='{"type":"PARTNERSHIP_BUYOUT","partnershipId":${jv.id}}'>Buyout Partner (${fmt(state, jv.valuation * 0.52)})</button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Staking & Asset Trades with ${esc(target.name)}</h3>
        </div>
        <div class="row">
          <div>
            <div><b>Your Equity Stake in ${esc(target.name)}</b></div>
            <div class="m mono" style="font-size:12px;">Current Value: <b>${fmt(state, stakeVal)}</b></div>
          </div>
          <div style="display:flex;gap:4px;">
            <button class="btn btn-sm" data-cmd='{"type":"STAKE_IN","targetId":"${selId}","amount":1000000}'>+1M</button>
            <button class="btn btn-sm" data-cmd='{"type":"STAKE_IN","targetId":"${selId}","amount":5000000}'>+5M</button>
            <button class="btn btn-sm danger" data-cmd='{"type":"STAKE_OUT","targetId":"${selId}","fraction":1}' ${stakeVal > 0 ? '' : 'disabled'}>Withdraw</button>
          </div>
        </div>
        ${target.assets.length ? `
          <div style="margin-top:8px;">
            <b style="font-size:13px;">Buy Their Properties (+5% premium, needs Bond 35+)</b>
            ${target.assets.map((a) => `
              <div class="row">
                <span>${esc(a.name)} <span class="m mono">(${fmt(state, a.value * 1.05)})</span></span>
                <button class="btn btn-sm" data-cmd='{"type":"PERSON_ASSET_BUY","targetId":"${selId}","assetId":${a.id}}'>Buy</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${p.assets.length ? `
          <div style="margin-top:8px;">
            <b style="font-size:13px;">Sell Yours to Them (-3%, needs Trust 35+)</b>
            ${p.assets.map((a) => `
              <div class="row">
                <span>${esc(a.name)} <span class="m mono">(${fmt(state, a.value * 0.97)})</span></span>
                <button class="btn btn-sm secondary" data-cmd='{"type":"PERSON_ASSET_SELL","targetId":"${selId}","assetId":${a.id}}'>Sell</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : ''}

    ${sub === 'npcs' ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">City NPC Directory</h3>
          <select class="select" style="width:auto;min-height:36px;" data-ui-select="npcTierFilter">
            <option value="ALL" ${(ui.npcTierFilter || 'ALL') === 'ALL' ? 'selected' : ''}>All Tiers (${state.npcs.length})</option>
            <option value="A" ${ui.npcTierFilter === 'A' ? 'selected' : ''}>Tier A: Key Players</option>
            <option value="B" ${ui.npcTierFilter === 'B' ? 'selected' : ''}>Tier B: Market Players</option>
            <option value="C" ${ui.npcTierFilter === 'C' ? 'selected' : ''}>Tier C: Background</option>
          </select>
        </div>
        <div class="m" style="font-size:12px;margin-bottom:8px;">
          Interacting with Tier B/C NPCs promotes them to active key players. Brokers & Journalists sell private valuation tips!
        </div>
        ${state.npcs
          .filter((n) => !ui.npcTierFilter || ui.npcTierFilter === 'ALL' || n.tier === ui.npcTierFilter)
          .slice(0, 35)
          .map((n) => `
            <div class="row">
              <div style="flex:1;">
                <div><b>${esc(n.name)}</b> <span class="tag">${n.role}</span> <span class="tag">Tier ${n.tier}</span></div>
                <div class="m" style="font-size:12px;">District: ${n.currentDistrict} · Rel: <b>${n.relationToPlayer}</b>/100 · Reliability ${(n.reliability * 100).toFixed(0)}%</div>
              </div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button class="btn btn-sm secondary" data-cmd='{"type":"NPC_INTERACT","npcId":"${n.id}","action":"meet"}'>Meet (1 AP)</button>
                ${['Broker', 'Journalist', 'Regulator'].includes(n.role) ? `<button class="btn btn-sm" data-cmd='{"type":"NPC_INTERACT","npcId":"${n.id}","action":"tip"}'>Private Tip (1 AP, 300K)</button>` : ''}
                ${n.role === 'Moneylender' ? `<button class="btn btn-sm danger" data-cmd='{"type":"NPC_INTERACT","npcId":"${n.id}","action":"loan"}'>Borrow 5M (1 AP)</button>` : ''}
              </div>
            </div>
          `)
          .join('')}
      </div>
    ` : ''}
  `;
}

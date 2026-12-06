/**
 * Main UI Shell, Router, Bottom Sheets, Modals, Auto-Run & Event Delegation.
 */

import { CORE_IDS, COLORS } from '../core/config.js';
import { createRng } from '../core/rng.js';
import { createEventBus } from '../core/events.js';
import { saveToStorage, loadFromStorage, serializeSave, parseSave } from '../core/save.js';
import { createNewWorld } from '../engine/world.js';
import { buildGameCommands } from '../engine/commandsInit.js';
import { stepDay } from '../engine/tick.js';
import { getActorNetWorth } from '../engine/economy/networth.js';
import { PITCH_STYLES, playMeetingRound, autoSettleMeeting } from '../engine/social/meetings.js';
import { processUploadedPhoto } from '../util/avatar.js';
import { formatPrice } from '../util/format.js';
import { esc, fmt, fmtPct, logItemsHtml } from './components/common.js';
import { drawNetWorthChart, drawPriceChart, drawSparkline, drawRelationshipGraph } from './components/charts.js';
import { createDefaultSetup, renderSetupScreen } from './screens/setup.js';
import { renderHomeScreen } from './screens/home.js';
import { renderMarketsScreen } from './screens/markets.js';
import { renderBusinessScreen } from './screens/business.js';
import { renderStartupsScreen } from './screens/startups.js';
import { renderCreditScreen } from './screens/credit.js';
import { renderPeopleScreen } from './screens/people.js';
import { renderMapScreen } from './screens/map.js';
import { renderIntelScreen } from './screens/intel.js';
import { renderRivalsScreen } from './screens/rivals.js';
import { renderAlliancesScreen } from './screens/alliances.js';
import { renderCalendarScreen } from './screens/calendar.js';
import { renderReportsScreen } from './screens/reports.js';
import { renderSettingsScreen } from './screens/settings.js';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: '🏠' },
  { id: 'markets', label: 'Markets', icon: '📈' },
  { id: 'business', label: 'Business', icon: '🏭' },
  { id: 'startups', label: 'Startups', icon: '🚀' },
  { id: 'credit', label: 'Bank & Credit', icon: '🏦' },
  { id: 'people', label: 'People', icon: '🤝' },
  { id: 'map', label: 'City Map', icon: '🗺️' },
  { id: 'intel', label: 'Intel & News', icon: '🕵️' },
  { id: 'rivals', label: 'Rivals', icon: '⚔️' },
  { id: 'alliances', label: 'Alliances', icon: '🛡️' },
  { id: 'calendar', label: 'Calendar', icon: '📅' },
  { id: 'reports', label: 'Reports', icon: '📊' },
  { id: 'settings', label: 'Settings & Saves', icon: '⚙️' }
];

export function mountApp(rootEl) {
  const commands = buildGameCommands();
  const events = createEventBus();
  const setup = createDefaultSetup();

  let state = null;
  let autoTimer = null;
  let autoSpeed = 1; // 1 | 2 | 4
  let toastTimer = null;
  let toastMsg = '';

  const ui = {
    tab: 'home',
    marketTab: 'stocks',
    marketSector: 'ALL',
    stockQty: 10,
    peopleTab: 'core',
    selectedPerson: 'w',
    npcTierFilter: 'ALL',
    auctionId: 0,
    stockModalSym: null,
    moreSheetOpen: false,
    showInspector: false
  };

  function applyTheme() {
    const theme = state ? state.config.theme : setup.theme;
    const retro = state ? state.config.retroSkin : setup.retroSkin;
    document.documentElement.setAttribute('data-theme', theme || 'dark');
    document.documentElement.setAttribute('data-skin', retro ? 'retro' : 'modern');
  }

  function showToast(msg) {
    toastMsg = msg;
    clearTimeout(toastTimer);
    let el = document.getElementById('toast-el');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast-el';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    toastTimer = setTimeout(() => {
      if (el) el.style.display = 'none';
    }, 2800);
  }

  function stopAuto(reason = '') {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    }
    if (reason) showToast(reason);
  }

  events.on('news', (item) => {
    if (!state || !autoTimer) return;
    const mode = state.config.alertsMode || 'critical';
    if (item.priority === 'critical' && mode !== 'off') {
      stopAuto(`AUTO PAUSED: ${item.msg}`);
    } else if (item.priority === 'important' && mode === 'all') {
      stopAuto(`ALERT: ${item.msg}`);
    }
  });

  function advanceOneDay(doRender = true) {
    if (!state || state.over || state.meeting) {
      stopAuto();
      if (doRender) render();
      return;
    }
    stepDay(state, commands, events);
    saveToStorage(state, 'auto');
    if (state.over || state.meeting) stopAuto();
    if (doRender) render();
  }

  function startAuto(speed) {
    if (autoTimer && autoSpeed === speed) {
      stopAuto();
      render();
      return;
    }
    stopAuto();
    autoSpeed = speed;
    autoTimer = setInterval(() => {
      for (let i = 0; i < autoSpeed && autoTimer && !state.over && !state.meeting; i++) {
        advanceOneDay(false);
      }
      render();
    }, 650);
    render();
  }

  function dispatchPlayerCommand(cmdObj) {
    if (!state) return;
    const res = commands.dispatch(state, { ...cmdObj, actor: 'p' }, { events });
    if (res.ok) {
      saveToStorage(state, 'auto');
      if (res.msg) showToast(res.msg);
      else if (cmdObj.type === 'STOCK_BUY') showToast(`Bought ${cmdObj.qty} ${cmdObj.sym}`);
      else if (cmdObj.type === 'STOCK_SELL') showToast(`Sold ${cmdObj.qty} ${cmdObj.sym}`);
      else if (cmdObj.type === 'AUCTION_BID') showToast(`Bid added: ${fmt(state, cmdObj.amount)}`);
      else showToast('Action completed');
    } else if (res.error) {
      showToast(res.error);
    }
    render();
  }

  function renderMeetingModal() {
    const M = state.meeting;
    if (!M) return '';
    return `
      <div class="sheet-backdrop">
        <div class="sheet">
          <div class="card-header">
            <h2 class="card-title ac" style="font-size:18px;">🎤 50-Day Business Meeting (Day ${M.day})</h2>
          </div>
          <div class="m" style="font-size:13px;margin-bottom:10px;">
            You and ${esc(state.actors.r.name)} pitch for capital. ${esc(state.actors.w.name)} & ${esc(state.actors.v.name)} allocate up to 10-15% of their net worth based on numbers, track record, relationship & charm.
          </div>
          <div class="grid-2" style="margin-bottom:10px;">
            <div class="tag">Your Charm: <b>${Math.round(state.actors.p.charm)}</b></div>
            <div class="tag">Rival Charm: <b>${Math.round(state.actors.r.charm)}</b></div>
          </div>
          ${M.lines.map((l) => `<div style="font-size:13px;padding:4px 0;border-bottom:1px dashed var(--border);">${esc(l)}</div>`).join('')}

          ${M.settled ? `
            <div style="margin-top:12px;">
              <div class="row"><span class="g"><b>YOU</b></span><b class="mono">${M.finalP.toFixed(0)} / 100</b></div>
              <div class="row"><span class="d"><b>${esc(state.actors.r.name)}</b></span><b class="mono">${M.finalR.toFixed(0)} / 100</b></div>
              ${M.allocations.map((a) => `
                <div class="m" style="font-size:12px;margin:4px 0;">
                  <b>${esc(a.wifeName)}</b> leaned YOU ${(a.shareP * 100).toFixed(0)}% / Rival ${((1 - a.shareP) * 100).toFixed(0)}%
                  (You ${a.delta.p >= 0 ? '+' : ''}${fmt(state, a.delta.p)} · Rival ${a.delta.r >= 0 ? '+' : ''}${fmt(state, a.delta.r)})
                </div>
              `).join('')}
              <button class="btn" style="width:100%;margin-top:12px;" data-action="close-meeting">Return to Dynasty</button>
            </div>
          ` : `
            <div style="margin-top:12px;">
              <b style="font-size:14px;">Round ${M.round + 1} / 3 — Choose Pitch Style:</b>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
                ${PITCH_STYLES.map((s) => `
                  <button class="btn secondary" style="justify-content:space-between;text-align:left;" data-meeting-round="${s.id}">
                    <span><b>${esc(s.name)}</b><br><span class="m" style="font-size:11px;">${esc(s.desc)}</span></span>
                    <span>▶</span>
                  </button>
                `).join('')}
                <button class="btn" data-action="auto-meeting">Auto-Pitch Remaining Rounds</button>
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderStockModal() {
    if (!ui.stockModalSym) return '';
    const c = state.companyMap[ui.stockModalSym];
    if (!c) return '';
    const held = state.actors.p.stocks[c.sym] || 0;
    const gap = ((c.fairValue - c.price) / c.price) * 100;

    return `
      <div class="sheet-backdrop" data-close-backdrop="stock">
        <div class="sheet">
          <div class="card-header">
            <div>
              <h3 class="card-title">${c.sym} · ${esc(c.name)}</h3>
              <span class="tag">${c.sector}</span>
            </div>
            <button class="btn btn-sm secondary" data-action="close-stock-modal">✕</button>
          </div>
          <div class="grid-4" style="font-size:12px;margin-bottom:10px;">
            <div><span class="m">Price</span><br><b class="mono">${formatPrice(c.price)}</b></div>
            <div><span class="m">Fair Value</span><br><b class="mono ac">${formatPrice(c.fairValue)}</b></div>
            <div><span class="m">Gap</span><br><b class="mono ${gap >= 0 ? 'g' : 'd'}">${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%</b></div>
            <div><span class="m">Held</span><br><b class="mono">${held}</b></div>
          </div>
          <canvas id="stock-detail-chart" class="chart-box" style="height:150px;"></canvas>
          <div class="m" style="font-size:11px;margin:4px 0 10px;">Dashed amber line = fundamental fair value.</div>
          <div class="grid-4" style="font-size:12px;margin-bottom:12px;">
            <div><span class="m">Revenue</span><br><b class="mono">${fmt(state, c.rev)}</b></div>
            <div><span class="m">Margin</span><br><b class="mono">${(c.margin * 100).toFixed(0)}%</b></div>
            <div><span class="m">Debt</span><br><b class="mono">${fmt(state, c.debt)}</b></div>
            <div><span class="m">Growth</span><br><b class="mono">${(c.growth * 100).toFixed(0)}%</b></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn success" data-cmd='{"type":"STOCK_BUY","sym":"${c.sym}","qty":10}'>Buy 10</button>
            <button class="btn success" data-cmd='{"type":"STOCK_BUY","sym":"${c.sym}","qty":100}'>Buy 100</button>
            <button class="btn success" data-cmd='{"type":"STOCK_BUY","sym":"${c.sym}","qty":500}'>Buy 500</button>
            <button class="btn danger" data-cmd='{"type":"STOCK_SELL","sym":"${c.sym}","qty":${Math.max(10, held)}}' ${held ? '' : 'disabled'}>Sell All</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderMoreSheet() {
    if (!ui.moreSheetOpen) return '';
    const extra = NAV_ITEMS.slice(4);
    return `
      <div class="sheet-backdrop" data-close-backdrop="more">
        <div class="sheet">
          <div class="card-header">
            <h3 class="card-title">All Modules</h3>
            <button class="btn btn-sm secondary" data-action="close-more">✕</button>
          </div>
          <div class="grid-2">
            ${extra.map((item) => `
              <button class="btn ${ui.tab === item.id ? 'active' : 'secondary'}" style="justify-content:flex-start;" data-nav="${item.id}">
                <span>${item.icon}</span>
                <span>${item.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderScreenBody() {
    switch (ui.tab) {
      case 'home': return renderHomeScreen(state);
      case 'markets': return renderMarketsScreen(state, ui);
      case 'business': return renderBusinessScreen(state, ui);
      case 'startups': return renderStartupsScreen(state);
      case 'credit': return renderCreditScreen(state);
      case 'people': return renderPeopleScreen(state, ui);
      case 'map': return renderMapScreen(state);
      case 'intel': return renderIntelScreen(state, ui);
      case 'rivals': return renderRivalsScreen(state);
      case 'alliances': return renderAlliancesScreen(state);
      case 'calendar': return renderCalendarScreen(state);
      case 'reports': return renderReportsScreen(state);
      case 'settings': return renderSettingsScreen(state);
      default: return renderHomeScreen(state);
    }
  }

  function render() {
    applyTheme();
    const scrollY = window.scrollY;

    if (!state) {
      rootEl.innerHTML = renderSetupScreen(setup);
      return;
    }

    const p = state.actors.p;
    const offerBadge = state.offers.length + (state.wifePitch ? 1 : 0);
    const aucBadge = state.auctions.length;

    rootEl.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div class="topbar-inner">
            <div class="day-pill">
              <span class="pixel-brand">DYNASTY</span>
              <span class="mono">DAY ${state.day}</span>
              <span class="ap-badge">⚡ ${p.ap}/${p.maxAp} AP</span>
            </div>
            <div class="controls-row">
              <button class="btn btn-sm" data-action="next-day">NEXT DAY</button>
              <button class="btn btn-sm ${autoTimer && autoSpeed === 1 ? 'active' : 'secondary'}" data-auto="1">${autoTimer && autoSpeed === 1 ? 'PAUSE' : 'AUTO'}</button>
              <button class="btn btn-sm ${autoTimer && autoSpeed === 2 ? 'active' : 'secondary'}" data-auto="2">2x</button>
              <button class="btn btn-sm ${autoTimer && autoSpeed === 4 ? 'active' : 'secondary'}" data-auto="4">4x</button>
              <button class="btn btn-sm secondary" data-action="skip-10">+10d</button>
            </div>
          </div>
          <div class="net-strip">
            ${CORE_IDS.map((id) => `
              <div class="net-chip">
                <span class="${COLORS[id]}" style="font-weight:700;">${esc(state.actors[id].name.split(' ')[0])}</span>
                <b class="mono">${fmt(state, getActorNetWorth(state, id))}</b>
              </div>
            `).join('')}
          </div>
          ${p.cash < 0 ? `<div class="alert-banner" style="max-width:1400px;margin:6px auto 0;">⚠️ OVERDRAWN (${fmt(state, p.cash)}): Sell assets or borrow to restore positive cash before buying/bidding.</div>` : ''}
        </header>

        ${state.over ? `
          <div style="max-width:1400px;width:100%;margin:12px auto 0;padding:0 12px;">
            <div class="card" style="border-color:var(--accent);text-align:center;">
              <h2 class="ac" style="margin:0 0 8px;">${esc(state.over.title)}</h2>
              <div class="m" style="margin-bottom:12px;">Finished on Day ${state.day} · Final Ratio: ${state.over.ratio.toFixed(2)}x</div>
              <button class="btn" data-action="new-game">PLAY AGAIN</button>
            </div>
          </div>
        ` : ''}

        <div class="workspace">
          <aside class="sidebar-nav">
            ${NAV_ITEMS.map((item) => {
              const b = item.id === 'home' ? offerBadge : item.id === 'business' ? aucBadge : 0;
              return `
                <button class="nav-item ${ui.tab === item.id ? 'active' : ''}" data-nav="${item.id}">
                  <span>${item.icon} ${item.label}</span>
                  ${b ? `<span class="badge">${b}</span>` : ''}
                </button>
              `;
            }).join('')}
          </aside>

          <main class="main-col">
            ${renderScreenBody()}
          </main>

          <aside class="right-rail">
            <div class="card">
              <div class="card-header"><h3 class="card-title">Macro & Mood</h3><span class="tag">${state.macro.regime}</span></div>
              <div class="row" style="padding:4px 0;"><span class="m">Policy Rate</span><b class="mono">${(state.macro.rate * 100).toFixed(2)}%</b></div>
              <div class="row" style="padding:4px 0;"><span class="m">Inflation</span><b class="mono">${(state.macro.inflation * 100).toFixed(1)}%</b></div>
              <div class="row" style="padding:4px 0;"><span class="m">Credit Liquidity</span><b class="mono">${Math.round(state.macro.liquidity)}/100</b></div>
            </div>
            <div class="card">
              <div class="card-header"><h3 class="card-title">Live Wire</h3></div>
              ${logItemsHtml(state.log, null, 14)}
            </div>
          </aside>
        </div>

        <nav class="bottom-nav">
          <button class="bottom-tab ${ui.tab === 'home' ? 'active' : ''}" data-nav="home">
            <span class="tab-icon">🏠</span><span>Home${offerBadge ? ` (${offerBadge})` : ''}</span>
          </button>
          <button class="bottom-tab ${ui.tab === 'markets' ? 'active' : ''}" data-nav="markets">
            <span class="tab-icon">📈</span><span>Markets</span>
          </button>
          <button class="bottom-tab ${ui.tab === 'business' ? 'active' : ''}" data-nav="business">
            <span class="tab-icon">🏭</span><span>Biz${aucBadge ? ` (${aucBadge})` : ''}</span>
          </button>
          <button class="bottom-tab ${ui.tab === 'people' ? 'active' : ''}" data-nav="people">
            <span class="tab-icon">🤝</span><span>People</span>
          </button>
          <button class="bottom-tab ${!['home', 'markets', 'business', 'people'].includes(ui.tab) ? 'active' : ''}" data-action="open-more">
            <span class="tab-icon">☰</span><span>More</span>
          </button>
        </nav>

        ${renderMeetingModal()}
        ${renderStockModal()}
        ${renderMoreSheet()}
      </div>
    `;

    // Post-render Canvas drawing
    if (ui.tab === 'home') {
      drawNetWorthChart(document.getElementById('nw-chart'), state);
    }
    if (ui.tab === 'markets' && (ui.marketTab || 'stocks') === 'stocks') {
      document.querySelectorAll('canvas[data-spark-sym]').forEach((cv) => {
        const comp = state.companyMap[cv.getAttribute('data-spark-sym')];
        if (comp) drawSparkline(cv, comp.history);
      });
    }
    if (ui.tab === 'people' && ui.peopleTab === 'graph') {
      drawRelationshipGraph(document.getElementById('rel-graph'), state);
    }
    if (ui.stockModalSym) {
      const comp = state.companyMap[ui.stockModalSym];
      if (comp) drawPriceChart(document.getElementById('stock-detail-chart'), comp.history, comp.fairValue);
    }

    if (scrollY > 0) window.scrollTo(0, scrollY);
  }

  // Event delegation: silent input updates for smooth typing
  rootEl.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.setup) {
      setup[t.dataset.setup] = t.value;
    } else if (t.dataset.renameActor && state) {
      state.actors[t.dataset.renameActor].name = t.value;
    }
  });

  rootEl.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.uploadPhoto) {
      const key = t.dataset.uploadPhoto;
      const file = t.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await processUploadedPhoto(file, 180);
        if (state && state.actors[key]) {
          state.actors[key].photo = dataUrl;
          saveToStorage(state, 'auto');
        } else {
          setup[`${key}Photo`] = dataUrl;
        }
        showToast('Profile photo updated!');
        render();
      } catch (err) {
        showToast(err.message || 'Could not process image');
      }
      t.value = '';
      return;
    }

    if (t.id === 'import-save-input') {
      const file = t.files?.[0];
      if (!file) return;
      try {
        const txt = await file.text();
        const loaded = parseSave(txt);
        if (loaded) {
          state = loaded;
          saveToStorage(state, 'auto');
          showToast(`Loaded Day ${state.day}`);
          render();
        } else {
          showToast('Invalid save file');
        }
      } catch {
        showToast('Failed to read save JSON');
      }
      return;
    }

    if (t.dataset.setup) {
      setup[t.dataset.setup] = t.value;
      render();
    } else if (t.dataset.setupCheck) {
      setup[t.dataset.setupCheck] = t.checked;
      render();
    } else if (t.dataset.uiSelect) {
      ui[t.dataset.uiSelect] = t.value;
      render();
    } else if (t.dataset.setting && state) {
      state.config[t.dataset.setting] = t.value;
      saveToStorage(state, 'auto');
      render();
    } else if (t.dataset.hireMgr && state) {
      const idx = Number(t.value);
      if (t.value !== '' && Number.isFinite(idx)) {
        dispatchPlayerCommand({ type: 'BIZ_HIRE_MGR', bizId: Number(t.dataset.hireMgr), managerIdx: idx });
      }
    }
  });

  rootEl.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action],[data-nav],[data-cmd],[data-ui],[data-auto],[data-clear-photo],[data-open-stock],[data-launch-startup],[data-propose-jv],[data-meeting-round],[data-save-slot],[data-load-slot],[data-close-backdrop]');
    if (!el) return;

    if (el.dataset.closeBackdrop && e.target === el) {
      if (el.dataset.closeBackdrop === 'stock') ui.stockModalSym = null;
      if (el.dataset.closeBackdrop === 'more') ui.moreSheetOpen = false;
      render();
      return;
    }

    if (el.dataset.clearPhoto) {
      const k = el.dataset.clearPhoto;
      if (state && state.actors[k]) state.actors[k].photo = '';
      else setup[`${k}Photo`] = '';
      render();
      return;
    }

    if (el.dataset.nav) {
      ui.tab = el.dataset.nav;
      ui.moreSheetOpen = false;
      window.scrollTo(0, 0);
      render();
      return;
    }

    if (el.dataset.ui) {
      const [k, rawVal] = el.dataset.ui.split(':');
      ui[k] = rawVal === 'true' ? true : rawVal === 'false' ? false : (/^\d+$/.test(rawVal) ? Number(rawVal) : rawVal);
      render();
      return;
    }

    if (el.dataset.cmd) {
      dispatchPlayerCommand(JSON.parse(el.dataset.cmd));
      return;
    }

    if (el.dataset.auto) {
      startAuto(Number(el.dataset.auto));
      return;
    }

    if (el.dataset.openStock) {
      ui.stockModalSym = el.dataset.openStock;
      render();
      return;
    }

    if (el.dataset.launchStartup) {
      const sec = document.getElementById('startup-sector-sel')?.value || 'Tech';
      dispatchPlayerCommand({ type: 'STARTUP_LAUNCH', seedAmount: Number(el.dataset.launchStartup), sector: sec });
      return;
    }

    if (el.dataset.proposeJv) {
      const sec = document.getElementById('jv-sector')?.value || 'Tech';
      dispatchPlayerCommand({ type: 'PARTNERSHIP_PROPOSE', partnerId: el.dataset.proposeJv, sector: sec, capital: 6e6 });
      return;
    }

    if (el.dataset.meetingRound !== undefined && state?.meeting) {
      playMeetingRound(state, Number(el.dataset.meetingRound), createRng(state));
      saveToStorage(state, 'auto');
      render();
      return;
    }

    if (el.dataset.saveSlot && state) {
      saveToStorage(state, Number(el.dataset.saveSlot));
      showToast(`Saved to Slot ${el.dataset.saveSlot}`);
      render();
      return;
    }

    if (el.dataset.loadSlot) {
      const loaded = loadFromStorage(Number(el.dataset.loadSlot));
      if (loaded) {
        stopAuto();
        state = loaded;
        showToast(`Loaded Slot ${el.dataset.loadSlot} (Day ${state.day})`);
        render();
      }
      return;
    }

    switch (el.dataset.action) {
      case 'toggle-setup-theme':
        setup.theme = setup.theme === 'dark' ? 'light' : 'dark';
        render();
        break;
      case 'random-seed':
        setup.seed = String(Math.floor(100000 + Math.random() * 899999));
        render();
        break;
      case 'continue-auto': {
        const loaded = loadFromStorage('auto');
        if (loaded) {
          state = loaded;
          ui.tab = 'home';
          render();
        }
        break;
      }
      case 'start-game':
        state = createNewWorld(setup);
        saveToStorage(state, 'auto');
        ui.tab = 'home';
        render();
        break;
      case 'new-game':
        stopAuto();
        state = null;
        render();
        break;
      case 'next-day':
        stopAuto();
        advanceOneDay(true);
        break;
      case 'skip-10':
        stopAuto();
        for (let i = 0; i < 10 && !state.over && !state.meeting; i++) {
          advanceOneDay(false);
        }
        render();
        break;
      case 'open-more':
        ui.moreSheetOpen = true;
        render();
        break;
      case 'close-more':
        ui.moreSheetOpen = false;
        render();
        break;
      case 'close-stock-modal':
        ui.stockModalSym = null;
        render();
        break;
      case 'toggle-autoraw':
        state.autoRaw = !state.autoRaw;
        saveToStorage(state, 'auto');
        render();
        break;
      case 'toggle-retro':
        state.config.retroSkin = !state.config.retroSkin;
        saveToStorage(state, 'auto');
        render();
        break;
      case 'auto-meeting':
        if (state?.meeting) {
          autoSettleMeeting(state, createRng(state));
          saveToStorage(state, 'auto');
          render();
        }
        break;
      case 'close-meeting':
        state.meeting = null;
        saveToStorage(state, 'auto');
        render();
        break;
      case 'export-save': {
        const blob = new Blob([serializeSave(state)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pixel-tycoon-dynasty-d${state.day}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Save file exported');
        break;
      }
    }
  });

  // Desktop keyboard shortcut: Space or N for Next Day
  window.addEventListener('keydown', (e) => {
    if (!state || state.over || state.meeting) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'n' || e.key === 'N') {
      stopAuto();
      advanceOneDay(true);
    }
  });

  render();
}

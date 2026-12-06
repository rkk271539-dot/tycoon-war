/**
 * Settings, Saves (3 Manual Slots + Autosave + JSON Export/Import) & Profile Editor (GDD 7.4, 8.5).
 */

import { esc, photoUploadControl, avatarImg } from '../components/common.js';
import { getSlotMeta } from '../../core/save.js';
import { DIFFICULTY_SETTINGS } from '../../ai/difficulty.js';

export function renderSettingsScreen(state) {
  const p = state.actors.p;
  const w = state.actors.w;

  return `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Edit Your & Your Wife's Profile</h3></div>
      <div class="grid-2">
        ${[p, w].map((actor) => `
          <div style="border:1px solid var(--border);border-radius:10px;padding:10px;">
            <div style="display:flex;gap:10px;align-items:center;">
              ${avatarImg(actor)}
              <div style="flex:1;">
                <input class="input" data-rename-actor="${actor.id}" value="${esc(actor.name)}">
                ${photoUploadControl(actor.id, !!actor.photo)}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">Display & Simulation Preferences</h3></div>
      <div class="grid-2">
        <div>
          <label class="field-label">Theme</label>
          <select class="select" data-setting="theme">
            <option value="dark" ${state.config.theme === 'dark' ? 'selected' : ''}>Dark Mode</option>
            <option value="light" ${state.config.theme === 'light' ? 'selected' : ''}>Light Mode</option>
          </select>
        </div>
        <div>
          <label class="field-label">Currency Format</label>
          <select class="select" data-setting="numberFormat">
            <option value="MK" ${state.config.numberFormat === 'MK' ? 'selected' : ''}>₹ Million / K</option>
            <option value="LC" ${state.config.numberFormat === 'LC' ? 'selected' : ''}>₹ Crore / Lakh</option>
          </select>
        </div>
        <div>
          <label class="field-label">Auto-Run Alert Rules</label>
          <select class="select" data-setting="alertsMode">
            <option value="critical" ${state.config.alertsMode === 'critical' ? 'selected' : ''}>Stop Only on Critical (Meeting, Margin Call)</option>
            <option value="all" ${state.config.alertsMode === 'all' ? 'selected' : ''}>Stop on Important (Auctions, Pitches)</option>
            <option value="off" ${state.config.alertsMode === 'off' ? 'selected' : ''}>Alerts Off (Auto-Settle Meetings)</option>
          </select>
        </div>
        <div>
          <label class="field-label">AI Difficulty</label>
          <select class="select" data-setting="difficulty">
            ${Object.values(DIFFICULTY_SETTINGS).map((d) => `<option value="${d.id}" ${state.config.difficulty === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="margin-top:12px;">
        <button class="btn btn-sm secondary" data-action="toggle-retro">
          Retro Pixel Border Skin: ${state.config.retroSkin ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">Save Slots & Backup</h3></div>
      <div class="m" style="font-size:12px;margin-bottom:8px;">World Seed: <span class="mono">${esc(state.seed)}</span> · Autosaves daily.</div>
      ${[1, 2, 3].map((slot) => {
        const meta = getSlotMeta(slot);
        return `
          <div class="row">
            <div>
              <b>Slot ${slot}</b>
              <div class="m" style="font-size:12px;">${meta ? `${esc(meta.playerName)} · Day ${meta.day}` : 'Empty slot'}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm" data-save-slot="${slot}">Save</button>
              ${meta ? `<button class="btn btn-sm secondary" data-load-slot="${slot}">Load</button>` : ''}
            </div>
          </div>
        `;
      }).join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
        <button class="btn btn-sm secondary" data-action="export-save">⬇️ Export Save JSON</button>
        <label class="btn btn-sm secondary" style="cursor:pointer;">
          ⬆️ Import Save JSON
          <input type="file" accept="application/json" id="import-save-input" style="display:none">
        </label>
        <button class="btn btn-sm danger" data-action="new-game">🔄 New Dynasty (Setup)</button>
      </div>
    </div>
  `;
}

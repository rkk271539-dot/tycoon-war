/**
 * Shared UI helper components & safe HTML escaping.
 */

import { getAvatarSrc } from '../../util/avatar.js';
import { formatMoney, formatPct } from '../../util/format.js';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function avatarImg(entity, sizeClass = '', extraAttrs = '') {
  const src = getAvatarSrc(entity);
  const cls = `avatar ${sizeClass} ${entity?.photo ? '' : 'pixelated'}`.trim();
  return `<img class="${cls}" src="${src}" alt="${esc(entity?.name || 'Avatar')}" ${extraAttrs}>`;
}

export function photoUploadControl(key, hasPhoto) {
  return `
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
      <label class="btn btn-sm secondary" style="cursor:pointer;">
        📷 Upload Photo
        <input type="file" accept="image/*" data-upload-photo="${key}" style="display:none">
      </label>
      ${hasPhoto ? `<button class="btn btn-sm secondary" data-clear-photo="${key}">Reset Pixel</button>` : ''}
    </div>
  `;
}

export function meterBar(label, value, max = 100, colorClass = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `
    <div style="margin:6px 0;">
      <div style="display:flex;justify-content:space-between;font-size:12px;">
        <span class="m">${esc(label)}</span>
        <span class="mono ${colorClass}"><b>${Math.round(value)}</b>/${max}</span>
      </div>
      <div class="progress"><i style="width:${pct}%"></i></div>
    </div>
  `;
}

export function logItemsHtml(log, filterTags = null, limit = 15) {
  const rows = (filterTags ? log.filter((l) => filterTags.includes(l.tag)) : log).slice(0, limit);
  if (!rows.length) return '<div class="m" style="padding:8px 0;">No updates yet.</div>';
  const tagColor = { P: 'g', W: 'b', R: 'd', V: 'u', T: '', M: 'ac' };
  return rows
    .map(
      (l) => `
      <div class="row" style="padding:6px 0;font-size:13px;">
        <span><span class="m mono">D${l.day}</span> <span class="${tagColor[l.tag] || ''}">${esc(l.msg)}</span></span>
      </div>`
    )
    .join('');
}

export function fmt(state, amount) {
  return formatMoney(amount, state.config.numberFormat || 'MK');
}

export function fmtPct(v) {
  return formatPct(v, 0);
}

/**
 * Setup & Character Customization Screen:
 * Full profile editing (Name, Age, Firm, Bio, Photo Upload) for all 4 core cast members.
 */

import { esc, photoUploadControl } from '../components/common.js';
import { getAvatarSrc } from '../../util/avatar.js';
import { ARCHETYPE_LIST } from '../../data/archetypes.js';
import { DIFFICULTY_SETTINGS } from '../../ai/difficulty.js';
import { getSlotMeta } from '../../core/save.js';

export function createDefaultSetup() {
  return {
    pName: 'Arjun Mehta',
    pAge: '34',
    pFirm: 'Mehta Holdings',
    pBio: 'Driven entrepreneur building an Indian multi-sector dynasty.',
    pPhoto: '',

    wName: 'Meera Mehta',
    wAge: '32',
    wFirm: 'Meera Ventures',
    wBio: 'Sharp tech & startup investor who values real traction.',
    wPhoto: '',

    rName: 'Vikram Rao',
    rAge: '36',
    rFirm: 'Rao Conglomerate',
    rBio: 'Ruthless dealmaker gunning for total market control.',
    rPhoto: '',

    vName: 'Priya Rao',
    vAge: '33',
    vFirm: 'Rao Ventures',
    vBio: 'Connected real-estate & M&A strategist.',
    vPhoto: '',

    archetype: 'shark',
    difficulty: 'normal',
    numberFormat: 'MK',
    theme: 'dark',
    retroSkin: false,
    seed: String(Math.floor(100000 + Math.random() * 899999))
  };
}

function profileCard(setup, prefix, title, accentClass, female) {
  const nameKey = `${prefix}Name`;
  const ageKey = `${prefix}Age`;
  const firmKey = `${prefix}Firm`;
  const bioKey = `${prefix}Bio`;
  const photoKey = `${prefix}Photo`;

  const avatarSrc = getAvatarSrc({
    id: prefix,
    name: setup[nameKey],
    photo: setup[photoKey],
    gender: female ? 'f' : 'm'
  });

  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title ${accentClass}">${title}</h3>
        <span class="tag">${prefix === 'p' ? 'PLAYER' : 'AI AGENT'}</span>
      </div>
      <div style="display:flex;gap:14px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
        <img class="avatar avatar-lg ${setup[photoKey] ? '' : 'pixelated'}" src="${avatarSrc}" alt="${esc(setup[nameKey])}">
        <div style="flex:1;min-width:160px;">
          <div style="font-size:13px;" class="m">Upload a crisp profile photo or keep the generated pixel portrait.</div>
          ${photoUploadControl(prefix, !!setup[photoKey])}
        </div>
      </div>
      <div class="grid-2">
        <div>
          <label class="field-label">Full Name</label>
          <input class="input" data-setup="${nameKey}" value="${esc(setup[nameKey])}" placeholder="Name">
        </div>
        <div>
          <label class="field-label">Age</label>
          <input class="input" data-setup="${ageKey}" value="${esc(setup[ageKey])}" placeholder="Age" inputmode="numeric">
        </div>
      </div>
      <label class="field-label">Company / Firm Name</label>
      <input class="input" data-setup="${firmKey}" value="${esc(setup[firmKey])}" placeholder="Business name">
      <label class="field-label">Background / Details</label>
      <textarea class="input" data-setup="${bioKey}" placeholder="Short bio or style">${esc(setup[bioKey])}</textarea>
    </div>
  `;
}

export function renderSetupScreen(setup) {
  const autoMeta = getSlotMeta('auto');
  const selectedArch = ARCHETYPE_LIST.find((a) => a.id === setup.archetype) || ARCHETYPE_LIST[0];

  return `
    <div class="setup-wrap">
      <div class="hero-banner">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div class="pixel-brand" style="font-size:20px;">PIXEL TYCOON: DYNASTY</div>
            <div class="m" style="margin-top:4px;">Modern Indian Business Strategy · 5-Layer Economy · Living City & Smart Rival AI</div>
          </div>
          <button class="btn secondary btn-sm" data-action="toggle-setup-theme">
            ${setup.theme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
          </button>
        </div>
      </div>

      ${autoMeta ? `
        <div class="card" style="border-color:var(--green);">
          <div class="row" style="padding:0;">
            <div>
              <b class="g">Resume Saved Dynasty</b>
              <div class="m" style="font-size:13px;">${esc(autoMeta.playerName)} (${esc(autoMeta.firm)}) · Day ${autoMeta.day} · ${esc(autoMeta.difficulty.toUpperCase())}</div>
            </div>
            <button class="btn success" data-action="continue-auto">RESUME DAY ${autoMeta.day}</button>
          </div>
        </div>
      ` : ''}

      <div class="grid-2">
        ${profileCard(setup, 'p', 'YOU (Founder)', 'g', false)}
        ${profileCard(setup, 'w', 'YOUR WIFE (Independent AI)', 'b', true)}
        ${profileCard(setup, 'r', 'THE RIVAL (Main Opponent AI)', 'd', false)}
        ${profileCard(setup, 'v', 'RIVAL\'S WIFE (Independent AI)', 'u', true)}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Campaign & World Settings</h3>
        </div>
        <div class="grid-2">
          <div>
            <label class="field-label">Rival Archetype</label>
            <select class="select" data-setup="archetype">
              ${ARCHETYPE_LIST.map((a) => `<option value="${a.id}" ${setup.archetype === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}
            </select>
            <div class="m" style="font-size:12px;margin-top:4px;">${esc(selectedArch.tagline)}</div>
          </div>
          <div>
            <label class="field-label">AI Difficulty (Fair Play: No AI Cheating)</label>
            <select class="select" data-setup="difficulty">
              ${Object.values(DIFFICULTY_SETTINGS).map((d) => `<option value="${d.id}" ${setup.difficulty === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
            </select>
            <div class="m" style="font-size:12px;margin-top:4px;">Controls rival planning & noise; wives use their own skill ratings.</div>
          </div>
          <div>
            <label class="field-label">Currency Format</label>
            <select class="select" data-setup="numberFormat">
              <option value="MK" ${setup.numberFormat === 'MK' ? 'selected' : ''}>₹ Million / K (₹52.50M)</option>
              <option value="LC" ${setup.numberFormat === 'LC' ? 'selected' : ''}>₹ Crore / Lakh (₹5.25 Cr)</option>
            </select>
          </div>
          <div>
            <label class="field-label">World Seed</label>
            <div style="display:flex;gap:6px;">
              <input class="input mono" data-setup="seed" value="${esc(setup.seed)}">
              <button class="btn secondary" data-action="random-seed">🎲</button>
            </div>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;align-items:center;gap:10px;">
          <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;font-size:14px;">
            <input type="checkbox" data-setup-check="retroSkin" ${setup.retroSkin ? 'checked' : ''}>
            Enable Retro Pixel Border Accent
          </label>
        </div>
      </div>

      <div style="display:flex;gap:10px;justify-content:flex-end;margin:16px 0 32px;">
        <button class="btn" style="font-size:16px;padding:12px 28px;" data-action="start-game">
          🚀 LAUNCH DYNASTY
        </button>
      </div>
    </div>
  `;
}

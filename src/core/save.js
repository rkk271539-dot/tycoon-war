/**
 * Versioned Save / Load / Migration / JSON Export-Import.
 */

import { SAVE_VERSION, STORAGE_KEY_AUTO, STORAGE_KEY_SLOT } from './config.js';

export function serializeSave(state) {
  return JSON.stringify({
    version: SAVE_VERSION,
    savedAt: Date.now(),
    state
  });
}

export function parseSave(raw) {
  if (!raw) return null;
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!parsed || typeof parsed !== 'object') return null;
  if (parsed.version === SAVE_VERSION && parsed.state) {
    return migrateSave(parsed.state, parsed.version);
  }
  if (parsed.day && parsed.actors) {
    return migrateSave(parsed, 1);
  }
  return null;
}

export function migrateSave(state, fromVersion) {
  const s = structuredClone ? structuredClone(state) : JSON.parse(JSON.stringify(state));
  if (!s.commandLog) s.commandLog = [];
  if (!s.news) s.news = [];
  if (!s.rumours) s.rumours = [];
  if (!s.partnerships) s.partnerships = [];
  if (!s.courtingHistory) s.courtingHistory = {};
  if (!s.regulator) s.regulator = { investigations: [], fines: [] };
  if (Array.isArray(s.companies)) {
    s.companyMap = {};
    for (const c of s.companies) {
      s.companyMap[c.sym] = c;
    }
  }
  if (fromVersion < SAVE_VERSION) {
    s.migratedFrom = fromVersion;
  }
  return s;
}

export function saveToStorage(state, slot = 'auto') {
  if (typeof localStorage === 'undefined') return false;
  try {
    const key = slot === 'auto' ? STORAGE_KEY_AUTO : STORAGE_KEY_SLOT(slot);
    localStorage.setItem(key, serializeSave(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadFromStorage(slot = 'auto') {
  if (typeof localStorage === 'undefined') return null;
  try {
    const key = slot === 'auto' ? STORAGE_KEY_AUTO : STORAGE_KEY_SLOT(slot);
    const raw = localStorage.getItem(key);
    return parseSave(raw);
  } catch (e) {
    return null;
  }
}

export function getSlotMeta(slot) {
  if (typeof localStorage === 'undefined') return null;
  try {
    const key = slot === 'auto' ? STORAGE_KEY_AUTO : STORAGE_KEY_SLOT(slot);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const st = parsed.state;
    return {
      slot,
      savedAt: parsed.savedAt,
      day: st?.day || 1,
      playerName: st?.actors?.p?.name || 'Player',
      firm: st?.actors?.p?.firm || '',
      difficulty: st?.config?.difficulty || 'normal'
    };
  } catch {
    return null;
  }
}

export function deleteSlot(slot) {
  if (typeof localStorage === 'undefined') return;
  const key = slot === 'auto' ? STORAGE_KEY_AUTO : STORAGE_KEY_SLOT(slot);
  localStorage.removeItem(key);
}

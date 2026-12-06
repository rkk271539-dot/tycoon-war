/**
 * Core configuration & balance constants (GDD v1.1).
 */

export const SAVE_VERSION = 2;
export const STORAGE_KEY_AUTO = 'ptd_save_auto_v2';
export const STORAGE_KEY_SLOT = (slot) => `ptd_save_slot_${slot}_v2`;
export const SETTINGS_KEY = 'ptd_settings_v2';

export const CORE_IDS = ['p', 'w', 'r', 'v'];
export const AI_CORE_IDS = ['w', 'r', 'v'];

export const COLORS = {
  p: 'g',
  w: 'b',
  r: 'd',
  v: 'u'
};

export const CONFIG = {
  winRatio: 8,
  loseRatio: 0.125,
  defaultAP: 3,
  startingCashMin: 50e6,
  startingCashMax: 60e6,
  meetingInterval: 50,
  allianceMaxMembers: 4,
  allianceMinBond: 60,
  allianceMinTrust: 60,
  allianceLockDays: 30,
  allianceReviewThreshold: 85,
  rumourMaxRelNudge: 3,
  rumourMaxDays: 3,
  courtingMaxTrustStep: 10,
  takeoverDisclosurePct: 0.25,
  controlMajorityPct: 0.5,
  superMajorityPct: 0.75,
  squeezeOutPct: 0.9,
  maxLogEntries: 150,
  maxHistoryDays: 180
};

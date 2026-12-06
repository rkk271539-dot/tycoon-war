/**
 * Seeded PRNG (mulberry32) with serialisable state for full determinism.
 */

export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return (seed >>> 0) || 1;
  const str = String(seed || 'pixel-tycoon-dynasty');
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

export function createRng(stateObj) {
  const next = () => {
    let t = (stateObj.rngState = (stateObj.rngState + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));
  next.pick = (arr) => (arr && arr.length ? arr[Math.floor(next() * arr.length)] : undefined);
  next.range = (min, max) => min + next() * (max - min);
  next.chance = (p) => next() < p;
  return next;
}

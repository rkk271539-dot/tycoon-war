/**
 * Deterministic math and selection helpers.
 */

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const sum = (arr, fn) => {
  let total = 0;
  for (let i = 0; i < arr.length; i++) {
    total += fn ? fn(arr[i], i) : arr[i];
  }
  return total;
};

/**
 * Softmax sampling over scored options with temperature.
 * Higher temperature -> more exploration / noise.
 */
export function softmaxPick(items, getScore, temperature, rng) {
  if (!items.length) return null;
  if (items.length === 1) return items[0];
  const temp = Math.max(0.05, temperature);
  let maxScore = -Infinity;
  const scores = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const s = getScore(items[i]);
    scores[i] = s;
    if (s > maxScore) maxScore = s;
  }
  const weights = new Array(items.length);
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    const w = Math.exp(clamp((scores[i] - maxScore) / temp, -20, 0));
    weights[i] = w;
    total += w;
  }
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function weightedPick(items, getWeight, rng) {
  let total = 0;
  for (const item of items) total += Math.max(0, getWeight(item));
  if (total <= 0) return items[Math.floor(rng() * items.length)] || null;
  let r = rng() * total;
  for (const item of items) {
    r -= Math.max(0, getWeight(item));
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

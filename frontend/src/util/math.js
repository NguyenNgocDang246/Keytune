export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export const rand = (lo, hi) => lo + Math.random() * (hi - lo);

export const randInt = (n) => Math.floor(Math.random() * n);

export const jitter = (v, amount) => v * (1 + (Math.random() * 2 - 1) * amount);

export function pickWeighted(weights, rng = Math.random) {
  let sum = 0;
  for (const w of weights) sum += w;
  let r = rng() * sum;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

export function fnv1a(str) {
  let h = 0x811c9dc5;
  for (const ch of str) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pushCapped(list, item, max) {
  list.push(item);
  if (list.length > max) list.shift();
}

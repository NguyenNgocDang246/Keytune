export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export const rand = (lo, hi) => lo + Math.random() * (hi - lo);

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

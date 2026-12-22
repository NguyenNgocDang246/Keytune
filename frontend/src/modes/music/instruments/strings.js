import { mtof } from '../../../util/theory.js';

// Karplus-Strong plucked strings, pre-rendered into buffers per kind + pitch.
// t60: decay time (s) · smooth: pluck softness (lower = warmer) · pluckPos: pluck position (0 = skip) · len: buffer length (s)
const STRINGS = {
  harp:    { t60: 1.6, smooth: 0.5,  pluckPos: 0,    len: 2.2, peak: 0.6 },
  nylon:   { t60: 2.4, smooth: 0.3,  pluckPos: 0.18, len: 2.6, peak: 0.7 },
  upright: { t60: 1.3, smooth: 0.12, pluckPos: 0.22, len: 2.0, peak: 0.9 },
};

export function createStrings(ctx) {
  const cache = new Map();

  // Smoothed noise, then a comb at the pluck position (cancels some harmonics → warmer tone).
  function excitation(s, size, period) {
    const ex = new Float32Array(size);
    let lp = 0;
    for (let i = 0; i < size; i++) { lp += (Math.random() * 2 - 1 - lp) * s.smooth; ex[i] = lp; }
    if (s.pluckPos) {
      const d = Math.max(1, Math.round(period * s.pluckPos));
      for (let i = size - 1; i >= d; i--) ex[i] -= ex[i - d];
    }
    return ex;
  }

  function render(kind, midi) {
    const s = STRINGS[kind], sr = ctx.sampleRate, hz = mtof(midi), len = Math.floor(sr * s.len);
    const buffer = ctx.createBuffer(1, len, sr), y = buffer.getChannelData(0);
    const period = sr / hz - 0.5, N = Math.floor(period), frac = period - N;
    const loss = Math.pow(0.001, 1 / (hz * s.t60));

    const ex = excitation(s, Math.min(N + 2, len), N);
    let peak = 1e-9;
    for (const x of ex) peak = Math.max(peak, Math.abs(x));
    for (let i = 0; i < ex.length; i++) y[i] = (ex[i] / peak) * s.peak;

    for (let i = N + 2; i < len; i++) {
      const a = y[i - N] * (1 - frac) + y[i - N - 1] * frac;
      const b = y[i - N - 1] * (1 - frac) + y[i - N - 2] * frac;
      y[i] = 0.5 * (a + b) * loss;
    }
    return buffer;
  }

  return {
    has: (kind) => kind in STRINGS,
    buffer(kind, midi) {
      const key = kind + ':' + midi;
      if (!cache.has(key)) cache.set(key, render(kind, midi));
      return cache.get(key);
    },
  };
}

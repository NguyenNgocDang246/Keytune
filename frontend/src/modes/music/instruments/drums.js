import { pluck } from '../../../audio/nodes.js';

// Unpitched drums; they bypass the voice pool.
export function createDrums(ctx, nodes, noise, out) {
  const { osc, gain, filter } = nodes;

  function sweep(t, { from, to, glide, peak, attack, tau, length }) {
    const s = osc('sine', from, t), amp = gain();
    s.frequency.exponentialRampToValueAtTime(to, t + glide);
    pluck(amp, t, peak, attack, tau);
    s.connect(amp); amp.connect(out);
    s.start(t);
    s.stop(t + length);
    s.onended = () => amp.disconnect();
  }

  function noiseHit(t, { hz, q, peak, tau }) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = filter('bandpass', hz, q), amp = gain();
    pluck(amp, t, peak, 0.004, tau);
    s.connect(f); f.connect(amp); amp.connect(out);
    s.start(t, Math.random() * 1.5);
    s.stop(t + tau * 7);
    s.onended = () => amp.disconnect();
  }

  return {
    kick: (t, v) => sweep(t, { from: 110, to: 46, glide: 0.12, peak: 0.5 * v, attack: 0.004, tau: 0.09, length: 0.6 }),
    lofiKick: (t, v) => sweep(t, { from: 85, to: 42, glide: 0.18, peak: 0.55 * v, attack: 0.005, tau: 0.14, length: 0.9 }),
    snare(t, v) {
      noiseHit(t, { hz: 1700, q: 0.7, peak: 0.09 * v, tau: 0.07 });
      sweep(t, { from: 190, to: 160, glide: 0.05, peak: 0.05 * v, attack: 0.003, tau: 0.04, length: 0.3 });
    },
    shaker: (t, v) => noiseHit(t, { hz: 2600, q: 0.9, peak: 0.06 * v, tau: 0.035 }),
    wood: (t, v) => noiseHit(t, { hz: 1100, q: 2.5, peak: 0.12 * v, tau: 0.018 }),
    hat: (t, v) => noiseHit(t, { hz: 5000, q: 1.2, peak: 0.03 * v, tau: 0.018 }),
  };
}

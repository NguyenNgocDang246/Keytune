import { createRenderer } from './render.js';
import { recipeEnd } from './presets.js';

const CANDIDATES = 16, TAKES = 4;

// Very short noise makes loudness vary by up to ~10 dB per hit. So a sound is pre-rendered many times,
// the few takes closest to the median are kept and rotated: even like a real keyboard, never identical.
// Until its takes are ready, a sound plays live.
export function createTakes(ctx) {
  const cache = new Map();
  const last = {};

  async function render(recipe, tail, pitch, key) {
    // A reload can start a new render of the same key before this one ends: only the latest may store its takes.
    const token = {};
    cache.set(key, token);
    try {
      // Each candidate gets a slot as long as the sound, so a long sound is neither cut off nor spills into the next.
      // Computed, not measured on a throwaway context: Chrome never frees an OfflineAudioContext that was not rendered.
      const sr = ctx.sampleRate, slot = 0.001 + recipeEnd(recipe, tail) + 0.01;
      const n = Math.round(sr * slot);
      const oc = new OfflineAudioContext(1, n * CANDIDATES, sr);
      const { play } = createRenderer(oc, tail);
      for (let i = 0; i < CANDIDATES; i++) play(recipe, oc.destination, i * slot + 0.001, pitch);
      const all = (await oc.startRendering()).getChannelData(0);
      if (cache.get(key) !== token) return;
      cache.set(key, pickTypical(all, n, sr).map((d) => {
        const b = ctx.createBuffer(1, n, sr);
        b.copyToChannel(d, 0);
        return b;
      }));
    } catch {
      if (cache.get(key) === token) cache.delete(key);
    }
  }

  return {
    // Plays a ready take → { amp, end } like a live sound, or starts rendering the takes → null (play it live then).
    play(key, kind, recipe, tail, pitch, out, t) {
      const takes = cache.get(key);
      if (!Array.isArray(takes)) {
        if (!takes) render(recipe, tail, pitch, key);
        return null;
      }
      let i = Math.floor(Math.random() * takes.length);
      if (last[kind]?.key === key && last[kind].i === i && takes.length > 1) i = (i + 1) % takes.length;
      last[kind] = { key, i };
      const s = ctx.createBufferSource(), amp = ctx.createGain();
      s.buffer = takes[i];
      s.connect(amp);
      amp.connect(out);
      s.onended = () => amp.disconnect();
      s.start(t);
      return { amp, end: t + s.buffer.duration };
    },
    prewarm(key, recipe, tail, pitch) {
      if (!cache.has(key)) render(recipe, tail, pitch, key);
    },
    // Drops takes whose key starts with prefix, e.g. a preset that was reloaded.
    forget(prefix) {
      for (const key of cache.keys()) if (key.startsWith(prefix)) cache.delete(key);
    },
  };
}

function pickTypical(all, n, sr) {
  const candidates = [];
  for (let i = 0; i < CANDIDATES; i++) {
    const d = all.subarray(i * n, (i + 1) * n);
    let peak = 0, energy = 0;
    for (let j = 0; j < Math.min(n, sr * 0.04); j++) {
      const a = Math.abs(d[j]);
      if (a > peak) peak = a;
      energy += a * a;
    }
    candidates.push({ d, peak: 20 * Math.log10(peak + 1e-9), energy: 10 * Math.log10(energy + 1e-12) });
  }
  const median = (f) => candidates.map((c) => c[f]).sort((a, b) => a - b)[CANDIDATES >> 1];
  const mPeak = median('peak'), mEnergy = median('energy');
  const distance = (c) => Math.abs(c.peak - mPeak) + Math.abs(c.energy - mEnergy);
  return candidates.sort((a, b) => distance(a) - distance(b)).slice(0, TAKES).map((c) => c.d);
}

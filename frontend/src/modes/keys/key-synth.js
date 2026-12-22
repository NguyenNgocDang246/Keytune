import { createVoiceKit } from '../../audio/voice-kit.js';
import { makeNoise } from '../../audio/nodes.js';

const CANDIDATES = 16, VARIANTS = 4, SLOT_SEC = 0.25;

// One press/release rendered into context c (AudioContext or OfflineAudioContext):
// impact = filtered noise bands; resonance = a few fast-decaying sines (modal synthesis).
function keyVoices(c, out) {
  const { burst, tone } = createVoiceKit(c, out, makeNoise(c, 2));
  const ring = (t, modes, k, lv) => {
    for (const [hz, tau, g] of modes) tone(t, { hz: hz * k, peak: g * lv, tau, att: 0.0004 });
  };
  const hits = (t, bands, k, lv) => {
    for (const b of bands) burst(t, { hz: b.hz * k, q: b.q, peak: b.peak * lv, tau: b.tau, att: 0.0003 });
  };
  return {
    press(t, p, k) { hits(t, p.hit, k, p.level); ring(t, p.down, k, p.level); },
    release(t, p, k) { hits(t, p.up.hit, k, p.level); ring(t, p.up.modes, k, p.level); },
  };
}

// Very short noise makes loudness vary by up to ~10 dB per hit. So each preset is pre-rendered many times,
// the few takes closest to the median are kept and rotated: even like a real keyboard, never identical.
// While rendering, the live synth plays instead.
export function createKeySynth(ctx, out) {
  const live = keyVoices(ctx, out);
  const cache = new Map();
  let transpose = 0, lastVariant = -1;
  const pitch = () => Math.pow(2, transpose / 24);
  const cacheKey = (p, kind) => `${p.label}|${transpose}|${kind}`;

  async function render(p, kind, k, key) {
    cache.set(key, 'pending');
    try {
      const sr = ctx.sampleRate, n = Math.round(sr * SLOT_SEC);
      const oc = new OfflineAudioContext(1, n * CANDIDATES, sr);
      const voices = keyVoices(oc, oc.destination);
      for (let i = 0; i < CANDIDATES; i++) voices[kind](i * SLOT_SEC + 0.001, p, k);
      const all = (await oc.startRendering()).getChannelData(0);
      cache.set(key, pickTypical(all, n, sr).map((d) => {
        const b = ctx.createBuffer(1, n, sr);
        b.copyToChannel(d, 0);
        return b;
      }));
    } catch {
      cache.delete(key);
    }
  }

  function play(kind, t, p, gain) {
    const k = pitch(), key = cacheKey(p, kind), buffers = cache.get(key);
    const dest = gain === 1 ? out : gainTo(gain);
    if (!Array.isArray(buffers)) {
      if (!buffers) render(p, kind, k, key);
      (gain === 1 ? live : keyVoices(ctx, dest))[kind](t, p, k);
      return;
    }
    let i = Math.floor(Math.random() * buffers.length);
    if (i === lastVariant && buffers.length > 1) i = (i + 1) % buffers.length;
    lastVariant = i;
    const s = ctx.createBufferSource();
    s.buffer = buffers[i];
    s.connect(dest);
    s.start(t);
  }

  function gainTo(value) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(out);
    setTimeout(() => g.disconnect(), 1000);
    return g;
  }

  return {
    press(t, p) { play('press', t, p, 1); },
    release(t, p, gain = 1) { play('release', t, p, gain); },
    prewarm(p) {
      for (const kind of ['press', 'release']) {
        const key = cacheKey(p, kind);
        if (!cache.has(key)) render(p, kind, pitch(), key);
      }
    },
    setTranspose(n) { transpose = n; },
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
  return candidates.sort((a, b) => distance(a) - distance(b)).slice(0, VARIANTS).map((c) => c.d);
}

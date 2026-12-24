import { mtof } from '../../util/theory.js';
import { createKit } from '../../audio/kit.js';

// One-shot voices: (out, t, n) → { amp, end }.
// n = { midi, up(k) }: up(k) is the note k scale steps above midi.
export function createPopVoices(ctx) {
  const { osc, gain, filter, glide, tone, hiss } = createKit(ctx);

  function voiceOut(out) {
    const amp = gain(1);
    amp.connect(out);
    return amp;
  }

  // Sine partials at ratios to f: [ratio, level, tau].
  function partials(dest, f, t, list) {
    return Math.max(...list.map(([r, level, tau]) => tone(dest, { hz: f * r, t, peak: level, tau }).end));
  }

  const done = (amp, ...ends) => ({ amp, end: Math.max(...ends) });

  return {
    // Bubbles
    bubble(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi);
      return done(amp, tone(amp, { hz: f * 0.6, to: f * 1.6, glideSec: 0.09, t, peak: 0.45, att: 0.004, tau: 0.06 }).end);
    },
    pop(out, t) {
      const amp = voiceOut(out);
      return done(amp,
        tone(amp, { hz: 700, to: 160, glideSec: 0.05, t, peak: 0.55, tau: 0.03 }).end,
        hiss(amp, { hz: 3000, q: 1.5, t, peak: 0.15, tau: 0.004 }));
    },
    boing(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi - 12);
      const { o, end } = tone(amp, { type: 'triangle', hz: f, to: f * 1.5, glideSec: 0.25, t, peak: 0.4, tau: 0.22 });
      const lfo = osc('sine', 11), depth = gain(f * 0.06);
      lfo.connect(depth); depth.connect(o.frequency);
      lfo.start(t); lfo.stop(end);
      return done(amp, end);
    },
    woodblock(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi + 12);
      return done(amp,
        tone(amp, { hz: f, t, peak: 0.4, tau: 0.035 }).end,
        hiss(amp, { hz: f * 1.5, q: 6, t, peak: 0.3, tau: 0.012 }));
    },
    clap(out, t) {
      const amp = voiceOut(out);
      const ends = [0, 0.011, 0.023].map((dt) => hiss(amp, { hz: 1300, q: 1.2, t: t + dt, peak: 0.9, tau: 0.008 }));
      return done(amp, ...ends, hiss(amp, { hz: 1500, q: 0.9, t: t + 0.03, peak: 0.55, tau: 0.07 }));
    },
    shaker(out, t) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { type: 'highpass', hz: 6500, q: 0.7, t, peak: 0.35, att: 0.015, tau: 0.04 }));
    },
    kalimba(out, t, { midi }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi), t, [[1, 0.42, 0.55], [5.4, 0.12, 0.03], [3.01, 0.05, 0.12]]));
    },
    marimba(out, t, { midi }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi - 12), t, [[1, 0.5, 0.28], [4, 0.14, 0.05], [10, 0.04, 0.01]]));
    },
    tom(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi - 24);
      return done(amp, tone(amp, { hz: f * 1.4, to: f * 0.8, glideSec: 0.15, t, peak: 0.6, tau: 0.16 }).end);
    },
    stab(out, t, { up }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 2400, 0.6);
      lpf.connect(amp);
      const ends = [0, 2, 4].map((k) => tone(lpf, { type: 'triangle', hz: mtof(up(k) - 12), t, peak: 0.22, att: 0.006, tau: 0.32 }).end);
      return done(amp, ...ends);
    },

    // Glass
    bell(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi);
      const { end } = tone(amp, { hz: f, t, peak: 0.32, att: 0.003, tau: 1.1 });
      const mod = osc('sine', f * 3.5), index = gain();
      index.gain.setValueAtTime(f * 2.2, t);
      index.gain.setTargetAtTime(0, t, 0.25);
      mod.connect(index);
      return done(amp, end, fmOnto(amp, mod, index, f, t));
    },
    ping(out, t, { midi }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi + 12), t, [[1, 0.3, 0.7], [2.76, 0.1, 0.25], [5.4, 0.05, 0.12]]));
    },
    chimes(out, t, { up }) {
      const amp = voiceOut(out);
      const ks = [0, 2, 4].sort(() => Math.random() - 0.5);
      const ends = ks.map((k, i) => partials(amp, mtof(up(k) + 12), t + i * 0.065, [[1, 0.22, 0.6], [2.76, 0.06, 0.2]]));
      return done(amp, ...ends);
    },
    bowl(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi - 12);
      return done(amp, partials(amp, f, t, [[1, 0.3, 2.2], [1.004, 0.2, 2.2], [2.71, 0.08, 1.2], [5.15, 0.03, 0.6]]));
    },
    droplet(out, t, { midi }) {
      const amp = voiceOut(out), f = mtof(midi + 12);
      return done(amp, tone(amp, { hz: f * 0.7, to: f * 1.9, glideSec: 0.05, t, peak: 0.35, att: 0.002, tau: 0.06 }).end);
    },
    celesta(out, t, { midi }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi + 12), t, [[1, 0.3, 0.55], [4, 0.08, 0.08], [2, 0.05, 0.2]]));
    },
    sparkle(out, t, { up }) {
      const amp = voiceOut(out);
      const ends = [0, 1, 2, 3, 4].map((k, i) => partials(amp, mtof(up(k) + 12), t + i * 0.04, [[1, 0.16, 0.22], [2.76, 0.04, 0.08]]));
      return done(amp, ...ends);
    },
    glimmer(out, t) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 4000, to: 9500, glideSec: 0.4, q: 7, t, peak: 0.7, att: 0.12, tau: 0.25 }));
    },
    whoosh(out, t) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 350, to: 2600, glideSec: 0.5, q: 1.4, t, peak: 0.65, att: 0.25, tau: 0.22 }));
    },

    // Synth
    bleep(out, t, { midi }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 3200, 0.7);
      lpf.connect(amp);
      return done(amp, tone(lpf, { type: 'square', hz: mtof(midi), t, peak: 0.24, tau: 0.07 }).end);
    },
    zap(out, t, { midi }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 4000, 1);
      lpf.connect(amp);
      const f = mtof(midi + 12);
      return done(amp, tone(lpf, { type: 'sawtooth', hz: f, to: f / 5, glideSec: 0.15, t, peak: 0.28, tau: 0.1 }).end);
    },
    laser(out, t, { midi }) {
      const amp = voiceOut(out), bpf = filter('bandpass', 2000, 2);
      bpf.connect(amp);
      const f = mtof(midi + 12);
      return done(amp, tone(bpf, { type: 'square', hz: f * 2, to: f / 2, glideSec: 0.3, t, peak: 0.35, tau: 0.2 }).end);
    },
    arp(out, t, { up }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 3000, 0.7);
      lpf.connect(amp);
      const ends = [0, 1, 2, 4].map((k, i) => tone(lpf, { type: 'square', hz: mtof(up(k)), t: t + i * 0.055, peak: 0.14, tau: 0.06 }).end);
      return done(amp, ...ends);
    },
    sawStab(out, t, { up }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 4500, 2);
      glide(lpf.frequency, 4500, 700, t, 0.35);
      lpf.connect(amp);
      const ends = [0, 2, 4].map((k) => tone(lpf, { type: 'sawtooth', hz: mtof(up(k) - 12), t, peak: 0.12, att: 0.004, tau: 0.35 }).end);
      return done(amp, ...ends);
    },
    drop(out, t) {
      const amp = voiceOut(out);
      return done(amp, tone(amp, { hz: 180, to: 38, glideSec: 0.45, t, peak: 0.7, att: 0.005, tau: 0.35 }).end);
    },
    riser(out, t) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 300, to: 5000, glideSec: 0.45, q: 2.5, t, peak: 0.6, att: 0.4, tau: 0.05 }));
    },
    blip(out, t, { midi }) {
      const amp = voiceOut(out);
      return done(amp, tone(amp, { hz: mtof(midi + 12), t, peak: 0.35, tau: 0.04 }).end);
    },
    robot(out, t, { midi }) {
      const amp = voiceOut(out), ring = gain(0);
      ring.connect(amp);
      const f = mtof(midi);
      const { end } = tone(ring, { type: 'square', hz: f, t, peak: 0.25, tau: 0.18 });
      const mod = osc('sine', f * 1.41);
      mod.connect(ring.gain);
      mod.start(t); mod.stop(end);
      return done(amp, end);
    },
    kickHat(out, t) {
      const amp = voiceOut(out);
      return done(amp,
        tone(amp, { hz: 140, to: 48, glideSec: 0.08, t, peak: 0.75, att: 0.002, tau: 0.12 }).end,
        hiss(amp, { type: 'highpass', hz: 8000, q: 0.7, t: t + 0.11, peak: 0.25, tau: 0.03 }));
    },
  };

  // FM bell: a second carrier whose frequency is pushed around by mod (index decays, so the clang fades first).
  function fmOnto(dest, mod, index, f, t) {
    const { o, end } = tone(dest, { hz: f, t, peak: 0.18, att: 0.002, tau: 0.9 });
    index.connect(o.frequency);
    mod.start(t); mod.stop(end);
    return end;
  }
}

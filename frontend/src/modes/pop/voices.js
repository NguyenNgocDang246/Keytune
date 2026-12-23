import { mtof } from '../../util/theory.js';
import { createNodes, pluck } from '../../audio/nodes.js';

// One-shot voices: (out, t, n) → { amp, end }.
// n = { midi, vel, decay, up(k) }: up(k) is the note k scale steps above midi; decay scales every tail.
// Works on an OfflineAudioContext too.
export function createPopVoices(ctx, noise) {
  const { osc, gain, filter } = createNodes(ctx);

  function voiceOut(out) {
    const amp = gain(1);
    amp.connect(out);
    return amp;
  }

  // Frequency glides use setTargetAtTime: a late exponentialRamp can make Chrome emit a loud blip.
  function glide(param, from, to, t, time) {
    param.setValueAtTime(from, t);
    if (to !== from) param.setTargetAtTime(to, t, time / 3);
  }

  function tone(dest, { type = 'sine', hz, to = hz, glideSec = 0.05, t, peak, att = 0.002, tau }) {
    const o = osc(type, hz, t), g = gain();
    glide(o.frequency, hz, to, t, glideSec);
    const end = pluck(g, t, peak, att, tau);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(end);
    return { o, end };
  }

  function hiss(dest, { type = 'bandpass', hz, to = hz, glideSec = 0.1, q = 1, t, peak, att = 0.001, tau }) {
    const s = ctx.createBufferSource(), f = filter(type, hz, q), g = gain();
    s.buffer = noise;
    glide(f.frequency, hz, to, t, glideSec);
    const end = pluck(g, t, peak, att, tau);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * (noise.duration - 1)); s.stop(end);
    return end;
  }

  // Sine partials at ratios to f: [ratio, level, tau].
  function partials(dest, f, t, list, vel, d) {
    return Math.max(...list.map(([r, level, tau]) => tone(dest, { hz: f * r, t, peak: level * vel, tau: tau * d }).end));
  }

  const done = (amp, ...ends) => ({ amp, end: Math.max(...ends) });

  return {
    // Bubbles
    bubble(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi);
      return done(amp, tone(amp, { hz: f * 0.6, to: f * 1.6, glideSec: 0.09, t, peak: 0.45 * vel, att: 0.004, tau: 0.06 * d }).end);
    },
    pop(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp,
        tone(amp, { hz: 700, to: 160, glideSec: 0.05, t, peak: 0.55 * vel, tau: 0.03 * d }).end,
        hiss(amp, { hz: 3000, q: 1.5, t, peak: 0.15 * vel, tau: 0.004 }));
    },
    boing(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi - 12);
      const { o, end } = tone(amp, { type: 'triangle', hz: f, to: f * 1.5, glideSec: 0.25, t, peak: 0.4 * vel, tau: 0.22 * d });
      const lfo = osc('sine', 11, t), depth = gain(f * 0.06);
      lfo.connect(depth); depth.connect(o.frequency);
      lfo.start(t); lfo.stop(end);
      return done(amp, end);
    },
    woodblock(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi + 12);
      return done(amp,
        tone(amp, { hz: f, t, peak: 0.4 * vel, tau: 0.035 * d }).end,
        hiss(amp, { hz: f * 1.5, q: 6, t, peak: 0.3 * vel, tau: 0.012 }));
    },
    clap(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      const ends = [0, 0.011, 0.023].map((dt) => hiss(amp, { hz: 1300, q: 1.2, t: t + dt, peak: 0.9 * vel, tau: 0.008 }));
      return done(amp, ...ends, hiss(amp, { hz: 1500, q: 0.9, t: t + 0.03, peak: 0.55 * vel, tau: 0.07 * d }));
    },
    shaker(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { type: 'highpass', hz: 6500, q: 0.7, t, peak: 0.35 * vel, att: 0.015, tau: 0.04 * d }));
    },
    kalimba(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi), t, [[1, 0.42, 0.55], [5.4, 0.12, 0.03], [3.01, 0.05, 0.12]], vel, d));
    },
    marimba(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi - 12), t, [[1, 0.5, 0.28], [4, 0.14, 0.05], [10, 0.04, 0.01]], vel, d));
    },
    tom(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi - 24);
      return done(amp, tone(amp, { hz: f * 1.4, to: f * 0.8, glideSec: 0.15, t, peak: 0.6 * vel, tau: 0.16 * d }).end);
    },
    stab(out, t, { up, vel, decay: d }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 2400, 0.6);
      lpf.connect(amp);
      const ends = [0, 2, 4].map((k) => tone(lpf, { type: 'triangle', hz: mtof(up(k) - 12), t, peak: 0.22 * vel, att: 0.006, tau: 0.32 * d }).end);
      return done(amp, ...ends);
    },

    // Glass
    bell(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi);
      const { end } = tone(amp, { hz: f, t, peak: 0.32 * vel, att: 0.003, tau: 1.1 * d });
      const mod = osc('sine', f * 3.5, t), index = gain();
      index.gain.setValueAtTime(f * 2.2, t);
      index.gain.setTargetAtTime(0, t, 0.25 * d);
      mod.connect(index);
      return done(amp, end, fmOnto(amp, mod, index, f, t, vel, d));
    },
    ping(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi + 12), t, [[1, 0.3, 0.7], [2.76, 0.1, 0.25], [5.4, 0.05, 0.12]], vel, d));
    },
    chimes(out, t, { up, vel, decay: d }) {
      const amp = voiceOut(out);
      const ks = [0, 2, 4].sort(() => Math.random() - 0.5);
      const ends = ks.map((k, i) => partials(amp, mtof(up(k) + 12), t + i * 0.065, [[1, 0.22, 0.6], [2.76, 0.06, 0.2]], vel, d));
      return done(amp, ...ends);
    },
    bowl(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi - 12);
      return done(amp, partials(amp, f, t, [[1, 0.3, 2.2], [1.004, 0.2, 2.2], [2.71, 0.08, 1.2], [5.15, 0.03, 0.6]], vel, d));
    },
    droplet(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), f = mtof(midi + 12);
      return done(amp, tone(amp, { hz: f * 0.7, to: f * 1.9, glideSec: 0.05, t, peak: 0.35 * vel, att: 0.002, tau: 0.06 * d }).end);
    },
    celesta(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, partials(amp, mtof(midi + 12), t, [[1, 0.3, 0.55], [4, 0.08, 0.08], [2, 0.05, 0.2]], vel, d));
    },
    sparkle(out, t, { up, vel, decay: d }) {
      const amp = voiceOut(out);
      const ends = [0, 1, 2, 3, 4].map((k, i) => partials(amp, mtof(up(k) + 12), t + i * 0.04, [[1, 0.16, 0.22], [2.76, 0.04, 0.08]], vel, d));
      return done(amp, ...ends);
    },
    glimmer(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 4000, to: 9500, glideSec: 0.4, q: 7, t, peak: 0.7 * vel, att: 0.12, tau: 0.25 * d }));
    },
    whoosh(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 350, to: 2600, glideSec: 0.5, q: 1.4, t, peak: 0.65 * vel, att: 0.25, tau: 0.22 * d }));
    },

    // Synth
    bleep(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 3200, 0.7);
      lpf.connect(amp);
      return done(amp, tone(lpf, { type: 'square', hz: mtof(midi), t, peak: 0.24 * vel, tau: 0.07 * d }).end);
    },
    zap(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 4000, 1);
      lpf.connect(amp);
      const f = mtof(midi + 12);
      return done(amp, tone(lpf, { type: 'sawtooth', hz: f, to: f / 5, glideSec: 0.15, t, peak: 0.28 * vel, tau: 0.1 * d }).end);
    },
    laser(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), bpf = filter('bandpass', 2000, 2);
      bpf.connect(amp);
      const f = mtof(midi + 12);
      return done(amp, tone(bpf, { type: 'square', hz: f * 2, to: f / 2, glideSec: 0.3, t, peak: 0.35 * vel, tau: 0.2 * d }).end);
    },
    arp(out, t, { up, vel, decay: d }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 3000, 0.7);
      lpf.connect(amp);
      const ends = [0, 1, 2, 4].map((k, i) => tone(lpf, { type: 'square', hz: mtof(up(k)), t: t + i * 0.055, peak: 0.14 * vel, tau: 0.06 * d }).end);
      return done(amp, ...ends);
    },
    sawStab(out, t, { up, vel, decay: d }) {
      const amp = voiceOut(out), lpf = filter('lowpass', 4500, 2);
      glide(lpf.frequency, 4500, 700, t, 0.35 * d);
      lpf.connect(amp);
      const ends = [0, 2, 4].map((k) => tone(lpf, { type: 'sawtooth', hz: mtof(up(k) - 12), t, peak: 0.12 * vel, att: 0.004, tau: 0.35 * d }).end);
      return done(amp, ...ends);
    },
    drop(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, tone(amp, { hz: 180, to: 38, glideSec: 0.45, t, peak: 0.7 * vel, att: 0.005, tau: 0.35 * d }).end);
    },
    riser(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, hiss(amp, { hz: 300, to: 5000, glideSec: 0.45, q: 2.5, t, peak: 0.6 * vel, att: 0.4, tau: 0.05 * d }));
    },
    blip(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp, tone(amp, { hz: mtof(midi + 12), t, peak: 0.35 * vel, tau: 0.04 * d }).end);
    },
    robot(out, t, { midi, vel, decay: d }) {
      const amp = voiceOut(out), ring = gain(0);
      ring.connect(amp);
      const f = mtof(midi);
      const { end } = tone(ring, { type: 'square', hz: f, t, peak: 0.25 * vel, tau: 0.18 * d });
      const mod = osc('sine', f * 1.41, t);
      mod.connect(ring.gain);
      mod.start(t); mod.stop(end);
      return done(amp, end);
    },
    kickHat(out, t, { vel, decay: d }) {
      const amp = voiceOut(out);
      return done(amp,
        tone(amp, { hz: 140, to: 48, glideSec: 0.08, t, peak: 0.75 * vel, att: 0.002, tau: 0.12 * d }).end,
        hiss(amp, { type: 'highpass', hz: 8000, q: 0.7, t: t + 0.11, peak: 0.25 * vel, tau: 0.03 * d }));
    },
  };

  // FM bell: a second carrier whose frequency is pushed around by mod (index decays, so the clang fades first).
  function fmOnto(dest, mod, index, f, t, vel, d) {
    const { o, end } = tone(dest, { hz: f, t, peak: 0.18 * vel, att: 0.002, tau: 0.9 * d });
    index.connect(o.frequency);
    mod.start(t); mod.stop(end);
    return end;
  }
}

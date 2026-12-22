import { pluck, decayTo } from '../../../audio/nodes.js';

// Each timbre: (out, hz, t, vel, decayScale, midi) → { amp, src, end }
export function createTimbres(ctx, nodes, strings, noise, attack) {
  const { osc, gain, filter, bufferSource } = nodes;
  const feltWave = ctx.createPeriodicWave(
    new Float32Array(7), new Float32Array([0, 1, 0.42, 0.16, 0.08, 0.035, 0.015]));

  function tremolo(t, rate, depth, input, out) {
    const tg = gain(1 - depth), lfo = osc('sine', rate, t), lg = gain(depth);
    lfo.connect(lg); lg.connect(tg.gain); input.connect(tg); tg.connect(out);
    return lfo;
  }

  function voice(out) {
    const amp = gain();
    amp.connect(out);
    return amp;
  }

  return {
    kalimba(out, f, t, v, ds) {
      const amp = voice(out);
      const c = osc('sine', f, t), m = osc('sine', f * 2, t), mi = gain();
      decayTo(mi.gain, t, f * 1.3 * v, f * 0.04, 0.035);
      m.connect(mi); mi.connect(c.frequency); c.connect(amp);
      return { amp, src: [c, m], end: pluck(amp, t, 0.3 * v, attack, 0.42 * ds) };
    },

    marimba(out, f, t, v, ds) {
      const amp = voice(out);
      const c = osc('sine', f, t), p = osc('sine', f * 4, t), pg = gain();
      decayTo(pg.gain, t, 0.12, 0, 0.035);
      c.connect(amp); p.connect(pg); pg.connect(amp);
      return { amp, src: [c, p], end: pluck(amp, t, 0.32 * v, attack, 0.32 * ds) };
    },

    vibraphone(out, f, t, v, ds) {
      const amp = voice(out);
      const sum = gain(1), c = osc('sine', f, t), p = osc('sine', f * 4, t), pg = gain();
      decayTo(pg.gain, t, 0.06, 0, 0.15);
      c.connect(sum); p.connect(pg); pg.connect(sum);
      const lfo = tremolo(t, 5, 0.22, sum, amp);
      return { amp, src: [c, p, lfo], end: pluck(amp, t, 0.26 * v, attack, 1.0 * ds) };
    },

    felt(out, f, t, v, ds) {
      const amp = voice(out);
      const c = ctx.createOscillator();
      c.setPeriodicWave(feltWave);
      c.frequency.setValueAtTime(f, t);
      const lpf = filter('lowpass', 1800, 0.4);
      decayTo(lpf.frequency, t, Math.min(1800, f * 5), Math.max(300, f * 1.5), 0.3);
      c.connect(lpf); lpf.connect(amp);
      const hammer = bufferSource(noise), hb = filter('bandpass', 1000, 1), hg = gain();
      decayTo(hg.gain, t, 0.02 * v, 0, 0.012);
      hammer.connect(hb); hb.connect(hg); hg.connect(out);
      return { amp, src: [c, hammer], end: pluck(amp, t, 0.34 * v, Math.max(attack, 0.008), 0.9 * ds) };
    },

    handpan(out, f, t, v, ds) {
      const amp = voice(out);
      const c = osc('sine', f, t), o2 = osc('sine', f * 2, t), o3 = osc('sine', f * 3, t);
      decayTo(c.detune, t, 12, 0, 0.03);
      const g2 = gain(), g3 = gain();
      decayTo(g2.gain, t, 0.28, 0, 0.5);
      decayTo(g3.gain, t, 0.1, 0, 0.25);
      c.connect(amp); o2.connect(g2); g2.connect(amp); o3.connect(g3); g3.connect(amp);
      return { amp, src: [c, o2, o3], end: pluck(amp, t, 0.27 * v, attack, 1.2 * ds) };
    },

    rhodes(out, f, t, v, ds) {
      const amp = voice(out);
      const c = osc('sine', f, t), m = osc('sine', f, t), mi = gain(), sum = gain(1);
      decayTo(mi.gain, t, f * 1.2 * v, f * 0.25, 0.35);
      m.connect(mi); mi.connect(c.frequency); c.connect(sum);
      const lfo = tremolo(t, 4.5, 0.12, sum, amp);
      return { amp, src: [c, m, lfo], end: pluck(amp, t, 0.27 * v, attack, 1.0 * ds) };
    },

    harp(out, f, t, v, ds, midi) {
      const amp = voice(out);
      const s = bufferSource(strings.buffer('harp', midi));
      s.connect(amp);
      return { amp, src: [s], end: Math.min(t + 2.15, pluck(amp, t, 0.5 * v, attack, 0.8 * ds)) };
    },

    nylon(out, f, t, v, ds, midi) {
      const amp = voice(out);
      const s = bufferSource(strings.buffer('nylon', midi));
      const body = filter('peaking', 210, 1.1);
      body.gain.value = 4;
      const lpf = filter('lowpass', Math.min(3200, f * 8), 0.5);
      s.connect(body); body.connect(lpf); lpf.connect(amp);
      return { amp, src: [s], end: Math.min(t + 2.55, pluck(amp, t, 0.85 * v, attack, 1.1 * ds)) };
    },
  };
}

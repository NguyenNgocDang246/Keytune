import { mtof } from '../../../util/theory.js';
import { decayTo } from '../../../audio/nodes.js';

// Each bass: (out, midi, t, vel, dur) → { amp, src, end }
export function createBassVoices(nodes, strings) {
  const { osc, gain, filter, bufferSource } = nodes;

  return {
    // Finger-plucked double bass: a dark string plus a little sine for the body thump.
    upright(out, midi, t, vel, dur) {
      const amp = gain(), lpf = filter('lowpass', 750, 0.6);
      const string = bufferSource(strings.buffer('upright', midi));
      const thump = osc('sine', mtof(midi), t), tg = gain();
      decayTo(tg.gain, t, 0.35, 0, 0.12);
      string.connect(lpf); thump.connect(tg); tg.connect(lpf); lpf.connect(amp); amp.connect(out);
      const p = amp.gain;
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(0.6 * vel, t + 0.008);
      p.setTargetAtTime(0, t + dur, 0.15);
      return { amp, src: [string, thump], end: Math.min(t + 1.95, t + dur + 0.9) };
    },

    sine(out, midi, t, vel, dur) {
      const f = mtof(midi), amp = gain(), lpf = filter('lowpass', 520, 0.5);
      const s = osc('sine', f, t), tr = osc('triangle', f, t), tg = gain(0.22);
      s.connect(lpf); tr.connect(tg); tg.connect(lpf); lpf.connect(amp); amp.connect(out);
      const p = amp.gain;
      p.setValueAtTime(0, t);
      p.linearRampToValueAtTime(0.42 * vel, t + 0.015);
      p.setTargetAtTime(0.25 * vel, t + 0.015, 0.35);
      p.setTargetAtTime(0, t + dur, 0.12);
      return { amp, src: [s, tr], end: t + dur + 0.8 };
    },
  };
}

import { mtof, inBand } from '../../../util/theory.js';

// Background pad: low chord root + upper tones (two slightly detuned oscillators each), slow LFO on the lowpass.
export function createPad(nodes, out, theory) {
  const { osc, gain, filter } = nodes;
  let voice = null, transpose = 0;

  const pad = {
    get sounding() { return !!voice; },
    setTranspose(n) { transpose = n; },

    setChord(chord, t) {
      pad.stop(t);
      const amp = gain(), lpf = filter('lowpass', 850, 0.3);
      const lfo = osc('sine', 0.06, t), lg = gain(180);
      lfo.connect(lg); lg.connect(lpf.frequency);
      lpf.connect(amp); amp.connect(out);
      const src = [lfo];

      const root = osc('sine', mtof(inBand(chord.root, 48, 59, theory) + transpose), t), rg = gain(0.09);
      root.connect(rg); rg.connect(lpf);
      src.push(root);
      for (const rel of chord.tones) {
        const hz = mtof(inBand(rel, 60, 71, theory) + transpose);
        for (const detune of [-7, 7]) {
          const o = osc('triangle', hz, t), g = gain(0.035);
          o.detune.value = detune;
          o.connect(g); g.connect(lpf);
          src.push(o);
        }
      }
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(1, t + 2.2);
      src.forEach((s) => s.start(t));
      voice = { amp, src };
    },

    stop(t) {
      if (!voice) return;
      const v = voice;
      voice = null;
      v.amp.gain.cancelScheduledValues(t);
      v.amp.gain.setTargetAtTime(0, t, 0.9);
      v.src.forEach((s) => s.stop(t + 6));
      v.src[0].onended = () => v.amp.disconnect();
    },
  };
  return pad;
}

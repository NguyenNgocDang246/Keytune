import { rand } from '../../util/math.js';

// Continuous background layers. Each: (scale) → { set(x, t, vol), stop(t) } with x = strength 0..1.
export function createBeds(ctx, out, noise, { filter }) {
  function loopNoise() {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.playbackRate.value = rand(0.9, 1.1);
    s.start(ctx.currentTime, rand(0, 5));
    return s;
  }

  function fader(scale) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(out);
    return {
      input: g,
      to(v, t, tc = 1.5) { g.gain.setTargetAtTime(v * scale, t, tc); },
      stop(t, sources) {
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, 0.8);
        sources.forEach((s) => s.stop(t + 5));
        sources[0].onended = () => g.disconnect();
      },
    };
  }

  return {
    // Light rain (bright hiss) is always there; heavy rain (darker roar) opens up as typing gets dense.
    rain(scale) {
      const light = fader(scale), s1 = loopNoise();
      const hp = filter('highpass', 350, 0.5), lp = filter('lowpass', 2500, 0.4);
      s1.connect(hp); hp.connect(lp); lp.connect(light.input);
      const heavy = fader(scale), s2 = loopNoise();
      const bp = filter('bandpass', 700, 0.5), lp2 = filter('lowpass', 2000, 0.5);
      s2.connect(bp); bp.connect(lp2); lp2.connect(heavy.input);
      return {
        set(x, t, vol) {
          const rainVol = vol.rain ?? 1;
          lp.frequency.setTargetAtTime(1600 + 2600 * x, t, 1.2);
          light.to((0.02 + 0.13 * x) * rainVol, t, 2);
          const h = Math.max(0, (x - 0.35) / 0.65);
          lp2.frequency.setTargetAtTime(1200 + 1400 * h, t, 1.5);
          heavy.to(0.4 * h ** 1.5 * (vol.heavy ?? 1) * rainVol, t, 2.5);
        },
        stop(t) { light.stop(t, [s1]); heavy.stop(t, [s2]); },
      };
    },
  };
}

import { mtof, scaleNotes } from '../../util/theory.js';
import { clamp, rand, randInt, pickWeighted } from '../../util/math.js';
import { createThunderStore } from './thunder.js';
import { createBirds } from './birds.js';

const SATURATION = (() => {
  const c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) c[i] = Math.tanh(2.2 * (i / 511.5 - 1)) / Math.tanh(2.2);
  return c;
})();

// Short scene sounds: play(name, t, v, level). Returns false if that sound is still cooling down.
export function createSounds(ctx, out, { burst, tone }, { filter }, theory) {
  const thunderStore = createThunderStore(ctx);
  const birds = createBirds(ctx, out);
  const dropNotes = scaleNotes(72, 84, theory);
  const cooldown = {};
  let lastDrop = null, transpose = 0;

  function resting(name, t, gapSec) {
    if (t < (cooldown[name] || 0)) return true;
    cooldown[name] = t + gapSec;
    return false;
  }

  const SOUNDS = {
    tick(t, v) {
      burst(t, { hz: rand(1200, 3800), q: 1.5, peak: 0.025 * v, tau: 0.004, pan: rand(-0.8, 0.8) });
    },

    // One kind each time: on leaves, into water (pitched, in the pentatonic key), on a roof, into a puddle.
    raindrop(t, v) {
      const pan = rand(-0.6, 0.6);
      switch (pickWeighted([45, 25, 15, 15])) {
        case 0:
          for (let i = 0, n = 2 + randInt(3); i < n; i++) {
            burst(t + rand(0, 0.06), { hz: rand(1500, 3500), q: 1.5, peak: 0.035 * v * rand(0.7, 1.2), tau: 0.004, pan: pan + rand(-0.2, 0.2) });
          }
          break;
        case 1: {
          const choices = dropNotes.filter((m) => m !== lastDrop);
          lastDrop = choices[randInt(choices.length)];
          const hz = mtof(lastDrop + transpose);
          tone(t, { hz: hz * 0.8, to: hz * 1.25, glide: 0.03, peak: 0.05 * v, tau: 0.05, att: 0.003, pan });
          break;
        }
        case 2:
          burst(t, { hz: rand(1100, 1700), q: 3, peak: 0.05 * v, tau: 0.01, att: 0.001, pan });
          break;
        default: {
          const hz = rand(300, 420);
          tone(t, { hz, to: hz * rand(0.55, 0.7), glide: 0.06, peak: 0.06 * v, tau: 0.06, att: 0.004, pan });
          burst(t, { hz: 1300, q: 0.8, peak: 0.02 * v, tau: 0.012, att: 0.002, pan });
        }
      }
    },

    // Heavier rain brings thunder closer: louder, brighter, sooner, with a crack.
    thunder(t, v, level) {
      if (resting('thunder', t, 12)) return false;
      const near = clamp(level * rand(0.7, 1.2), 0, 1);
      v *= 0.35 + 0.75 * near;
      const pan = rand(-0.4, 0.4);
      if (near > 0.5) {
        for (let i = 0, at = t; i < 6; i++, at += rand(0.02, 0.06)) {
          burst(at, { hz: rand(900, 2000), q: 0.7, peak: 0.07 * v * near * (1 - i * 0.12), tau: 0.03, att: 0.002, pan });
        }
      }
      const at = t + (near > 0.5 ? 0.08 : 0.3 + 0.8 * (1 - near));
      const s = ctx.createBufferSource();
      s.buffer = thunderStore.take(near > 0.5);
      const lp = filter('lowpass', 260 + 520 * near, 0.6);
      lp.frequency.setValueAtTime(260 + 520 * near, at);
      lp.frequency.exponentialRampToValueAtTime(180 + 120 * near, at + 6);
      const body = filter('peaking', 90, 0.9);
      body.gain.value = 5;
      const sat = ctx.createWaveShaper();
      sat.curve = SATURATION;
      const g = ctx.createGain();
      g.gain.value = 0.45 * v;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      s.connect(lp); lp.connect(body); body.connect(sat); sat.connect(g); g.connect(p); p.connect(out);
      s.start(at);
      s.onended = () => p.disconnect();
    },

    bird(t, v) {
      if (resting('bird', t, 1.5)) return false;
      birds.sing(t, v, rand(-0.7, 0.7));
    },

    leaf(t, v) {
      const pan = rand(-0.6, 0.6);
      burst(t, { hz: 2200, q: 0.6, peak: 0.06 * v, tau: 0.02, att: 0.003, pan });
      burst(t + 0.03, { hz: 1800, q: 0.6, peak: 0.035 * v, tau: 0.02, att: 0.003, pan });
    },
  };

  return {
    play: (name, t, v, level) => SOUNDS[name](t, v, level),
    prepareThunder: thunderStore.prepare,
    resetCooldown(name) { delete cooldown[name]; },
    setTranspose(n) { transpose = n; },
  };
}

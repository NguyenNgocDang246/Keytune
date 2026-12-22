import { createNodes, makeNoise } from '../../audio/nodes.js';
import { createVoiceKit } from '../../audio/voice-kit.js';
import { rand, pickWeighted } from '../../util/math.js';
import { createBeds } from './beds.js';
import { createSounds } from './sounds.js';

// mix = per-scene settings: { vol: {part: scale}, rate: {event: scale}, keys: {event: weight on key press} }
export function createScenes(ctx, out, nature, theory) {
  const noise = makeNoise(ctx, 6, 2);
  const nodes = createNodes(ctx);
  const BEDS = createBeds(ctx, out, noise, nodes);
  const sounds = createSounds(ctx, out, createVoiceKit(ctx, out, noise), nodes, theory);
  let current = null, beds = [], lastT = 0, level = 0, lastKeySound = null;

  function setScene(name, t) {
    if (name === current) return;
    beds.forEach((b) => b.stop(t));
    beds = [];
    current = name;
    if (!name) return;
    const scene = nature.presets[name];
    for (const [kind, scale] of Object.entries(scene.beds)) beds.push(BEDS[kind](scale));
    if (scene.auto.thunder) sounds.prepareThunder();
  }

  // Events within dt (approximately Poisson), scattered over the next ~120 ms.
  function playAuto(scene, now, dt, x, mix) {
    const link = scene.link || {};
    for (const [name, [base, perX, pow = 1]] of Object.entries(scene.auto)) {
      const vol = mix.vol[name] ?? mix.vol[link[name]] ?? 1, rate = mix.rate[name] ?? 1;
      if (vol <= 0) continue;
      for (let n = (base + perX * x ** pow) * rate * dt; n > 0; n--) {
        if (Math.random() < n) sounds.play(name, now + rand(0.03, 0.15), rand(0.6, 1) * vol, x);
      }
    }
  }

  return {
    setTranspose: sounds.setTranspose,

    // name = scene to run (null = fade out), x = strength 0..1.
    update(now, name, x, mix) {
      const dt = Math.min(0.2, Math.max(0, now - lastT));
      lastT = now;
      setScene(name, now);
      if (!name) return;
      level = x;
      beds.forEach((b) => b.set(x, now, mix.vol));
      playAuto(nature.presets[name], now, dt, x, mix);
    },

    // Each key picks a sound by mix.keys weights. A secondary sound never plays twice in a row.
    interact(t, vel, mix) {
      if (!current) return;
      const names = Object.keys(mix.keys).filter((k) => mix.keys[k] > 0 && (mix.vol[k] ?? 1) > 0);
      if (!names.length) return;
      const weights = names.map((k) => mix.keys[k]);
      const main = names[weights.indexOf(Math.max(...weights))];
      let kind = names[pickWeighted(weights)];
      if (kind === lastKeySound && kind !== main) kind = main;
      const play = (k) => sounds.play(k, t, vel * (mix.vol[k] ?? 1), level);
      if (play(kind) === false && kind !== main) {
        kind = main;
        play(kind);
      }
      lastKeySound = kind;
    },

    // Audition from the console, e.g. play('thunder', 1, 0.9).
    play(name, v = 1, lvl = level) {
      sounds.resetCooldown(name);
      sounds.play(name, ctx.currentTime + 0.02, v, lvl);
    },
  };
}

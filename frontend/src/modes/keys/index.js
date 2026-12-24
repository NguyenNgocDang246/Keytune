import { createKeySynth } from './key-synth.js';

// Every key sounds, evenly, like a real keyboard: no dropped keys, no velocity changes. Release plays on key up.
export function createKeysMode(config) {
  const keys = config.types.keys;
  let preset = keys.defaultPreset, synth = null, lastPressAt = -1;
  const current = () => keys.presets[preset];

  return {
    get preset() { return preset; },
    applyPreset(name) {
      preset = name;
      synth?.prewarm(current());
    },

    start(audio, transpose) {
      synth = createKeySynth(audio.ctx, audio.output.addBus(keys.sends, keys.gain));
      this.setTranspose(transpose);
    },

    setTranspose(n) {
      synth.setTranspose(n);
      synth.prewarm(current());
    },

    keyDown(t) {
      synth.press(t, current());
      lastPressAt = t;
    },

    keyUp(t, density) {
      const { maskMs, fastDuck } = keys.release;
      if (t - lastPressAt < maskMs / 1000) return;
      synth.release(t, current(), 1 - fastDuck * density);
    },
  };
}

import { createKeySynth } from './key-synth.js';

// Every key sounds, evenly, like a real keyboard: no dropped keys, no velocity changes. Release plays on key up.
export function createKeysMode(config) {
  const keys = config.types.keys;
  let preset = keys.defaultPreset, synth = null, intensity = null, lastPressAt = -1;
  const current = () => keys.presets[preset];

  return {
    get preset() { return preset; },
    applyPreset(name) {
      preset = name;
      synth?.prewarm(current());
    },

    start(audio, transpose) {
      intensity = audio.intensity;
      synth = createKeySynth(audio.ctx, audio.output.addBus(keys.bus.sends, keys.bus.gain));
      synth.setTranspose(transpose);
      synth.prewarm(current());
    },

    setTranspose(n) {
      synth.setTranspose(n);
      synth.prewarm(current());
    },

    keyDown(ev, now, canSound) {
      if (!canSound) return false;
      synth.press(now + config.keyLead, current());
      lastPressAt = now;
      return true;
    },

    keyUp(now) {
      const { maskMs, fastDuck } = keys.release;
      if (now - lastPressAt < maskMs / 1000) return;
      synth.release(now + config.keyLead, current(), 1 - fastDuck * intensity.level);
    },

    // Lowpass almost fully open, compressor off: rapid key clicks make it pump, so keys come out uneven.
    cutoff: () => keys.cutoff,
    compress: false,
  };
}

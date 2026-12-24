import { keys } from './keys.js';
import { pop } from './pop.js';

export const CONFIG = {
  defaultType: 'pop',
  types: { pop, keys },

  volume: { default: 70, min: 0, max: 100 },
  // Pitch in semitones. Each sound type follows it by its own pitchFollow (1 = fully).
  transpose: { default: -5, min: -12, max: 2 },
  brightness: { default: 4200, min: 2500, max: 5500 },

  // Typing density 0..1: each press adds perKey of the way to 1, then it decays with time constant tau (s).
  intensity: { perKey: 0.06, tau: 6 },
  // Sounds start this long after the key (s): playing exactly at ctx.currentTime clips the attack, as currentTime
  // has usually passed by the time it renders.
  keyLead: 0.01,

  output: {
    cutoff: 5500, q: 0.5, master: 0.8,
    compressor: { threshold: -18, knee: 12, ratio: 3, attack: 0.01, release: 0.25 },
    // Above this level (0..1) the soft clip limiter starts bending the signal.
    softClip: 0.6,
  },
  fx: { reverbSeconds: 2.8, reverbSend: 0.28, delaySend: 0.14, delayFeedback: 0.25, delaySeconds: 0.59, delayTone: 2000 },
};

// Settings shared by every preset. The presets themselves are data, in the sounds folder.
export const CONFIG = {
  defaultPreset: 'Bubbles',

  volume: { default: 70, min: 0, max: 100 },
  // Pitch in semitones. Each preset follows it by its own pitchFollow (1 = fully).
  transpose: { default: -5, min: -12, max: 2 },
  brightness: { default: 4200, min: 2500, max: 5500 },

  // Typing density 0..1: each press adds perKey of the way to 1, then it decays with time constant tau (s).
  intensity: { perKey: 0.06, tau: 6 },
  // Sounds start this long after the key (s): starting at ctx.currentTime clips the attack.
  keyLead: 0.01,

  output: {
    cutoff: 5500, q: 0.5, master: 0.8,
    compressor: { threshold: -18, knee: 12, ratio: 3, attack: 0.01, release: 0.25 },
    // Above this level (0..1) the soft clip limiter starts bending the signal.
    softClip: 0.6,
  },
  fx: { reverbSeconds: 2.8, reverbSend: 0.28, delaySend: 0.14, delayFeedback: 0.25, delaySeconds: 0.59, delayTone: 2000 },

  // Debug Listen: time between voices.
  listenGapSec: 1.3,
};

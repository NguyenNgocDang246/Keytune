import { music } from './music.js';
import { keys } from './keys.js';
import { nature } from './nature.js';

export const CONFIG = {
  defaultType: 'music',
  types: { music, keys, nature },

  theory: { tonicMidi: 60, scale: [0, 2, 4, 7, 9] },
  transpose: { default: -5, min: -12, max: 2 },
  brightness: { default: 4200, min: 2500, max: 5500, minRatio: 0.4 },

  intensity: {
    perKey: 0.06,
    tau: 6,
    settleSec: 8,
    settleLevel: music.layers.bass.off * 0.8,
    silenceSec: 30,
    fastSoftening: 0.45,
  },
  velocityJitter: 0.15,
  // Playing exactly at ctx.currentTime clips the attack (currentTime has usually passed by the time it renders).
  keyLead: 0.01,
  // Vietnamese IMEs rewrite text with a burst of synthetic keys: a key arriving within echoMs of the previous
  // one is still tracked but does not make another sound.
  echoMs: 12,

  output: { cutoff: 5500, q: 0.5, master: 0.8, volume: 0.49 },
  fx: { reverbSeconds: 2.8, reverbSend: 0.28, delaySend: 0.14, delayFeedback: 0.25, delayBeats: 0.75, delayBpm: 76, delayTone: 2000 },
  scheduler: { lookahead: 0.12, intervalMs: 25 },
};

import { mtof } from '../../../util/theory.js';
import { createNodes, makeNoise } from '../../../audio/nodes.js';
import { createStrings } from './strings.js';
import { createTimbres } from './timbres.js';
import { createBassVoices } from './bass.js';
import { createDrums } from './drums.js';
import { createPad } from './pad.js';
import { createVoicePool } from './voice-pool.js';

// buses: { lead, answer, comp, bass, drums, pad }. Transpose is applied here; everything upstream thinks in C.
export function createInstruments(ctx, buses, music, theory) {
  const nodes = createNodes(ctx);
  const noise = makeNoise(ctx, 2);
  const strings = createStrings(ctx);
  const timbres = createTimbres(ctx, nodes, strings, noise, music.attackMs / 1000);
  const bassVoices = createBassVoices(nodes, strings);
  const drums = createDrums(ctx, nodes, noise, buses.drums);
  const pad = createPad(nodes, buses.pad, theory);
  const pool = createVoicePool(ctx, music.maxVoices, () => (pad.sounding ? 1 : 0));
  let transpose = 0;

  return {
    drums,
    pad,

    playMelodic(timbre, bus, midi, t, vel, decayScale) {
      const m = midi + transpose;
      pool.play(t, () => timbres[timbre](buses[bus], mtof(m), t, vel, decayScale, m));
    },

    playBass(kind, midi, t, vel, dur) {
      pool.play(t, () => bassVoices[kind](buses.bass, midi + transpose, t, vel, dur));
    },

    // Pre-render plucked strings so the first key doesn't stutter.
    prewarm(kind, midis) {
      if (strings.has(kind)) midis.forEach((m) => strings.buffer(kind, m + transpose));
    },

    setTranspose(n) {
      transpose = n;
      pad.setTranspose(n);
    },
  };
}

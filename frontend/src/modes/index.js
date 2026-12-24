import { createKeysMode } from './keys/index.js';
import { createPopMode } from './pop/index.js';

// To add a sound type: write createXMode, add its config under config/, register it here.
// Its config also says how it uses the shared controls and master chain (the engine applies these):
//   pitchFollow        share of the Pitch setting it follows (1 = fully)
//   brightnessFollow   master lowpass = Brightness × this; 0 = Brightness unused, the lowpass stays at cutoff
//   compress           false = bypass the master compressor
//
// A mode provides:
//   preset, applyPreset(name)
//   start(audio, transpose)        audio = { ctx, output }
//   setTranspose(n)                n = semitones, already scaled by the type's pitchFollow
//   keyDown(t)                     t = when the sound starts
//   keyUp?(t, density)             density = typing density 0..1
//   debug?                         for the debug panel: { state?() → {label: text}, actions?: [{ label, run(), pressed?(), group? }] }
const FACTORIES = {
  pop: createPopMode,
  keys: createKeysMode,
};

export function createModes(config) {
  return Object.fromEntries(Object.entries(FACTORIES).map(([type, create]) => [type, create(config)]));
}

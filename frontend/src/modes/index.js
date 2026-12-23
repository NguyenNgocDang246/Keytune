import { createKeysMode } from './keys/index.js';
import { createPopMode } from './pop/index.js';

// To add a sound type: write createXMode, add its config under config/, register it here.
//
// A mode provides:
//   preset, applyPreset(name)
//   start(audio, transpose)        audio = { ctx, output, intensity }
//   setTranspose(n)
//   keyDown(ev, now, canSound)     returns true if it made a sound
//   keyUp?(now)
//   tick?(now, active)             called every 25 ms on every mode; active = currently selected
//   cutoff(now, hi, lo)            master lowpass cutoff while selected
//   compress?                      false = bypass the master compressor
//   status?()                      merged into engine.stats for the UI
//   leave?()                       called when switching to another type
//   debug?                         for the debug panel: { state?() → {label: text}, actions?: [{ label, run(), pressed?(), group? }] }
//                                  Notable events go to the panel's log with trace.emit(tag, text) (debug/trace.js).
const FACTORIES = {
  pop: createPopMode,
  keys: createKeysMode,
};

export function createModes(config) {
  return Object.fromEntries(Object.entries(FACTORIES).map(([type, create]) => [type, create(config)]));
}

import { CONFIG } from './config/index.js';
import { createModes } from './modes/index.js';
import { createEngine } from './engine/engine.js';
import { createSettings } from './settings.js';
import * as desktop from './desktop.js';
import { startUI } from './ui/ui.js';
import { startDebug } from './debug/index.js';

// The only place that knows every part: settings → sound engine and keyboard hook, hook signals → sound engine.
const settings = createSettings(CONFIG);
const engine = createEngine(CONFIG, createModes(CONFIG));
let applied = {}, hookFailed = false, typed = false;

async function setPower(on) {
  engine.setEnabled(on);
  engine.ensureAudio();
  const ok = await desktop.setPower(on);
  if (on === settings.get().enabled) hookFailed = on && !ok;
}

function apply(s) {
  for (const type of engine.types) {
    if (s.presets[type] !== applied.presets?.[type]) engine.applyPreset(type, s.presets[type]);
  }
  if (s.type !== applied.type) engine.setType(s.type);
  if (s.volume !== applied.volume) engine.setVolume((s.volume / CONFIG.volume.max) ** 2);
  if (s.transpose !== applied.transpose) engine.setTranspose(s.transpose);
  if (s.brightness !== applied.brightness) engine.setBrightness(s.brightness);
  if (s.enabled !== applied.enabled) setPower(s.enabled);
  applied = s;
}

settings.subscribe(apply);
apply(settings.get());

desktop.onPress(() => {
  typed = true;
  engine.press();
});
desktop.onRelease(() => engine.release());
desktop.onPowerToggle(() => settings.set({ enabled: !settings.get().enabled }));

startUI({
  config: CONFIG,
  settings,
  onGesture: () => engine.ensureAudio(),
  status: () => ({ density: engine.intensity, audioBlocked: engine.audioState === 'suspended', hookFailed, typed }),
});

startDebug(engine);

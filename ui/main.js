import { CONFIG } from '/engine/config.js';
import { createEngine, parsePresets } from '/engine/index.js';
import { createSettings } from './settings.js';
import * as desktop from './desktop.js';
import { startUI } from './ui.js';
import { startDebug } from './debug/index.js';

// The only place that knows every part: settings → sound engine and keyboard hook, hook signals → sound engine,
// sounds folder → sound engine.
const engine = createEngine(CONFIG);
let presets = {}, presetErrors = [];

async function loadPresets() {
  const files = await desktop.loadPresets();
  const parsed = parsePresets(files.presets);
  if (parsed.errors.length) desktop.reportPresetErrors(parsed.errors);
  presets = parsed.presets;
  presetErrors = [...files.errors, ...parsed.errors];
  engine.setPresets(presets);
}

// Loaded before the first key can arrive: the hook is only installed by apply() below.
await loadPresets();
const settings = createSettings(CONFIG, Object.keys(presets));
let applied = {}, hookFailed = false, typed = false;

async function setPower(on) {
  engine.setEnabled(on);
  engine.ensureAudio();
  const ok = await desktop.setPower(on);
  if (on === settings.get().enabled) hookFailed = on && !ok;
}

function apply(s) {
  if (s.preset !== applied.preset) engine.setPreset(s.preset);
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

const ui = startUI({
  config: CONFIG,
  settings,
  presets: () => presets,
  onGesture: () => engine.ensureAudio(),
  onReload: async () => {
    await loadPresets();
    settings.revalidate(Object.keys(presets));
    // The selected preset may have kept its name but changed: hand the new one to the engine.
    engine.setPreset(settings.get().preset);
    ui.refresh();
  },
  status: () => ({
    density: engine.intensity, audioBlocked: engine.audioState === 'suspended', hookFailed, typed,
    noPresets: !Object.keys(presets).length, presetErrors,
  }),
});

startDebug(engine);

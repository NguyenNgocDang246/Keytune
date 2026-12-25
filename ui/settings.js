const KEY = 'keytune.settings.v1';

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// The user's settings, kept between launches. Loading only keeps values that are still valid, since presets
// come and go with the sounds folder. subscribe(fn) runs fn(state) on each change.
export function createSettings(config, presetNames) {
  let state = load(config, presetNames);
  const listeners = [];

  const api = {
    get: () => state,
    set(patch) {
      if (Object.entries(patch).every(([k, v]) => state[k] === v)) return;
      state = { ...state, ...patch };
      save(state);
      listeners.forEach((fn) => fn(state));
    },
    subscribe: (fn) => listeners.push(fn),
    // After the presets were reloaded: a preset that is gone falls back like on load.
    revalidate(names) {
      presetNames = names;
      if (!names.includes(state.preset)) api.set({ preset: fallbackPreset(config, names) });
    },
  };
  return api;
}

// The default preset, or the first one if the user removed it.
const fallbackPreset = (config, names) => (names.includes(config.defaultPreset) ? config.defaultPreset : names[0] ?? null);

function load(config, presetNames) {
  const saved = read() ?? {};
  const number = (v, { min, max, default: fallback }) => (Number.isFinite(v) ? clamp(v, min, max) : fallback);
  return {
    enabled: saved.enabled !== false,
    preset: presetNames.includes(saved.preset) ? saved.preset : fallbackPreset(config, presetNames),
    volume: number(saved.volume, config.volume),
    transpose: Math.round(number(saved.transpose, config.transpose)),
    brightness: number(saved.brightness, config.brightness),
  };
}

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* storage full or unavailable: settings just won't persist */ }
}

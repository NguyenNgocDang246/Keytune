import { clamp } from './util/math.js';

const KEY = 'keytune.settings.v1';

// The user's settings, kept between launches. Loading only keeps values that are still valid,
// since presets and types may have been renamed or removed. subscribe(fn) runs fn(state) on each change.
export function createSettings(config) {
  let state = load(config);
  const listeners = [];

  return {
    get: () => state,
    set(patch) {
      if (Object.entries(patch).every(([k, v]) => state[k] === v)) return;
      state = { ...state, ...patch };
      save(state);
      listeners.forEach((fn) => fn(state));
    },
    subscribe: (fn) => listeners.push(fn),
  };
}

function load(config) {
  const { types } = config;
  const saved = read() ?? {};
  const number = (v, { min, max, default: fallback }) => (Number.isFinite(v) ? clamp(v, min, max) : fallback);
  return {
    enabled: saved.enabled !== false,
    type: types[saved.type] ? saved.type : config.defaultType,
    presets: Object.fromEntries(Object.entries(types).map(([type, t]) => {
      const name = saved.presets?.[type];
      return [type, t.presets[name] ? name : t.defaultPreset];
    })),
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

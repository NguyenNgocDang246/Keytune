// Preset tooltip.
export function presetTitle(config, type, name) {
  return config.types[type].presets[name].hint ?? '';
}

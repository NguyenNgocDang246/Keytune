const INSTRUMENTS = {
  kalimba: 'Kalimba', marimba: 'Marimba', vibraphone: 'Vibraphone', felt: 'Felt piano',
  handpan: 'Handpan', rhodes: 'Rhodes', harp: 'Harp', nylon: 'Nylon guitar',
  sine: 'Soft sine', upright: 'Upright bass',
  soft: 'Soft', lofi: 'Lofi', minimal: 'Minimal',
};

const ROLES = [['lead', 'Lead'], ['answer', 'Answer'], ['comp', 'Chords'], ['bass', 'Bass'], ['drums', 'Drums']];

// Preset tooltip. Music presets show the lineup, e.g. "Lead Felt piano · Answer Vibraphone · …"
export function presetTitle(config, type, name) {
  const preset = config.types[type].presets[name];
  if (preset.hint) return preset.hint;
  if (type !== 'music') return '';
  return ROLES.map(([role, label]) => `${label} ${preset[role] ? INSTRUMENTS[preset[role]] : 'none'}`).join(' · ');
}

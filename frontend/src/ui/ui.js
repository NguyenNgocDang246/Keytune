import { NOTE_NAMES, pitchClass } from '../util/theory.js';
import { presetTitle } from './labels.js';
import { loadSettings, saveSettings } from './settings.js';

const $ = (id) => document.getElementById(id);

export function startUI(engine, config, keyStream, sources) {
  const music = engine.modes.music;
  const hint = $('hint'), volume = $('volume');
  const powerButton = $('power'), padButton = $('padToggle');
  const typesEl = $('types'), presetsEl = $('presets');
  const { desktop } = sources;
  let ready = false, typed = false, presetsBuiltFor = null;

  const HINTS = {
    off: 'Off: not listening to keys, no sound.',
    // Desktop keys come from Go, not from a gesture in the page, so the WebView may block audio until the first click.
    blocked: 'Click this window once to turn the sound on.',
    noHook: "Couldn't listen system-wide: only keys typed while this window is focused are heard.",
    start: desktop ? 'Type in any app to hear it.' : 'Type anywhere on this page. Sound starts with your first key.',
  };

  function currentHint() {
    if (!engine.enabled) return HINTS.off;
    if (desktop && engine.audioState === 'suspended') return HINTS.blocked;
    if (desktop && !sources.systemWide) return HINTS.noHook;
    return typed ? '' : HINTS.start;
  }

  keyStream.onKey(() => { typed = true; });
  document.addEventListener('pointerdown', () => engine.ensureAudio());
  // Keys are heard on the whole page, so a clicked button must not keep focus: Space would press it again.
  document.addEventListener('pointerup', (e) => {
    if (!e.target.closest('input')) document.activeElement?.blur();
  });

  function save() {
    if (!ready) return;
    saveSettings({
      enabled: engine.enabled,
      type: engine.type,
      presets: Object.fromEntries(engine.types.map((t) => [t, engine.presetFor(t)])),
      volume: +volume.value,
      transpose: engine.transpose,
      brightness: engine.brightness,
      pad: music.padEnabled,
    });
  }

  // Presets may have been renamed or removed since: only restore ones that still exist.
  function restore() {
    const d = loadSettings() ?? {};
    for (const type of engine.types) {
      const name = d.presets?.[type];
      if (config.types[type].presets[name]) engine.applyPreset(name, type);
    }
    engine.setType(config.types[d.type] ? d.type : config.defaultType);
    if (Number.isFinite(d.volume)) volume.value = d.volume;
    if (Number.isFinite(d.transpose)) engine.setTranspose(d.transpose);
    if (Number.isFinite(d.brightness)) engine.setBrightness(d.brightness);
    if (typeof d.pad === 'boolean') music.setPadEnabled(d.pad);
    setPower(d.enabled !== false);
  }

  function setPower(on) {
    engine.setEnabled(on);
    sources.setListening(on);
    powerButton.setAttribute('aria-pressed', String(on));
    powerButton.textContent = on ? 'On' : 'Off';
    powerButton.title = on ? 'Turn off: stop listening to keys and mute' : 'Turn back on';
    document.body.classList.toggle('off', !on);
    save();
  }

  function fillChips(el, names, label, pick, title) {
    el.replaceChildren();
    for (const name of names) {
      const b = document.createElement('button');
      b.textContent = label(name);
      b.dataset.name = name;
      if (title) b.title = title(name);
      b.addEventListener('click', () => { pick(name); render(); });
      el.appendChild(b);
    }
  }

  function buildPresets() {
    const type = engine.type;
    if (presetsBuiltFor === type) return;
    presetsBuiltFor = type;
    const presets = config.types[type].presets;
    fillChips(presetsEl, Object.keys(presets), (n) => presets[n].label, (n) => engine.applyPreset(n), (n) => presetTitle(config, type, n));
  }

  function markPressed(el, current) {
    for (const b of el.children) b.setAttribute('aria-pressed', String(b.dataset.name === current));
  }

  function render() {
    buildPresets();
    markPressed(typesEl, engine.type);
    markPressed(presetsEl, engine.preset);
    for (const el of document.querySelectorAll('[data-only]')) el.hidden = el.dataset.only !== engine.type;
    for (const el of document.querySelectorAll('[data-not]')) el.hidden = el.dataset.not === engine.type;
    save();
  }

  function showPad() {
    padButton.setAttribute('aria-pressed', String(music.padEnabled));
    padButton.textContent = 'Pad: ' + (music.padEnabled ? 'on' : 'off');
  }

  function bindSlider(id, { min, max, value }, set, show) {
    const el = $(id), out = $(id + 'Val');
    Object.assign(el, { min, max, value });
    const update = () => { set(+el.value); out.textContent = show(+el.value); };
    el.addEventListener('input', () => { update(); save(); });
    update();
  }

  function showStatus() {
    const text = currentHint();
    if (hint.textContent !== text) hint.textContent = text;
    if (!engine.started) return;
    const { intensity, layers } = engine.enabled ? engine.stats : { intensity: 0, layers: {} };
    $('intensityFill').style.width = (intensity * 100).toFixed(1) + '%';
    for (const li of $('layers').children) li.classList.toggle('on', !!layers[li.dataset.layer]);
  }

  const applyVolume = () => engine.setVolume((volume.value / 100) ** 2);
  const keyName = (n) => `key of ${NOTE_NAMES[pitchClass(config.theory.tonicMidi + n)]} (${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)})`;

  fillChips(typesEl, engine.types, (t) => config.types[t].label, (t) => engine.setType(t));
  // The click is a page gesture, so audio can start here even before the first key.
  powerButton.addEventListener('click', () => { setPower(!engine.enabled); engine.ensureAudio(); });
  sources.onToggleRequest(() => setPower(!engine.enabled));
  padButton.addEventListener('click', () => { music.setPadEnabled(!music.padEnabled); showPad(); save(); });
  volume.addEventListener('input', () => { applyVolume(); save(); });

  restore();
  applyVolume();
  showPad();
  bindSlider('transpose', { ...config.transpose, value: engine.transpose }, (n) => engine.setTranspose(n), keyName);
  bindSlider('brightness', { ...config.brightness, value: engine.brightness }, (hz) => engine.setBrightness(hz),
    (hz) => `${(hz / 1000).toFixed(1)} kHz`);
  ready = true;
  render();
  showStatus();
  setInterval(showStatus, 80);
}

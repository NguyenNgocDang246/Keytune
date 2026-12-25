import { NOTE_NAMES, pitchClass } from '/engine/index.js';

const $ = (id) => document.getElementById(id);

const HINTS = {
  off: 'Off: not listening to keys, no sound.',
  // The WebView may block audio until the window is clicked once.
  blocked: 'Click this window once to turn the sound on.',
  noHook: "Couldn't listen to the keyboard. Turn Keytune off and on again to retry.",
  noPresets: 'No usable preset in the sounds folder next to Keytune. Fix or add one, then Reload.',
  presetErrors: (errors) => `Sounds folder: ${errors.join('; ')}`,
  start: 'Type in any app to hear it.',
};

// status() → { density, audioBlocked, hookFailed, typed, noPresets, presetErrors }.
// presets() → { name: preset }. onGesture: a click in the page (lets audio start). onReload: the Reload button.
export function startUI({ config, settings, presets, status, onGesture, onReload }) {
  const hint = $('hint'), powerButton = $('power'), presetsEl = $('presets'), reloadButton = $('reload');
  const sliders = {
    volume: { el: $('volume'), out: $('volumeVal'), show: String },
    transpose: { el: $('transpose'), out: $('transposeVal'), show: pitchName },
    brightness: { el: $('brightness'), out: $('brightnessVal'), show: (hz) => `${(hz / 1000).toFixed(1)} kHz` },
  };

  // The key name only makes sense for a preset with a scale that follows Pitch fully.
  function pitchName(n, preset) {
    const shift = `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;
    const { theory, pitchFollow } = preset ?? {};
    return theory && pitchFollow === 1 ? `key of ${NOTE_NAMES[pitchClass(theory.tonicMidi + n)]} (${shift})` : shift;
  }

  function fillPresets() {
    const map = presets();
    presetsEl.replaceChildren(...Object.keys(map).map((name) => {
      const b = document.createElement('button');
      b.textContent = name;
      b.dataset.name = name;
      b.title = map[name].hint ?? '';
      b.addEventListener('click', () => settings.set({ preset: name }));
      return b;
    }));
  }

  function render(s) {
    powerButton.setAttribute('aria-pressed', String(s.enabled));
    powerButton.textContent = s.enabled ? 'On' : 'Off';
    powerButton.title = s.enabled ? 'Turn off: stop listening to keys and mute' : 'Turn back on';
    document.body.classList.toggle('off', !s.enabled);

    for (const b of presetsEl.children) b.setAttribute('aria-pressed', String(b.dataset.name === s.preset));
    const preset = presets()[s.preset];
    $('brightnessRow').hidden = !preset?.brightnessFollow;

    for (const [name, { el, out, show }] of Object.entries(sliders)) {
      el.value = s[name];
      if (out) out.textContent = show(s[name], preset);
    }
  }

  function showStatus() {
    const s = status(), on = settings.get().enabled;
    let text = '';
    if (!on) text = HINTS.off;
    else if (s.audioBlocked) text = HINTS.blocked;
    else if (s.hookFailed) text = HINTS.noHook;
    else if (s.noPresets) text = HINTS.noPresets;
    else if (s.presetErrors.length) text = HINTS.presetErrors(s.presetErrors);
    else if (!s.typed) text = HINTS.start;
    if (hint.textContent !== text) hint.textContent = text;
    $('intensityFill').style.width = ((on ? s.density : 0) * 100).toFixed(1) + '%';
  }

  for (const [name, { el }] of Object.entries(sliders)) {
    Object.assign(el, { min: config[name].min, max: config[name].max });
    el.addEventListener('input', () => settings.set({ [name]: +el.value }));
  }
  powerButton.addEventListener('click', () => settings.set({ enabled: !settings.get().enabled }));
  reloadButton.addEventListener('click', async () => {
    reloadButton.disabled = true;
    try {
      await onReload();
    } finally {
      reloadButton.disabled = false;
    }
  });
  document.addEventListener('pointerdown', onGesture);
  // Space must not press the last clicked button again.
  document.addEventListener('pointerup', (e) => {
    if (!e.target.closest('input')) document.activeElement?.blur();
  });

  settings.subscribe(render);
  fillPresets();
  render(settings.get());
  showStatus();
  setInterval(showStatus, 80);

  return {
    // The presets changed (Reload).
    refresh() {
      fillPresets();
      render(settings.get());
    },
  };
}

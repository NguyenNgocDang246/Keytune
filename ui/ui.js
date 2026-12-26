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
  const volume = $('volume');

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
    volume.value = s.volume;
    $('volumeVal').textContent = s.volume;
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

  Object.assign(volume, { min: config.volume.min, max: config.volume.max });
  volume.addEventListener('input', () => settings.set({ volume: +volume.value }));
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

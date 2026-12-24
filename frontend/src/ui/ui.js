import { NOTE_NAMES, pitchClass } from '../util/theory.js';

const $ = (id) => document.getElementById(id);

const HINTS = {
  off: 'Off: not listening to keys, no sound.',
  // The WebView may block audio until the window is clicked once.
  blocked: 'Click this window once to turn the sound on.',
  noHook: "Couldn't listen to the keyboard. Turn Keytune off and on again to retry.",
  start: 'Type in any app to hear it.',
};

// The window: edits settings and shows status. It knows neither the sound engine nor the keyboard hook.
// status() → { density, audioBlocked, hookFailed, typed }. onGesture: a click in the page (lets audio start).
export function startUI({ config, settings, status, onGesture }) {
  const hint = $('hint'), powerButton = $('power'), typesEl = $('types'), presetsEl = $('presets');
  const sliders = {
    volume: { el: $('volume') },
    transpose: { el: $('transpose'), out: $('transposeVal'), show: pitchName },
    brightness: { el: $('brightness'), out: $('brightnessVal'), show: (hz) => `${(hz / 1000).toFixed(1)} kHz` },
  };
  let presetsFor = null;

  // The key name only makes sense for a type with a scale that follows Pitch fully.
  function pitchName(n, type) {
    const { theory, pitchFollow } = config.types[type];
    const shift = `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;
    return theory && pitchFollow === 1 ? `key of ${NOTE_NAMES[pitchClass(theory.tonicMidi + n)]} (${shift})` : shift;
  }

  function fillChips(el, names, label, pick, title) {
    el.replaceChildren(...names.map((name) => {
      const b = document.createElement('button');
      b.textContent = label(name);
      b.dataset.name = name;
      if (title) b.title = title(name);
      b.addEventListener('click', () => pick(name));
      return b;
    }));
  }

  function markPressed(el, current) {
    for (const b of el.children) b.setAttribute('aria-pressed', String(b.dataset.name === current));
  }

  function render(s) {
    powerButton.setAttribute('aria-pressed', String(s.enabled));
    powerButton.textContent = s.enabled ? 'On' : 'Off';
    powerButton.title = s.enabled ? 'Turn off: stop listening to keys and mute' : 'Turn back on';
    document.body.classList.toggle('off', !s.enabled);

    if (presetsFor !== s.type) {
      presetsFor = s.type;
      const { presets } = config.types[s.type];
      fillChips(presetsEl, Object.keys(presets), (n) => presets[n].label,
        (n) => settings.set({ presets: { ...settings.get().presets, [s.type]: n } }), (n) => presets[n].hint ?? '');
    }
    markPressed(typesEl, s.type);
    markPressed(presetsEl, s.presets[s.type]);
    $('brightnessRow').hidden = !config.types[s.type].brightnessFollow;

    for (const [name, { el, out, show }] of Object.entries(sliders)) {
      el.value = s[name];
      if (out) out.textContent = show(s[name], s.type);
    }
  }

  function showStatus() {
    const s = status(), on = settings.get().enabled;
    let text = '';
    if (!on) text = HINTS.off;
    else if (s.audioBlocked) text = HINTS.blocked;
    else if (s.hookFailed) text = HINTS.noHook;
    else if (!s.typed) text = HINTS.start;
    if (hint.textContent !== text) hint.textContent = text;
    $('intensityFill').style.width = ((on ? s.density : 0) * 100).toFixed(1) + '%';
  }

  fillChips(typesEl, Object.keys(config.types), (t) => config.types[t].label, (type) => settings.set({ type }));
  for (const [name, { el }] of Object.entries(sliders)) {
    Object.assign(el, { min: config[name].min, max: config[name].max });
    el.addEventListener('input', () => settings.set({ [name]: +el.value }));
  }
  powerButton.addEventListener('click', () => settings.set({ enabled: !settings.get().enabled }));
  document.addEventListener('pointerdown', onGesture);
  // Space must not press the last clicked button again.
  document.addEventListener('pointerup', (e) => {
    if (!e.target.closest('input')) document.activeElement?.blur();
  });

  settings.subscribe(render);
  render(settings.get());
  showStatus();
  setInterval(showStatus, 80);
}

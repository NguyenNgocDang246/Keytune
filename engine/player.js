import { scaleNotes, noteName } from './util/theory.js';
import { pickWeightedExcept } from './util/math.js';
import { createRenderer } from './render.js';
import { createTakes } from './takes.js';
import { DEFAULT_TAIL } from './presets.js';

// Plays the selected preset (see presets.js): one voice per press, its release on the matching key release.
export function createPlayer({ listenGapSec }) {
  let presets = {}, preset = null, transpose = 0;
  let audio = null, takes = null;
  const renderers = new Map(), buses = new Map(), scales = new Map();
  let lastVoice = null, lastNote = -1, pressed = null, pressedMidi = null, lastPressAt = -1, last = '';
  const active = [];

  const shift = (p) => transpose * p.pitchFollow;

  function renderer(tail = DEFAULT_TAIL) {
    if (!renderers.has(tail)) renderers.set(tail, createRenderer(audio.ctx, tail));
    return renderers.get(tail);
  }

  function bus(p) {
    const sig = JSON.stringify([p.sends, p.gain]);
    let b = buses.get(p.name);
    if (b?.sig !== sig) {
      b?.node.disconnect();
      b = { sig, node: audio.output.addBus(p.sends, p.gain) };
      buses.set(p.name, b);
    }
    return b.node;
  }

  // Room above and below the register for chords and arps built up from a note.
  function scale(p) {
    if (!scales.has(p.name)) {
      const [lo, hi] = p.theory.register;
      scales.set(p.name, { notes: scaleNotes(lo, hi, p.theory), wide: scaleNotes(lo - 24, hi + 24, p.theory) });
    }
    return scales.get(p.name);
  }

  function pickNote(p) {
    const { notes } = scale(p);
    let i;
    do i = Math.floor(Math.random() * notes.length); while (i === lastNote && notes.length > 1);
    lastNote = i;
    return notes[i];
  }

  function pitchFor(p, voice, midi) {
    const n = shift(p);
    const k = voice.followPitch === false ? 1 : Math.pow(2, n / 12);
    if (midi === null) return { midi: null, up: null, k };
    const { wide } = scale(p), base = wide.indexOf(midi);
    const up = (step) => wide[Math.min(Math.max(base + step, 0), wide.length - 1)] + n;
    return { midi: midi + n, up, k };
  }

  const takeKey = (p, voice, kind, midi) => `${p.name}|${voice.name}|${kind}|${shift(p)}|${midi}`;

  // → { amp, end }: a pre-rendered take when one is ready, else the sound built live.
  function sound(p, voice, kind, t, midi, level = 1) {
    const recipe = voice[kind], pitch = pitchFor(p, voice, midi);
    const out = level === 1 ? bus(p) : gainTo(bus(p), level);
    const v = (p.evenTakes && takes.play(takeKey(p, voice, kind, midi), kind, recipe, p.tail, pitch, out, t))
      || renderer(p.tail).play(recipe, out, t, pitch);
    if (level !== 1) disconnectAt(out, v.end);
    return v;
  }

  function gainTo(out, value) {
    const g = audio.ctx.createGain();
    g.gain.value = value;
    g.connect(out);
    return g;
  }

  const disconnectAt = (node, end) => setTimeout(() => node.disconnect(), (end - audio.ctx.currentTime) * 1000 + 100);

  function track(v, t, p) {
    while (active.length && active[0].end <= t) active.shift();
    active.push(v);
    if (p.maxVoices && active.length > p.maxVoices) active.shift().amp.gain.setTargetAtTime(0, t, 0.02);
  }

  function prewarm() {
    if (!audio || !preset?.evenTakes) return;
    for (const voice of preset.voices) {
      for (const kind of ['press', 'release']) {
        if (voice[kind]) takes.prewarm(takeKey(preset, voice, kind, null), voice[kind], preset.tail, pitchFor(preset, voice, null));
      }
    }
  }

  function press(t, voice = null, midi = undefined) {
    const p = preset;
    if (!p || !audio) return;
    voice ??= pickWeightedExcept(p.voices, (v) => v.weight, lastVoice);
    lastVoice = voice;
    if (midi === undefined) midi = p.theory ? pickNote(p) : null;
    track(sound(p, voice, 'press', t, midi), t, p);
    pressed = voice;
    pressedMidi = midi;
    lastPressAt = t;
    last = midi === null ? voice.name : `${voice.name} ${noteName(midi)}`;
  }

  function release(t, density) {
    const p = preset;
    if (!p || !audio || !pressed?.release) return;
    let level = 1;
    if (p.release) {
      if (t - lastPressAt < p.release.maskMs / 1000) return;
      level = 1 - p.release.fastDuck * density;
    }
    track(sound(p, pressed, 'release', t, pressedMidi, level), t, p);
  }

  // Debug: hear each voice of the preset alone, from the middle of the register.
  const listenCache = {};
  let listening = null, timers = [];

  function stopListening() {
    timers.forEach(clearTimeout);
    timers = [];
    listening = null;
  }

  function listen(names) {
    stopListening();
    if (!audio || !preset) return;
    const p = preset;
    names.forEach((name, i) => timers.push(setTimeout(() => {
      const voice = p.voices.find((v) => v.name === name);
      if (!voice || p !== preset) return;
      listening = name;
      const t = audio.ctx.currentTime + 0.03;
      press(t, voice, p.theory ? scale(p).notes[Math.floor(scale(p).notes.length / 2)] : null);
      if (voice.release) timers.push(setTimeout(() => release(audio.ctx.currentTime + 0.03, 0), 150));
    }, i * listenGapSec * 1000)));
    timers.push(setTimeout(stopListening, names.length * listenGapSec * 1000));
  }

  function listenActions() {
    if (!preset) return [];
    if (!listenCache[preset.name]) {
      const names = preset.voices.map((v) => v.name);
      listenCache[preset.name] = [
        { group: 'Listen', label: 'All', run: () => listen(names) },
        ...names.map((name) => ({ group: 'Listen', label: name, pressed: () => listening === name, run: () => listen([name]) })),
        { group: 'Listen', label: 'Stop', run: stopListening },
      ];
    }
    return listenCache[preset.name];
  }

  return {
    get preset() { return preset; },

    // Takes and scales are rebuilt when next used; a bus only when its sends or gain changed.
    setPresets(map) {
      presets = map;
      takes?.forget('');
      scales.clear();
      for (const key of Object.keys(listenCache)) delete listenCache[key];
      for (const [name, b] of buses) {
        if (!presets[name]) {
          b.node.disconnect();
          buses.delete(name);
        }
      }
      stopListening();
      preset = preset && presets[preset.name] ? presets[preset.name] : null;
      lastVoice = pressed = null;
      prewarm();
    },
    // A key held across the switch gets no release: its voice belongs to the old preset.
    setPreset(name) {
      preset = presets[name] ?? null;
      lastVoice = pressed = null;
      prewarm();
    },
    start(a) {
      audio = a;
      takes = createTakes(a.ctx);
      prewarm();
    },
    setTranspose(n) {
      transpose = n;
      prewarm();
    },
    press,
    release,

    debug: {
      state: () => audio && {
        Last: last || '–',
        Sounding: String(active.filter((v) => v.end > audio.ctx.currentTime).length),
      },
      get actions() { return listenActions(); },
    },
  };
}

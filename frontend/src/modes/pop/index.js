import { createPopVoices } from './voices.js';
import { makeNoise } from '../../audio/nodes.js';
import { scaleNotes, noteName } from '../../util/theory.js';
import { pickWeighted } from '../../util/math.js';
import { trace } from '../../debug/trace.js';

// Every key fires a random one-shot from the bank (the preset). Pitched ones stay on the pentatonic scale, so any
// mix of them is consonant.
export function createPopMode(config) {
  const pop = config.types.pop, { theory } = config;
  const [lo, hi] = pop.register;
  const notes = scaleNotes(lo, hi, theory);
  // Room above and below for chords and arps built up from a note.
  const wide = scaleNotes(lo - 24, hi + 24, theory);
  let preset = pop.defaultPreset, transpose = 0;
  let ctx = null, voices = null, buses = null, intensity = null;
  let lastVoice = null, lastNote = -1, last = '';
  const active = [];

  const bank = () => pop.presets[preset];

  function pickVoice(level) {
    const list = bank().voices.filter((v) => v.voice !== lastVoice);
    const weights = list.map((v) => v.weight * (v.size >= 3 ? 1 - pop.bigFade * level : 1));
    lastVoice = list[pickWeighted(weights)].voice;
    return lastVoice;
  }

  function pickNote() {
    let i;
    do i = Math.floor(Math.random() * notes.length); while (i === lastNote);
    lastNote = i;
    return notes[i];
  }

  function play(name, t, midi, vel, decay) {
    const base = wide.indexOf(midi);
    const n = { midi: midi + transpose, vel, decay, up: (k) => wide[base + k] + transpose };
    const voice = voices[name](buses[preset], t, n);
    while (active.length && active[0].end <= t) active.shift();
    active.push(voice);
    if (active.length > pop.maxVoices) active.shift().amp.gain.setTargetAtTime(0, t, 0.02);
    last = `${name} ${noteName(midi)}`;
  }

  // Debug: hear each voice of the bank alone, from the middle of the register.
  const listenCache = {};
  let listening = null, timers = [];

  function stopListening() {
    timers.forEach(clearTimeout);
    timers = [];
    listening = null;
  }

  function listen(names) {
    stopListening();
    if (!voices) return;
    names.forEach((name, i) => timers.push(setTimeout(() => {
      listening = name;
      play(name, ctx.currentTime + 0.03, notes[Math.floor(notes.length / 2)], 0.9, 1);
      trace.emit('listen', name);
    }, i * pop.listenGapSec * 1000)));
    timers.push(setTimeout(stopListening, names.length * pop.listenGapSec * 1000));
  }

  function listenActions() {
    if (!listenCache[preset]) {
      const names = bank().voices.map((v) => v.voice);
      listenCache[preset] = [
        { group: 'Listen', label: 'All', run: () => listen(names) },
        ...names.map((name) => ({ group: 'Listen', label: name, pressed: () => listening === name, run: () => listen([name]) })),
        { group: 'Listen', label: 'Stop', run: stopListening },
      ];
    }
    return listenCache[preset];
  }

  return {
    get preset() { return preset; },
    applyPreset(name) {
      preset = name;
      lastVoice = null;
    },

    start(audio, n) {
      ctx = audio.ctx;
      intensity = audio.intensity;
      voices = createPopVoices(ctx, makeNoise(ctx, 3));
      buses = Object.fromEntries(Object.entries(pop.presets).map(([name, p]) => [name, audio.output.addBus(p.sends, pop.busGain)]));
      transpose = n;
    },

    setTranspose(n) { transpose = n; },

    keyDown(ev, now, canSound) {
      if (!canSound) return false;
      const level = intensity.level;
      play(pickVoice(level), now + config.keyLead, pickNote(), 1 - pop.denseSoftening * level, 1 - pop.denseShortening * level);
      return true;
    },

    cutoff: (now, hi) => hi * pop.brightnessScale,

    debug: {
      state: () => voices && {
        Bank: bank().label,
        Last: last || '–',
        Sounding: String(active.filter((v) => v.end > ctx.currentTime).length),
      },
      get actions() { return listenActions(); },
    },
  };
}

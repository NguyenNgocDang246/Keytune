import { createPopVoices } from './voices.js';
import { scaleNotes, noteName } from '../../util/theory.js';
import { pickWeighted } from '../../util/math.js';

// Every key fires a random one-shot from the bank (the preset). Pitched ones stay on the scale, so any mix of them
// is consonant.
export function createPopMode(config) {
  const pop = config.types.pop, { theory } = pop;
  const [lo, hi] = pop.register;
  const notes = scaleNotes(lo, hi, theory);
  // Room above and below for chords and arps built up from a note.
  const wide = scaleNotes(lo - 24, hi + 24, theory);
  let preset = pop.defaultPreset, transpose = 0;
  let ctx = null, voices = null, buses = null;
  let lastVoice = null, lastNote = -1, last = '';
  const active = [];

  const bank = () => pop.presets[preset];

  function pickVoice() {
    const list = bank().voices.filter((v) => v.voice !== lastVoice);
    lastVoice = list[pickWeighted(list.map((v) => v.weight))].voice;
    return lastVoice;
  }

  function pickNote() {
    let i;
    do i = Math.floor(Math.random() * notes.length); while (i === lastNote);
    lastNote = i;
    return notes[i];
  }

  function play(name, t, midi) {
    const base = wide.indexOf(midi);
    const n = { midi: midi + transpose, up: (k) => wide[base + k] + transpose };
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
      play(name, ctx.currentTime + 0.03, notes[Math.floor(notes.length / 2)]);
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
      voices = createPopVoices(ctx);
      buses = Object.fromEntries(Object.entries(pop.presets).map(([name, p]) => [name, audio.output.addBus(p.sends, pop.gain * p.level)]));
      transpose = n;
    },

    setTranspose(n) { transpose = n; },

    keyDown(t) {
      play(pickVoice(), t, pickNote());
    },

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

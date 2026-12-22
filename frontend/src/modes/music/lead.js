import { jitter } from '../../util/math.js';

// Lead answers each key. Letter → one note; Space → motif of the last word; . ! ? → cadence; , ; → half cadence;
// Enter → next section.
export function createLead({ music, config, clock, harmony, melody, score, intensity, layers }) {
  let word = '', busyUntil = 0, pendingKeyAt = 0;
  const vary = (v) => jitter(v, config.velocityJitter);
  const isStrongBeat = (t) => ((harmony.pos + clock.stepsFromNext(t)) % 4 + 4) % 4 === 0;

  function keyDown(ev, now, canSound) {
    switch (ev.type) {
      case 'space': {
        const w = word;
        word = '';
        if (w.length >= 2) playMotif(w, now);
        return false;
      }
      case 'end': word = ''; playCadence('full', now); return false;
      case 'pause': word = ''; playCadence('half', now); return false;
      case 'enter': word = ''; harmony.nextSection(); return false;
      case 'backspace': word = word.slice(0, -1); return false;
      default:
        if (ev.type === 'letter' || ev.type === 'digit') word = (word + ev.char.toLowerCase()).slice(-24);
        if (!canSound) return false;
        keyNote(now);
        return true;
    }
  }

  // Play now if there's room, else up to two 16ths later; still too dense → drop the note rather than lag.
  function keyNote(now) {
    if (now < busyUntil || pendingKeyAt > now) return;
    const asap = now + config.keyLead;
    let t = score.canPlace(asap) ? asap : null;
    for (let k = 1; k <= 2 && t === null; k++) {
      const g = clock.gridAfter(asap, k);
      if (score.canPlace(g)) t = g;
    }
    if (t === null) return;
    if (t > asap) pendingKeyAt = t;
    const soft = intensity.softening();
    score.playMelodic('lead', t, vary(music.velocity.lead * soft), soft,
      (avoid) => melody.next(harmony.chord, isStrongBeat(t), avoid));
  }

  function firstFreeSlot(now) {
    for (let k = 1; k <= 3; k++) {
      const g = clock.gridAfter(now, k);
      if (score.canPlace(g)) return g;
    }
    return clock.gridAfter(now, 4);
  }

  // Notes on the grid; a note that collides moves one step later, and is dropped if it still collides.
  function playSequence(items, now) {
    let t = firstFreeSlot(now), prev = null;
    for (const it of items) {
      let at = t;
      if (!score.canPlace(at)) at += clock.stepDur;
      if (score.canPlace(at) && it.midi !== prev && !score.neighbours(at).has(it.midi)) {
        score.playMelodic('lead', at, it.vel, it.decayScale, it.midi);
        prev = it.midi;
      }
      t = Math.max(t, at) + it.dur16 * clock.stepDur;
    }
    busyUntil = t;
    pendingKeyAt = 0;
  }

  function playMotif(w, now) {
    if (now < busyUntil) return;
    const boost = layers.on.answer ? 1.25 : 1;
    playSequence(melody.motif(w, harmony.chord).map((note) => ({
      midi: note.midi, dur16: note.dur16, decayScale: 1,
      vel: vary(music.velocity.motif * boost * intensity.softening()),
    })), now);
  }

  function playCadence(kind, now) {
    if (kind === 'full') harmony.requestResolve();
    if (now < busyUntil) return;
    const notes = melody.cadence(kind);
    playSequence(notes.map((midi, i) => {
      const last = i === notes.length - 1;
      return { midi, dur16: 2, decayScale: last ? 1.8 : 1, vel: vary(music.velocity.motif * (last ? 0.7 : 0.9)) };
    }), now);
  }

  return {
    keyDown,
    clearWord() { word = ''; },
    get busyUntil() { return busyUntil; },
  };
}

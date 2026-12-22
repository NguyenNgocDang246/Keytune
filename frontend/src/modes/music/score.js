import { pushCapped } from '../../util/math.js';

// Remembers scheduled notes so the whole band shares one density budget (maxNotesPerSec)
// and the melody never repeats the same note back to back.
export function createScore({ music, clock, harmony, layers, roles, inst }) {
  const melodic = [], comp = [], bass = [];

  const compOn = () => !!roles.comp && layers.on.comp;

  function canPlace(t) {
    const minGap = 1 / (compOn() ? music.maxNotesPerSec - music.compBudget : music.maxNotesPerSec);
    for (const log of [melodic, comp]) {
      for (let i = log.length - 1; i >= 0; i--) {
        const d = log[i].t - t;
        if (Math.abs(d) < minGap) return false;
        if (d < -minGap) break;
      }
    }
    // Beats the comp layer is certain to play (not yet scheduled) count as taken.
    if (compOn()) {
      const every = music.compStyle[roles.comp] === 'block' ? 16 : 4;
      const pos = harmony.pos + (t - clock.nextTime) / clock.stepDur;
      const beat = clock.nextTime + (Math.round(pos / every) * every - harmony.pos) * clock.stepDur;
      if (beat >= clock.nextTime && Math.abs(beat - t) < minGap) return false;
    }
    return true;
  }

  // Melody notes right before and right after t.
  function neighbours(t) {
    const around = new Set();
    let i = melodic.length - 1;
    while (i >= 0 && melodic[i].t > t) i--;
    if (i >= 0) around.add(melodic[i].midi);
    if (i + 1 < melodic.length) around.add(melodic[i + 1].midi);
    return around;
  }

  function addMelodic(t, midi) {
    let i = melodic.length;
    while (i > 0 && melodic[i - 1].t > t) i--;
    melodic.splice(i, 0, { t, midi });
    if (melodic.length > 800) melodic.shift();
  }

  // Lead and answer are one melodic line on different instruments. pick(avoid) chooses the note at play time.
  function playMelodic(role, t, vel, decayScale, midiOrPick) {
    const midi = typeof midiOrPick === 'function' ? midiOrPick(neighbours(t)) : midiOrPick;
    inst.playMelodic(roles[role], role, midi, t, vel, decayScale);
    addMelodic(t, midi);
  }

  function playComp(midi, t, vel, decayScale) {
    inst.playMelodic(roles.comp, 'comp', midi, t, vel, decayScale);
  }

  function notesInLastSecond(now) {
    let count = 0;
    for (const log of [melodic, comp, bass]) {
      for (let i = log.length - 1; i >= 0 && log[i].t > now - 1; i--) if (log[i].t <= now) count++;
    }
    return count;
  }

  return {
    canPlace,
    neighbours,
    playMelodic,
    playComp,
    markComp: (t) => pushCapped(comp, { t }, 200),
    markBass: (t, midi) => pushCapped(bass, { t, midi }, 200),
    notesInLastSecond,
  };
}

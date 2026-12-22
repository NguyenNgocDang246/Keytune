import { inBand } from '../../util/theory.js';
import { clamp, jitter } from '../../util/math.js';
import { KITS, hum } from './kits.js';

const ARP_ORDER = [0, 1, 2, 1, 0, 2, 1, 2];

// Layers the machine plays on the beat: bass, comp, drums, answer.
export function createBand({ music, config, clock, melody, score, inst, layers, intensity, roles, lead, swing }) {
  const { theory } = config;
  const vary = (v) => jitter(v, config.velocityJitter);
  const kitTools = {
    drums: inst.drums,
    swingAt: (bar) => (bar % 4 === 2 ? clock.stepDur * swing() : 0),
  };

  function bassNote(rel, t, vel, dur16) {
    const midi = inBand(rel, ...music.range.bass, theory);
    inst.playBass(roles.bass, midi, t, vary(vel), dur16 * clock.stepDur);
    score.markBass(t, midi);
  }

  function playBass(bar, t, chord) {
    if (bar === 0) bassNote(chord.root, t, 0.9, 6);
    else if (bar === 8 && Math.random() < 0.75) bassNote(Math.random() < 0.6 ? chord.root + 7 : chord.root, t, 0.7, 5);
  }

  // Sustained instruments play block chords; plucked ones arpeggiate, faster when typing is dense.
  function playComp(bar, t, chord, level) {
    const voicing = chord.tones.map((rel) => inBand(rel, ...music.range.comp, theory)).sort((a, b) => a - b);
    const soft = intensity.softening();
    if (music.compStyle[roles.comp] === 'block') {
      const hit = bar === 0 ? 0.6 : bar === 6 ? 0.45 : bar === 12 && Math.random() < 0.4 ? 0.4 : 0;
      if (!hit || (bar !== 0 && !score.canPlace(t))) return;
      voicing.forEach((m, i) => score.playComp(m, t + i * 0.018, vary(hit * soft), 0.8 * soft));
      score.markComp(t);
      return;
    }
    const dense = level >= music.layers.answer.off;
    if (bar % (dense ? 2 : 4) !== 0 || (bar % 4 !== 0 && !score.canPlace(t))) return;
    const m = voicing[ARP_ORDER[bar / 2] % voicing.length];
    score.playComp(m, t + hum(), vary((bar % 4 === 0 ? 0.55 : 0.42) * soft), soft);
    score.markComp(t);
  }

  function playAnswer(bar, t, chord, level) {
    if (t <= lead.busyUntil) return;
    const { off } = music.layers.answer;
    const density = clamp((level - off) / (1 - off), 0, 1);
    const chance = (bar % 4 === 0 ? 0.6 : bar % 2 === 0 ? 0.4 : 0.12) * (0.6 + 0.4 * density);
    if (Math.random() < chance && score.canPlace(t)) {
      const soft = intensity.softening();
      score.playMelodic('answer', t, vary(music.velocity.answer * soft), soft,
        (avoid) => melody.next(chord, bar % 4 === 0, avoid));
    }
  }

  return {
    play(bar, t, chord, now) {
      const level = intensity.level;
      if (layers.audible('bass', now)) playBass(bar, t, chord);
      if (roles.comp && layers.audible('comp', now)) playComp(bar, t, chord, level);
      if (layers.audible('drums', now)) KITS[roles.drums](bar, t, level, kitTools);
      if (layers.audible('answer', now)) playAnswer(bar, t, chord, level);
    },
  };
}

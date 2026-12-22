import { scaleNotes, isChordTone, pitchClass } from '../../util/theory.js';
import { clamp, pickWeighted, fnv1a, mulberry32 } from '../../util/math.js';

const MOTIF_STEPS = [-2, -1, -1, -1, 1, 1, 1, 2, 2, 3];
const MOTIF_RHYTHMS = [
  [2, 2, 2, 2, 2, 4], [1, 1, 2, 1, 1, 2], [2, 1, 1, 2, 2, 4],
  [3, 1, 2, 2, 3, 1], [2, 2, 4, 2, 2, 4], [1, 1, 1, 1, 2, 2],
];

// Rule-based randomness: stepwise motion, phrases rise, no repeated notes, cadences to the tonic, one motif per word.
export function createMelody(music, theory, rng = Math.random) {
  const M = music.melody;
  const notes = scaleNotes(music.range.melody[0], music.range.melody[1], theory);
  const n = notes.length;
  const indexesOf = (rel) => notes.flatMap((m, i) => (pitchClass(m - theory.tonicMidi) === rel ? [i] : []));
  const tonicIdx = indexesOf(0), fifthIdx = indexesOf(7);
  const motifs = new Map();
  let idx = Math.max(0, notes.indexOf(theory.tonicMidi + 7));
  let phrase = 0;

  const isCT = (i, chord) => isChordTone(notes[i], chord, theory);
  const neighbourIdx = (i) => (i < n - 1 ? i + 1 : i - 1);

  function next(chord, strong, avoid) {
    const target = Math.min(n - 2, M.phraseStartIdx + phrase * M.phraseRise);
    const candidates = [], weights = [];
    for (let i = 0; i < n; i++) {
      const d = Math.abs(i - idx);
      if (d === 0 || d > 4) continue;
      if (avoid && avoid.has(notes[i])) continue;
      let w = M.stepWeights[d] * Math.exp(-((i - target) ** 2) / (2 * M.gravity ** 2));
      if (isCT(i, chord)) w *= strong ? M.chordToneBoost * M.strongBeatBoost : M.chordToneBoost;
      candidates.push(i);
      weights.push(w);
    }
    if (!candidates.length) { candidates.push(neighbourIdx(idx)); weights.push(1); }
    idx = candidates[pickWeighted(weights, rng)];
    phrase++;
    if (phrase > M.maxPhrase) phrase = Math.floor(M.maxPhrase / 3);
    return notes[idx];
  }

  // 'full' (. ! ?) lands on the tonic, 'half' (, ;) on the 5th.
  function cadence(kind) {
    const targets = kind === 'full' ? tonicIdx : fifthIdx;
    const t = targets.reduce((a, b) => (Math.abs(b - idx) < Math.abs(a - idx) ? b : a));
    let seq = [];
    if (t === idx) seq = [neighbourIdx(idx), idx];
    else for (let k = idx; k !== t;) { k += Math.sign(t - idx); seq.push(k); }
    seq = seq.slice(-3);
    idx = t;
    phrase = kind === 'full' ? 0 : Math.floor(phrase / 2);
    return seq.map((i) => notes[i]);
  }

  function nearestChordTone(k, chord) {
    for (const d of [0, 1, -1, 2, -2]) {
      const i = k + d;
      if (i >= 0 && i < n && isCT(i, chord)) return i;
    }
    return k;
  }

  function motifShape(word, hash) {
    let m = motifs.get(word);
    if (!m) {
      const r = mulberry32(hash);
      const len = 3 + Math.floor(r() * 4);
      const steps = [];
      for (let i = 1; i < len; i++) steps.push(MOTIF_STEPS[Math.floor(r() * MOTIF_STEPS.length)]);
      const rhythm = MOTIF_RHYTHMS[Math.floor(r() * MOTIF_RHYTHMS.length)].slice(0, len);
      m = { steps, rhythm, plays: 0 };
      motifs.set(word, m);
      if (motifs.size > 500) motifs.delete(motifs.keys().next().value);
    }
    m.plays++;
    return m;
  }

  // A repeated word changes one step slightly.
  function varySteps(m, hash) {
    const steps = m.steps.slice();
    if (m.plays > 1) {
      const r = mulberry32(hash ^ Math.imul(m.plays, 0x9E3779B1));
      const i = Math.floor(r() * steps.length);
      let s = steps[i] + (r() < 0.5 ? -1 : 1);
      if (s === 0) s = r() < 0.5 ? -1 : 1;
      steps[i] = s;
    }
    return steps;
  }

  function motif(word, chord) {
    const hash = fnv1a(word);
    const m = motifShape(word, hash);
    const steps = varySteps(m, hash);

    let start = -1, best = 99;
    for (let i = 0; i < n; i++) {
      if (i !== idx && isCT(i, chord) && Math.abs(i - idx) < best) { best = Math.abs(i - idx); start = i; }
    }
    if (start < 0) start = neighbourIdx(idx);

    const seq = [start];
    let pos16 = 0;
    for (let j = 0; j < steps.length; j++) {
      pos16 += m.rhythm[j];
      const prev = seq[seq.length - 1];
      let k = prev + steps[j];
      if (k < 0) k = -k;
      if (k > n - 1) k = 2 * (n - 1) - k;
      k = clamp(k, 0, n - 1);
      if (pos16 % 4 === 0) k = nearestChordTone(k, chord);
      if (k === prev) k = neighbourIdx(prev);
      seq.push(k);
    }
    idx = seq[seq.length - 1];
    phrase += 2;
    return seq.map((i, j) => ({ midi: notes[i], dur16: m.rhythm[j] || 2 }));
  }

  return { notes, next, cadence, motif };
}

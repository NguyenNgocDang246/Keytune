export const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

export const pitchClass = (n) => ((n % 12) + 12) % 12;

export const inScale = (midi, theory) => theory.scale.includes(pitchClass(midi - theory.tonicMidi));

export function scaleNotes(lo, hi, theory) {
  const notes = [];
  for (let m = lo; m <= hi; m++) if (inScale(m, theory)) notes.push(m);
  return notes;
}

export const isChordTone = (midi, chord, theory) => chord.tones.includes(pitchClass(midi - theory.tonicMidi));

// Lowest note >= lo at degree rel above the tonic; an octave lower if that exceeds hi.
export function inBand(rel, lo, hi, theory) {
  const m = lo + pitchClass(theory.tonicMidi + rel - lo);
  return m <= hi ? m : m - 12;
}

export const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

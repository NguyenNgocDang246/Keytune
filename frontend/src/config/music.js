// Roles: lead follows the keys · answer replies when typing is dense · comp chords (null = none) · bass · drums
// Melodic instruments: kalimba marimba vibraphone felt handpan rhodes harp nylon
// Bass: sine upright · Drums: soft lofi minimal
export const music = {
  label: 'Music',
  defaultPreset: 'jazz',
  presets: {
    jazz:     { label: 'Jazz',     lead: 'felt',       answer: 'vibraphone', comp: 'nylon',  bass: 'upright', drums: 'lofi',    bpm: 84, swing: 0.33 },
    lofi:     { label: 'Lofi',     lead: 'vibraphone', answer: 'kalimba',    comp: 'rhodes', bass: 'upright', drums: 'lofi',    bpm: 72, swing: 0.45 },
    acoustic: { label: 'Acoustic', lead: 'nylon',      answer: 'marimba',    comp: 'harp',   bass: 'upright', drums: 'minimal', bpm: 90, swing: 0.1 },
    zen:      { label: 'Zen',      lead: 'handpan',    answer: 'kalimba',    comp: 'harp',   bass: 'sine',    drums: 'minimal', bpm: 62, swing: 0 },
    cafe:     { label: 'Café',     lead: 'felt',       answer: 'nylon',      comp: 'rhodes', bass: 'upright', drums: 'soft',    bpm: 96, swing: 0.2 },
  },

  // root: degree for bass/pad · tones: upper notes, pentatonic only
  chords: {
    I:   { label: 'C',     root: 0, tones: [0, 4, 7] },
    ii:  { label: 'Dm7',   root: 2, tones: [2, 9, 0] },
    iii: { label: 'Em7',   root: 4, tones: [4, 7, 2] },
    IV:  { label: 'Fmaj7', root: 5, tones: [9, 0, 4] },
    V:   { label: 'Gsus2', root: 7, tones: [7, 2, 9] },
    vi:  { label: 'Am',    root: 9, tones: [9, 0, 4] },
  },
  progressions: [
    ['I', 'V', 'vi', 'IV'],
    ['vi', 'IV', 'I', 'V'],
    ['I', 'vi', 'IV', 'V'],
    ['IV', 'I', 'V', 'vi'],
  ],

  bpm: 76,
  swing: 0.35,
  barsPerChord: 2,
  range: { melody: [60, 84], bass: [48, 59], comp: [55, 69] },
  maxNotesPerSec: 7,
  compBudget: 1.5,
  maxVoices: 8,
  attackMs: 6,
  compStyle: {
    nylon: 'arp', harp: 'arp', kalimba: 'arp', marimba: 'arp',
    felt: 'block', rhodes: 'block', vibraphone: 'block', handpan: 'block',
  },
  velocity: { lead: 0.8, motif: 0.75, answer: 0.6 },
  melody: {
    stepWeights: { 1: 0.55, 2: 0.30, 3: 0.09, 4: 0.06 },
    chordToneBoost: 2.5, strongBeatBoost: 1.8,
    phraseStartIdx: 2, phraseRise: 0.35, gravity: 2, maxPhrase: 20,
  },
  layers: {
    bass:   { on: 0.25, off: 0.17 },
    comp:   { on: 0.35, off: 0.27 },
    drums:  { on: 0.45, off: 0.37 },
    answer: { on: 0.60, off: 0.52 },
    rampSec: 3,
  },
  // gain: level while the layer is on · sends: [delay, reverb]
  buses: {
    lead:   { gain: 0.9,  sends: [1, 1] },
    answer: { gain: 0.6,  sends: [1, 1] },
    comp:   { gain: 0.5,  sends: [0.4, 0.8] },
    bass:   { gain: 0.75, sends: [0, 0.35] },
    drums:  { gain: 0.7,  sends: [0, 0.3] },
    pad:    { gain: 0.55, sends: [0, 0.8] },
  },
  leadWithAnswer: 0.5,
};

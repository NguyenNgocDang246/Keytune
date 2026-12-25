// Presets come from the sounds folder (F9) as raw JSON: <Preset>/preset.json plus one file per voice.
//
// preset.json
//   hint                 shown on hover
//   gain                 loudness of the preset's bus
//   sends                [delay, reverb] amounts
//   pitchFollow          share of the Pitch setting it follows (1 = fully)
//   brightnessFollow     master lowpass = Brightness × this; 0 = Brightness unused, the lowpass stays at `cutoff`
//   cutoff               master lowpass when brightnessFollow is 0
//   compress             false = bypass the master compressor
//   theory?              { tonicMidi, scale, register: [lo, hi] }: each press picks a note of this scale in range
//   maxVoices?           voices sounding at once; the oldest fades out beyond this
//   tail?                decay time constants a sound runs before it stops (default 6)
//   evenTakes?           pre-render each sound many times and keep the takes closest to the median loudness
//   release?             { maskMs, fastDuck }: drop a release this soon after a press; duck releases when typing fast
//
// <voice>.json
//   weight               how often it is picked
//   followPitch?         false = fixed frequencies ignore Pitch (unpitched sounds on a scale-based preset)
//   press, release?      recipes: { filter?, layers: [layer, ...] }
//     filter             { type, hz, q, toHz?, glideSec? } on the whole recipe
//     layer              src "tone" (wave) or "noise" (filter, q), with peak, att?, tau, glideSec?
//                        frequency: hz (toHz?) fixed, or relative to the note: ratio? (to?), semi?
//                        at?          start offset in s, or a list of offsets (the layer sounds once per entry)
//                        steps?       scale steps above the note, one sound each; spread? s between them, shuffle?
//                        partials?    [[ratio, peak, tau], ...] sines instead of a single tone
//                        vibrato?     { hz, depth }, fm? { ratio, index, tau }, ring? { ratio }  (tone only)
//
// Any other field, or one that does nothing where it is (ratio next to hz, spread without steps…), is an error:
// a typo must not pass silently. LIMITS keep a wrong file from making a sound too loud, too long or too heavy (F9.4).

import { scaleNotes } from './util/theory.js';

export const DEFAULT_TAIL = 6;

const LIMITS = {
  peak: 2, gain: 5, send: 1, q: 30, tau: 10, time: 5, tail: 12,
  soundSec: 15, takeSec: 2, layers: 64, list: 16, sounds: 128, voices: 100,
};
const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
const FILTERS = ['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass'];
const SETTINGS = ['hint', 'gain', 'sends', 'pitchFollow', 'brightnessFollow', 'cutoff', 'compress', 'theory', 'maxVoices', 'tail',
  'evenTakes', 'release'];
const LAYER = ['src', 'hz', 'toHz', 'ratio', 'to', 'semi', 'peak', 'att', 'tau', 'glideSec', 'at', 'steps', 'spread', 'shuffle'];
const TONE_ONLY = ['wave', 'partials', 'vibrato', 'fm', 'ring'], NOISE_ONLY = ['filter', 'q'];

// files = [{ name, settings, voices: [{ name, json }] }] → { presets: { name: preset }, errors: ['Preset/file.json: why'] }
export function parsePresets(files) {
  const presets = {}, errors = [];
  for (const file of files ?? []) {
    let settings;
    try {
      settings = JSON.parse(file.settings);
      checkSettings(settings);
    } catch (e) {
      errors.push(`${file.name}/preset.json: ${e.message}`);
      continue;
    }
    let voices = [];
    for (const v of file.voices ?? []) {
      try {
        const voice = JSON.parse(v.json);
        checkVoice(voice, settings);
        voices.push({ ...voice, name: v.name });
      } catch (e) {
        errors.push(`${file.name}/${v.name}.json: ${e.message}`);
      }
    }
    if (voices.length > LIMITS.voices) {
      errors.push(`${file.name}: more than ${LIMITS.voices} voices, only the first ${LIMITS.voices} are used`);
      voices = voices.slice(0, LIMITS.voices);
    }
    if (voices.length) presets[file.name] = { ...settings, name: file.name, voices };
    else errors.push(`${file.name}: no usable voice`);
  }
  return { presets, errors };
}

function fail(msg) {
  throw new Error(msg);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (obj, key) => obj[key] !== undefined;

function describe({ min = -Infinity, max = Infinity, above, whole }) {
  const kind = whole ? 'a whole number' : 'a number';
  if (above !== undefined) return `${kind} above ${above}${max < Infinity ? ` and ≤ ${max}` : ''}`;
  if (min > -Infinity && max < Infinity) return `${kind} from ${min} to ${max}`;
  if (min > -Infinity) return `${kind} ≥ ${min}`;
  if (max < Infinity) return `${kind} ≤ ${max}`;
  return kind;
}

const fits = (v, { min = -Infinity, max = Infinity, above, whole }) =>
  isNum(v) && v >= min && v <= max && (above === undefined || v > above) && (!whole || Number.isInteger(v));

// The object itself, then its fields: `misplaced` names known fields that do nothing here, with the reason.
function object(v, what, allowed, misplaced = {}) {
  if (!isObject(v)) fail(`${what || 'the file'} must be an object { … }`);
  for (const key of Object.keys(v)) {
    if (allowed.includes(key)) continue;
    fail(misplaced[key] ? `${what ? `${what}.` : ''}${key} ${misplaced[key]}` : `${what ? `${what}: ` : ''}unknown field "${key}"`);
  }
}

function num(obj, key, what, range = {}) {
  if (!has(obj, key) && range.optional) return;
  if (!fits(obj[key], range)) fail(`${what ? `${what}.` : ''}${key} must be ${describe(range)}`);
}

function list(v, what, { len, minLen = 1, maxLen = Infinity, ...range }) {
  const ok = Array.isArray(v) && (len ? v.length === len : v.length >= minLen && v.length <= maxLen);
  if (!ok || !v.every((x) => fits(x, range))) {
    const size = len ? `${len} ` : maxLen < Infinity ? `${minLen} to ${maxLen} ` : '';
    fail(`${what} must be a list of ${size}numbers, each ${describe(range)}`);
  }
}

function flag(obj, key, what) {
  if (has(obj, key) && typeof obj[key] !== 'boolean') fail(`${what ? `${what}.` : ''}${key} must be true or false`);
}

function checkSettings(s) {
  object(s, '', SETTINGS);
  if (s.brightnessFollow && has(s, 'cutoff')) fail('cutoff does nothing unless brightnessFollow is 0');
  if (has(s, 'hint') && typeof s.hint !== 'string') fail('hint must be text');
  num(s, 'gain', '', { min: 0, max: LIMITS.gain });
  list(s.sends, 'sends', { len: 2, min: 0, max: LIMITS.send });
  num(s, 'pitchFollow', '');
  num(s, 'brightnessFollow', '', { min: 0 });
  if (!s.brightnessFollow) num(s, 'cutoff', '', { min: 1 });
  if (typeof s.compress !== 'boolean') fail('compress must be true or false');
  flag(s, 'evenTakes', '');
  num(s, 'maxVoices', '', { optional: true, min: 1, whole: true });
  num(s, 'tail', '', { optional: true, min: 1, max: LIMITS.tail });
  if (has(s, 'theory')) {
    const t = s.theory;
    object(t, 'theory', ['tonicMidi', 'scale', 'register']);
    num(t, 'tonicMidi', 'theory', { min: 0, max: 127, whole: true });
    list(t.scale, 'theory.scale', { maxLen: 12, min: 0, max: 11, whole: true });
    list(t.register, 'theory.register', { len: 2, min: 0, max: 127, whole: true });
    if (t.register[0] > t.register[1]) fail('theory.register must be [lowest, highest]');
    if (!scaleNotes(t.register[0], t.register[1], t).length) fail('theory: no note of the scale lies in the register');
  }
  if (has(s, 'release')) {
    object(s.release, 'release', ['maskMs', 'fastDuck']);
    num(s.release, 'maskMs', 'release', { min: 0, max: 1000 });
    num(s.release, 'fastDuck', 'release', { min: 0, max: 1 });
  }
}

function checkVoice(v, settings) {
  object(v, '', ['weight', 'followPitch', 'press', 'release']);
  num(v, 'weight', '', { above: 0 });
  flag(v, 'followPitch', '');
  if (!has(v, 'press')) fail('press is missing');
  checkRecipe(v.press, 'press', settings);
  if (has(v, 'release')) checkRecipe(v.release, 'release', settings);
}

function checkRecipe(r, what, settings) {
  object(r, what, ['filter', 'layers']);
  if (!Array.isArray(r.layers) || !r.layers.length || r.layers.length > LIMITS.layers) {
    fail(`${what}.layers must be a list of 1 to ${LIMITS.layers} layers`);
  }
  if (has(r, 'filter')) {
    const f = r.filter, at = `${what}.filter`;
    object(f, at, ['type', 'hz', 'q', 'toHz', 'glideSec']);
    if (!FILTERS.includes(f.type)) fail(`${at}.type must be one of ${FILTERS.join(', ')}`);
    num(f, 'hz', at, { min: 0 });
    num(f, 'q', at, { optional: true, max: LIMITS.q });
    num(f, 'toHz', at, { optional: true, min: 0 });
    num(f, 'glideSec', at, { optional: true, min: 0, max: LIMITS.time });
  }
  let sounds = 0;
  r.layers.forEach((layer, i) => {
    checkLayer(layer, `${what}.layers[${i}]`, settings);
    sounds += count(layer);
  });
  if (sounds > LIMITS.sounds) fail(`${what} makes ${sounds} sounds at once, more than ${LIMITS.sounds}`);
  const end = recipeEnd(r, settings.tail ?? DEFAULT_TAIL);
  const maxSec = settings.evenTakes ? LIMITS.takeSec : LIMITS.soundSec;
  if (end > maxSec) {
    fail(`${what} lasts ${end.toFixed(1)} s, longer than ${maxSec} s${settings.evenTakes ? ' (the limit with evenTakes)' : ''}`);
  }
}

function checkLayer(l, what, settings) {
  if (!isObject(l)) fail(`${what} must be an object { … }`);
  if (l.src !== 'tone' && l.src !== 'noise') fail(`${what}.src must be "tone" or "noise"`);
  const tone = l.src === 'tone';
  const misplaced = Object.fromEntries((tone ? NOISE_ONLY : TONE_ONLY).map((k) => [k, `only works on ${tone ? 'noise' : 'a tone'}`]));
  if (has(l, 'hz')) for (const k of ['ratio', 'to', 'semi']) misplaced[k] = 'is relative to the note: it does nothing next to hz';
  else misplaced.toHz = 'only works with hz';
  if (!has(l, 'steps')) for (const k of ['spread', 'shuffle']) misplaced[k] = 'only works with steps';
  if (has(l, 'partials')) {
    for (const k of ['peak', 'tau']) misplaced[k] = 'does nothing with partials: each partial has its own';
    for (const k of ['vibrato', 'fm', 'ring']) misplaced[k] = 'does not work with partials';
  }
  object(l, what, [...LAYER, ...(tone ? TONE_ONLY : NOISE_ONLY)].filter((k) => !misplaced[k]), misplaced);

  if (has(l, 'hz')) {
    num(l, 'hz', what, { min: 0 });
    num(l, 'toHz', what, { optional: true, min: 0 });
  } else {
    if (!settings.theory) fail(`${what}.hz is missing, and the preset has no theory to take a note from`);
    num(l, 'ratio', what, { optional: true, min: 0 });
    num(l, 'to', what, { optional: true, min: 0 });
    num(l, 'semi', what, { optional: true, min: -48, max: 48 });
  }
  // Times must not be negative: Web Audio refuses them at play time.
  num(l, 'att', what, { optional: true, min: 0, max: LIMITS.time });
  num(l, 'glideSec', what, { optional: true, min: 0, max: LIMITS.time });
  if (has(l, 'at') && !isNum(l.at)) list(l.at, `${what}.at`, { maxLen: LIMITS.list, min: 0, max: LIMITS.time });
  else num(l, 'at', what, { optional: true, min: 0, max: LIMITS.time });
  if (has(l, 'steps')) list(l.steps, `${what}.steps`, { maxLen: LIMITS.list, min: -48, max: 48, whole: true });
  num(l, 'spread', what, { optional: true, min: 0, max: LIMITS.time });
  flag(l, 'shuffle', what);

  if (has(l, 'partials')) {
    if (!Array.isArray(l.partials) || !l.partials.length || l.partials.length > LIMITS.list) {
      fail(`${what}.partials must be a list of 1 to ${LIMITS.list} [ratio, peak, tau] entries`);
    }
    l.partials.forEach((p, i) => {
      const at = `${what}.partials[${i}]`;
      if (!Array.isArray(p) || p.length !== 3) fail(`${at} must be [ratio, peak, tau]`);
      const parts = [['ratio', { min: 0 }], ['peak', { min: 0, max: LIMITS.peak }], ['tau', { min: 0, max: LIMITS.tau }]];
      parts.forEach(([name, range], j) => fits(p[j], range) || fail(`${at}: ${name} must be ${describe(range)}`));
    });
  } else {
    num(l, 'peak', what, { min: 0, max: LIMITS.peak });
    num(l, 'tau', what, { min: 0, max: LIMITS.tau });
  }

  if (tone) {
    if (has(l, 'wave') && !WAVES.includes(l.wave)) fail(`${what}.wave must be one of ${WAVES.join(', ')}`);
    for (const [key, fields] of [['vibrato', ['hz', 'depth']], ['fm', ['ratio', 'index', 'tau']], ['ring', ['ratio']]]) {
      if (!has(l, key)) continue;
      object(l[key], `${what}.${key}`, fields);
      for (const f of fields) num(l[key], f, `${what}.${key}`, f === 'tau' ? { min: 0, max: LIMITS.tau } : {});
    }
  } else {
    if (has(l, 'filter') && !FILTERS.includes(l.filter)) fail(`${what}.filter must be one of ${FILTERS.join(', ')}`);
    num(l, 'q', what, { optional: true, max: LIMITS.q });
  }
}

// How many sounds one layer starts, and when its last one falls silent (as render.js plays it, never earlier).
const count = (l) => (Array.isArray(l.at) ? l.at.length : 1) * (l.steps?.length ?? 1) * (l.partials?.length ?? 1);

export const recipeEnd = (recipe, tail) => Math.max(...recipe.layers.map((l) => endOf(l, tail)));

function endOf(l, tail) {
  const start = (Array.isArray(l.at) ? Math.max(...l.at) : l.at ?? 0) + ((l.steps?.length ?? 1) - 1) * (l.spread ?? 0);
  const tau = l.partials ? Math.max(...l.partials.map((p) => p[2])) : l.tau;
  return start + (l.att ?? 0.002) + tau * tail;
}

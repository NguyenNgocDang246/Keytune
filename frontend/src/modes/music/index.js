import { createInstruments } from './instruments/index.js';
import { createClock } from './clock.js';
import { createHarmony } from './harmony.js';
import { createMelody } from './melody.js';
import { createLayers } from './layers.js';
import { createScore } from './score.js';
import { createLead } from './lead.js';
import { createBand } from './band.js';
import { clamp } from '../../util/math.js';

const ROLES = ['lead', 'answer', 'comp', 'bass', 'drums'];
const midiRange = ([lo, hi]) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

export function createMusicMode(config) {
  const music = config.types.music;
  const roles = {};
  let preset = null, padEnabled = true;
  let parts = null;

  const currentPreset = () => music.presets[preset];

  function applyPreset(name) {
    preset = name;
    for (const role of ROLES) roles[role] = currentPreset()[role];
    if (parts) { applyTempo(); prewarm(); }
  }
  applyPreset(music.defaultPreset);

  function applyTempo() {
    const bpm = currentPreset().bpm ?? music.bpm;
    parts.clock.setBpm(bpm);
    parts.output.setDelayBpm(bpm);
  }

  function prewarm() {
    const { inst, melody } = parts;
    inst.prewarm(roles.lead, melody.notes);
    inst.prewarm(roles.answer, melody.notes);
    if (roles.comp) inst.prewarm(roles.comp, midiRange(music.range.comp));
    inst.prewarm(roles.bass, midiRange(music.range.bass));
  }

  function start({ ctx, output, intensity }, transpose) {
    const buses = {};
    for (const [name, bus] of Object.entries(music.buses)) buses[name] = output.addBus(bus.sends, name === 'lead' ? bus.gain : 0);

    const inst = createInstruments(ctx, buses, music, config.theory);
    const clock = createClock(music.bpm);
    const harmony = createHarmony(music);
    const melody = createMelody(music, config.theory);
    const layers = createLayers(music.layers, intensity, config.intensity);
    const score = createScore({ music, clock, harmony, layers, roles, inst });
    const lead = createLead({ music, config, clock, harmony, melody, score, intensity, layers });
    const swing = () => currentPreset().swing ?? music.swing;
    const band = createBand({ music, config, clock, melody, score, inst, layers, intensity, roles, lead, swing });
    parts = { ctx, output, intensity, buses, inst, clock, harmony, melody, layers, score, lead, band };

    inst.setTranspose(transpose);
    applyTempo();
    prewarm();
    clock.start(ctx.currentTime + 0.05);
  }

  function setTranspose(n) {
    const { inst, harmony, ctx } = parts;
    inst.setTranspose(n);
    if (inst.pad.sounding) inst.pad.setChord(harmony.chord, ctx.currentTime + 0.02);
    prewarm();
  }

  function onStep(step, t) {
    const { harmony, inst, band, ctx } = parts;
    const now = ctx.currentTime;
    const { changed, pos } = harmony.step();
    if (changed && inst.pad.sounding) inst.pad.setChord(harmony.chord, t);
    band.play(pos % 16, t, harmony.chord, now);
  }

  function applyLayer(name, on, now) {
    const { output, buses, inst, harmony } = parts;
    const ramp = music.layers.rampSec;
    if (name === 'pad') {
      if (on && !inst.pad.sounding) inst.pad.setChord(harmony.chord, now + 0.02);
      output.fade(buses.pad, on ? music.buses.pad.gain : 0, on ? ramp : ramp * 1.5);
      return;
    }
    output.fade(buses[name], on ? music.buses[name].gain : 0, ramp);
    if (name === 'answer') output.fade(buses.lead, on ? music.leadWithAnswer : music.buses.lead.gain, 1);
  }

  function tick(now, active) {
    const { layers, clock, inst } = parts;
    for (const [name, on] of layers.update(now, padEnabled, active)) applyLayer(name, on, now);
    clock.advance(now, config.scheduler.lookahead, onStep);
    if (inst.pad.sounding && !layers.audible('pad', now)) inst.pad.stop(now);
  }

  // The denser the notes, the lower the cutoff.
  function cutoff(now, hi, lo) {
    const perSec = parts.score.notesInLastSecond(now) / music.maxNotesPerSec;
    const density = clamp(Math.max(parts.intensity.level, perSec), 0, 1);
    return hi - (hi - lo) * Math.pow(density, 1.3);
  }

  return {
    roles,
    get preset() { return preset; },
    applyPreset,
    get padEnabled() { return padEnabled; },
    setPadEnabled(on) { padEnabled = on; },

    start,
    setTranspose,
    tick,
    cutoff,
    keyDown: (ev, now, canSound) => parts.lead.keyDown(ev, now, canSound),
    leave: () => parts?.lead.clearWord(),
    status: () => ({ layers: { ...parts.layers.on, comp: parts.layers.on.comp && !!roles.comp } }),
  };
}

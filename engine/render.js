import { mtof } from './util/theory.js';
import { createKit } from './audio/kit.js';

// Builds one sound from a recipe (see presets.js for the format) into ctx, an AudioContext or OfflineAudioContext.
// play(recipe, out, t, pitch) → { amp, end }; amp is the sound's own gain (to fade it), end when it falls silent.
// pitch = { midi, up(k), k }: the note (null when the preset has no scale), the note k scale steps above it,
// and the factor fixed frequencies are shifted by.
export function createRenderer(ctx, tail) {
  const { osc, gain, filter, glide, tone, hiss } = createKit(ctx, { tail });

  function play(recipe, out, t, pitch) {
    const amp = gain(1);
    amp.connect(out);
    let dest = amp;
    if (recipe.filter) {
      const { type, hz, q, toHz = hz, glideSec } = recipe.filter;
      const f = filter(type, hz, q);
      if (toHz !== hz) glide(f.frequency, hz, toHz, t, glideSec);
      f.connect(amp);
      dest = f;
    }
    const ends = recipe.layers.flatMap((layer) => renderLayer(dest, layer, t, pitch));
    return { amp, end: Math.max(...ends) };
  }

  // One layer may sound several times: once per entry of `at`, and once per scale step of `steps`.
  function renderLayer(dest, layer, t, pitch) {
    const offsets = Array.isArray(layer.at) ? layer.at : [layer.at ?? 0];
    const steps = layer.steps ? [...layer.steps] : [null];
    if (layer.shuffle) steps.sort(() => Math.random() - 0.5);
    const ends = [];
    for (const offset of offsets) {
      steps.forEach((step, i) => {
        const start = t + offset + i * (layer.spread ?? 0);
        const [hz, to] = frequencies(layer, pitch, step);
        ends.push(layer.partials ? partials(dest, layer, start, hz) : voice(dest, layer, start, hz, to));
      });
    }
    return ends;
  }

  function frequencies(layer, pitch, step) {
    if (layer.hz !== undefined) return [layer.hz * pitch.k, (layer.toHz ?? layer.hz) * pitch.k];
    const f = mtof((step === null ? pitch.midi : pitch.up(step)) + (layer.semi ?? 0));
    const ratio = layer.ratio ?? 1;
    return [f * ratio, f * (layer.to ?? ratio)];
  }

  function partials(dest, layer, t, hz) {
    return Math.max(...layer.partials.map(([r, peak, tau]) =>
      tone(dest, { type: layer.wave, hz: hz * r, t, peak, att: layer.att, tau }).end));
  }

  function voice(dest, layer, t, hz, to) {
    const { src, wave, peak, att, tau, glideSec } = layer;
    if (src === 'noise') return hiss(dest, { type: layer.filter, hz, to, glideSec, q: layer.q, t, peak, att, tau });

    let into = dest;
    if (layer.ring) {
      into = gain(0);
      into.connect(dest);
    }
    const { o, end } = tone(into, { type: wave, hz, to, glideSec, t, peak, att, tau });
    if (layer.ring) modulate(osc('sine', hz * layer.ring.ratio), into.gain, t, end);
    if (layer.vibrato) {
      const depth = gain(hz * layer.vibrato.depth);
      modulate(osc('sine', layer.vibrato.hz), o.frequency, t, end, depth);
    }
    if (layer.fm) {
      const index = gain();
      index.gain.setValueAtTime(hz * layer.fm.index, t);
      index.gain.setTargetAtTime(0, t, layer.fm.tau);
      modulate(osc('sine', hz * layer.fm.ratio), o.frequency, t, end, index);
    }
    return end;
  }

  function modulate(mod, param, t, end, through) {
    if (through) {
      mod.connect(through);
      through.connect(param);
    } else {
      mod.connect(param);
    }
    mod.start(t);
    mod.stop(end);
  }

  return { play };
}

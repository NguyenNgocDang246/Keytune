export function createNodes(ctx) {
  return {
    osc(type, hz, t) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz, t);
      return o;
    },
    gain(value = 0) {
      const g = ctx.createGain();
      g.gain.value = value;
      return g;
    },
    filter(type, hz, q = 0.7) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      return f;
    },
    bufferSource(buffer) {
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      return s;
    },
  };
}

export function makeNoise(ctx, seconds, channels = 1) {
  const buffer = ctx.createBuffer(channels, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// Linear attack, then exponential decay. Returns when the source can be stopped.
export function pluck(g, t, peak, attack, tau) {
  const p = g.gain;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  p.setTargetAtTime(0, t + attack, tau);
  return t + attack + tau * 6;
}

export function decayTo(param, t, from, to, tau) {
  param.setValueAtTime(from, t);
  param.setTargetAtTime(to, t, tau);
}

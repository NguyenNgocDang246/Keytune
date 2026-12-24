// Building blocks for one-shot sounds: tones and filtered noise, each with a pluck envelope.
// Works on an OfflineAudioContext too. tail: how many decay time constants a sound runs before it stops.
export function createKit(ctx, { tail = 6 } = {}) {
  const noiseBuffer = makeNoise(ctx, 3);

  function osc(type, hz) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    return o;
  }

  function gain(value = 0) {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  }

  function filter(type, hz, q = 0.7) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  }

  // Linear attack, then exponential decay. Returns when the source can be stopped.
  function envelope(g, t, peak, att, tau) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.setTargetAtTime(0, t + att, tau);
    return t + att + tau * tail;
  }

  // setTargetAtTime, not exponentialRamp: a late-scheduled exponentialRamp can make Chrome emit a loud blip.
  function glide(param, from, to, t, time) {
    param.setValueAtTime(from, t);
    if (to !== from) param.setTargetAtTime(to, t, time / 3);
  }

  function tone(dest, { type = 'sine', hz, to = hz, glideSec = 0.05, t, peak, att = 0.002, tau }) {
    const o = osc(type, hz), g = gain();
    glide(o.frequency, hz, to, t, glideSec);
    const end = envelope(g, t, peak, att, tau);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(end);
    o.onended = () => g.disconnect();
    return { o, end };
  }

  function hiss(dest, { type = 'bandpass', hz, to = hz, glideSec = 0.1, q = 1, t, peak, att = 0.001, tau }) {
    const s = ctx.createBufferSource(), f = filter(type, hz, q), g = gain();
    s.buffer = noiseBuffer;
    glide(f.frequency, hz, to, t, glideSec);
    const end = envelope(g, t, peak, att, tau);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * (noiseBuffer.duration - 1)); s.stop(end);
    s.onended = () => g.disconnect();
    return end;
  }

  return { osc, gain, filter, glide, tone, hiss };
}

function makeNoise(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

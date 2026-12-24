// bus → mix → lowpass → compressor → soft clip → volume → speakers
// Each bus can also send to the shared delay and reverb.
export function createOutput(ctx, config) {
  const { output, fx } = config;

  const mix = gainNode(output.master);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = output.cutoff;
  lowpass.Q.value = output.q;
  const compressor = ctx.createDynamicsCompressor();
  for (const [name, value] of Object.entries(output.compressor)) compressor[name].value = value;
  // Soft clip as the limiter: a second DynamicsCompressor would add ~6 ms of latency.
  const limiter = ctx.createWaveShaper();
  limiter.curve = softClipCurve(output.softClip);
  limiter.oversample = 'none';
  const volume = gainNode(0);
  chain(mix, lowpass, compressor, limiter, volume, ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, fx.reverbSeconds);
  const reverbSend = gainNode(fx.reverbSend);
  chain(reverbSend, reverb, mix);

  const delay = ctx.createDelay(2);
  delay.delayTime.value = fx.delaySeconds;
  const feedback = gainNode(fx.delayFeedback);
  const delayTone = ctx.createBiquadFilter();
  delayTone.type = 'lowpass';
  delayTone.frequency.value = fx.delayTone;
  const delaySend = gainNode(fx.delaySend);
  chain(delaySend, delay, delayTone, feedback, delay);
  delayTone.connect(mix);

  function gainNode(value) {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  }

  function addBus(sends, gain) {
    const [toDelay, toReverb] = sends;
    const bus = gainNode(gain);
    bus.connect(mix);
    if (toDelay) chain(bus, gainNode(toDelay), delaySend);
    if (toReverb) chain(bus, gainNode(toReverb), reverbSend);
    return bus;
  }

  const smooth = (param, value, tc) => param.setTargetAtTime(value, ctx.currentTime, tc);

  return {
    addBus,
    setCutoff: (hz) => smooth(lowpass.frequency, hz, 0.4),
    setVolume: (v) => smooth(volume.gain, v, 0.05),
    setCompression: (on) => smooth(compressor.ratio, on ? output.compressor.ratio : 1, 0.05),
  };
}

function chain(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
}

function softClipCurve(threshold, size = 2048) {
  const curve = new Float32Array(size), k = (1 - threshold) * 0.7;
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1, a = Math.abs(x);
    curve[i] = a < threshold ? x : Math.sign(x) * (threshold + k * Math.tanh((a - threshold) / k));
  }
  return curve;
}

function makeImpulse(ctx, seconds) {
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds);
  const buffer = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const x = i / len, darken = 0.25 + 0.7 * x;
      lp += (Math.random() * 2 - 1 - lp) * (1 - darken);
      const fadeIn = i < sr * 0.01 ? i / (sr * 0.01) : 1;
      data[i] = lp * Math.exp(-6.5 * x) * fadeIn;
    }
  }
  return buffer;
}

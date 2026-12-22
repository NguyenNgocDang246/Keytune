// Caps simultaneous notes: when full, the oldest note fades out fast (~30 ms) instead of cutting off.
export function createVoicePool(ctx, maxVoices, reserved) {
  const voices = [];

  function fadeOut(v, t) {
    v.gain.cancelScheduledValues(t);
    v.gain.setTargetAtTime(0, t, 0.012);
    for (const s of v.src) {
      try { s.stop(t + 0.08); } catch { /* already stopped */ }
    }
    v.end = t + 0.08;
  }

  function makeRoom(t) {
    const now = ctx.currentTime;
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);
    const limit = maxVoices - reserved();
    let live = voices.filter((v) => v.end > t);
    while (live.length >= limit) {
      const oldest = live.reduce((a, b) => (b.start < a.start ? b : a));
      fadeOut(oldest, Math.max(t, now));
      voices.splice(voices.indexOf(oldest), 1);
      live = live.filter((v) => v !== oldest);
    }
  }

  function add(t, { amp, src, end }) {
    for (const s of src) { s.start(t); s.stop(end); }
    src[0].onended = () => amp.disconnect();
    voices.push({ start: t, end, gain: amp.gain, src });
  }

  return {
    play(t, build) {
      makeRoom(t);
      add(t, build());
    },
  };
}

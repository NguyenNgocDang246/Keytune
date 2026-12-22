import { rand } from '../../util/math.js';

// One ~8 s stereo thunder: brown noise × fast 10–30 Hz flutter (the rumble)
// × a few shrinking rolls (echoes between clouds) × a decaying tail.
function renderThunder(ctx, near) {
  const sr = ctx.sampleRate, dur = 7 + 2 * Math.random(), len = Math.floor(sr * dur);
  const buffer = ctx.createBuffer(2, len, sr);
  const rolls = [{ at: near ? 0.05 : 0.4, amp: 1, w: near ? 0.35 : 0.7 }];
  for (let i = 0, at = rolls[0].at, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
    at += rand(0.6, 1.4);
    rolls.push({ at, amp: rand(0.45, 0.9) * (1 - i * 0.15), w: rand(0.4, 1.0) });
  }
  const attack = near ? 0.03 : 0.35;
  const smoothing = 1 / (sr * 0.02);

  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    let brown = 0, mod = 0.6, target = 0.6, nextJump = 0, peak = 0, env = 0;
    for (let i = 0; i < len; i++) {
      brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      if ((i & 127) === 0) {
        const t = i / sr;
        if (i >= nextJump) {
          target = 0.25 + 0.75 * Math.random() ** 1.5;
          nextJump = i + sr * rand(0.03, 0.09);
        }
        let slow = 0;
        for (const r of rolls) {
          const x = (t - r.at) / r.w;
          slow += r.amp * (x < 0 ? Math.exp(-x * x * 4) : Math.exp(-x * 1.2));
        }
        env = Math.min(1, t / attack) * slow * Math.exp(-t / 3.5) * Math.min(1, (dur - t) / 0.5);
      }
      mod += (target - mod) * smoothing;
      const y = brown * mod * env;
      d[i] = y;
      if (Math.abs(y) > peak) peak = Math.abs(y);
    }
    for (let i = 0; i < len; i++) d[i] /= peak || 1;
  }
  return buffer;
}

// Keeps one near and one far thunder ready: rendering on demand takes tens of ms and stalls key sounds.
export function createThunderStore(ctx) {
  const ready = {};

  function prepare(near) {
    if (ready[near]) return;
    ready[near] = 'pending';
    setTimeout(() => { ready[near] = renderThunder(ctx, near); }, 200);
  }

  return {
    prepare() { prepare(true); prepare(false); },
    take(near) {
      let b = ready[near];
      if (!(b instanceof AudioBuffer)) b = renderThunder(ctx, near);
      ready[near] = null;
      prepare(near);
      return b;
    },
  };
}

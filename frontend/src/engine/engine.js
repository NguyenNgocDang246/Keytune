import { createOutput } from '../audio/output.js';
import { createIntensity } from './intensity.js';

// The sound side: one sound per press/release signal. It does not know where the signals come from.
// What every sound type shares lives here (AudioContext, output chain, typing density); the rest is in modes/.
export function createEngine(config, modes) {
  const intensity = createIntensity(config.intensity);
  let enabled = true, type = config.defaultType;
  let volume = 0, transpose = config.transpose.default, brightness = config.brightness.default;
  let audio = null, suspendTimer = 0;

  const mode = () => modes[type];
  const pitchOf = (t) => transpose * config.types[t].pitchFollow;
  const now = () => audio.ctx.currentTime;

  function ensureAudio() {
    if (!enabled) return;
    if (audio) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    audio = { ctx, output: createOutput(ctx, config) };
    for (const [t, m] of Object.entries(modes)) m.start(audio, pitchOf(t));
    applyVolume();
    applyMaster();
    ctx.resume();
  }

  function applyVolume() {
    audio?.output.setVolume(enabled ? volume : 0);
  }

  function applyMaster() {
    if (!audio) return;
    const t = config.types[type];
    audio.output.setCompression(t.compress);
    audio.output.setCutoff(t.brightnessFollow ? brightness * t.brightnessFollow : t.cutoff);
  }

  return {
    types: Object.keys(modes),

    press() {
      if (!enabled) return;
      ensureAudio();
      const t = now();
      intensity.bump(t);
      mode().keyDown(t + config.keyLead);
    },
    release() {
      if (!enabled || !audio) return;
      const t = now();
      mode().keyUp?.(t + config.keyLead, intensity.levelAt(t));
    },

    ensureAudio,
    // Off fades out, then stops the audio clock: nothing plays or uses CPU until it is turned back on.
    setEnabled(on) {
      enabled = on;
      if (!audio) return;
      clearTimeout(suspendTimer);
      applyVolume();
      if (on) audio.ctx.resume();
      else suspendTimer = setTimeout(() => audio.ctx.suspend(), 250);
    },
    // 'suspended' while on = the WebView blocks audio until the window is clicked.
    get audioState() { return audio?.ctx.state ?? 'none'; },
    get intensity() { return audio ? intensity.levelAt(now()) : 0; },

    get type() { return type; },
    setType(t) {
      type = t;
      applyMaster();
    },
    get preset() { return mode().preset; },
    get modeDebug() { return mode().debug ?? {}; },
    applyPreset(t, name) { modes[t].applyPreset(name); },
    setVolume(gain) {
      volume = gain;
      applyVolume();
    },
    setTranspose(n) {
      transpose = n;
      if (audio) for (const [t, m] of Object.entries(modes)) m.setTranspose(pitchOf(t));
    },
    setBrightness(hz) {
      brightness = hz;
      applyMaster();
    },
  };
}

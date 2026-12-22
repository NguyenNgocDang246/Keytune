import { createOutput } from '../audio/output.js';
import { createIntensity } from './intensity.js';
import { startTicker } from './ticker.js';
import { clamp } from '../util/math.js';

// What every sound type shares: AudioContext, output chain, typing intensity, the tick.
// Everything type-specific lives in a mode (see modes/index.js).
export function createEngine(config, modes) {
  const state = {
    enabled: true,
    type: config.defaultType,
    volume: config.output.volume,
    transpose: config.transpose.default,
    brightness: config.brightness.default,
    burstSounded: false,
  };
  let stats = { intensity: 0, layers: {} };
  let audio = null, compressionFor = null, suspendTimer = 0;

  const activeMode = () => modes[state.type];

  function ensureAudio() {
    if (!state.enabled) return;
    if (audio) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    audio = { ctx, output: createOutput(ctx, config), intensity: createIntensity(config.intensity) };
    audio.output.setVolume(state.volume);
    for (const mode of Object.values(modes)) mode.start(audio, state.transpose);
    ctx.resume();
    startTicker(config.scheduler.intervalMs, tick);
  }

  function tick() {
    const { ctx, output, intensity } = audio;
    const now = ctx.currentTime;
    intensity.update(now);
    for (const [type, mode] of Object.entries(modes)) mode.tick?.(now, type === state.type);

    const mode = activeMode();
    if (compressionFor !== state.type) {
      compressionFor = state.type;
      output.setCompression(mode.compress !== false);
    }
    const hi = state.brightness, lo = hi * config.brightness.minRatio;
    output.setCutoff(mode.cutoff(now, hi, lo));
    stats = { intensity: intensity.level, layers: {}, ...mode.status?.() };
  }

  // A burst of echo keys (Vietnamese IME) counts as one key press and makes at most one sound.
  function handleKey(ev) {
    if (!state.enabled) return;
    ensureAudio();
    const now = audio.ctx.currentTime;
    if (!ev.echo) {
      audio.intensity.bump(now);
      state.burstSounded = false;
    }
    if (activeMode().keyDown(ev, now, !state.burstSounded)) state.burstSounded = true;
  }

  function handleKeyUp() {
    if (audio && state.enabled) activeMode().keyUp?.(audio.ctx.currentTime);
  }

  // Off fades out, then stops the audio clock: nothing plays or uses CPU until it is turned back on.
  function setEnabled(on) {
    state.enabled = on;
    if (!audio) return;
    clearTimeout(suspendTimer);
    audio.output.setVolume(on ? state.volume : 0);
    if (on) audio.ctx.resume();
    else suspendTimer = setTimeout(() => audio.ctx.suspend(), 250);
  }

  return {
    modes,
    get stats() { return stats; },
    types: Object.keys(modes),
    handleKey,
    handleKeyUp,
    ensureAudio,
    get enabled() { return state.enabled; },
    setEnabled,
    get started() { return !!audio; },
    // 'suspended' = the browser blocks audio until the user clicks the page.
    get audioState() { return audio?.ctx.state ?? 'none'; },

    get type() { return state.type; },
    setType(type) {
      activeMode().leave?.();
      state.type = type;
    },
    get preset() { return activeMode().preset; },
    presetFor: (type) => modes[type].preset,
    applyPreset(name, type = state.type) { modes[type].applyPreset(name); },

    get volume() { return state.volume; },
    setVolume(v) {
      state.volume = v;
      if (state.enabled) audio?.output.setVolume(v);
    },
    get transpose() { return state.transpose; },
    setTranspose(n) {
      state.transpose = clamp(Math.round(n), config.transpose.min, config.transpose.max);
      if (audio) for (const mode of Object.values(modes)) mode.setTranspose(state.transpose);
    },
    get brightness() { return state.brightness; },
    setBrightness(hz) { state.brightness = clamp(hz, config.brightness.min, config.brightness.max); },
  };
}

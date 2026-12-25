import { createOutput } from './audio/output.js';
import { createIntensity } from './intensity.js';
import { createPlayer } from './player.js';

export { parsePresets } from './presets.js';
export { NOTE_NAMES, pitchClass } from './util/theory.js';

// The sound side: one sound per press/release signal. It does not know where the signals come from.
export function createEngine(config) {
  const intensity = createIntensity(config.intensity);
  const player = createPlayer(config);
  let enabled = true, presets = {}, presetName = null;
  let volume = 0, transpose = config.transpose.default, brightness = config.brightness.default;
  let audio = null, suspendTimer = 0;

  const now = () => audio.ctx.currentTime;

  function ensureAudio() {
    if (!enabled) return;
    if (audio) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    audio = { ctx, output: createOutput(ctx, config) };
    player.start(audio);
    applyVolume();
    applyMaster();
    ctx.resume();
  }

  function applyVolume() {
    audio?.output.setVolume(enabled ? volume : 0);
  }

  function applyMaster() {
    const p = presets[presetName];
    if (!audio || !p) return;
    audio.output.setCompression(p.compress);
    audio.output.setCutoff(p.brightnessFollow ? brightness * p.brightnessFollow : p.cutoff);
  }

  return {
    press() {
      if (!enabled) return;
      ensureAudio();
      const t = now();
      intensity.bump(t);
      player.press(t + config.keyLead);
    },
    release() {
      if (!enabled || !audio) return;
      const t = now();
      player.release(t + config.keyLead, intensity.levelAt(t));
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

    // presets: { name: preset } from parsePresets.
    setPresets(map) {
      presets = map;
      player.setPresets(map);
      applyMaster();
    },
    get preset() { return presetName; },
    setPreset(name) {
      presetName = name;
      player.setPreset(name);
      applyMaster();
    },
    get debug() { return player.debug; },
    setVolume(gain) {
      volume = gain;
      applyVolume();
    },
    setTranspose(n) {
      transpose = n;
      player.setTranspose(n);
    },
    setBrightness(hz) {
      brightness = hz;
      applyMaster();
    },
  };
}

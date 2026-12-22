import { createScenes } from './scenes.js';
import { jitter } from '../../util/math.js';

// The scene follows typing intensity; when typing stops it settles to its idle level, then fades out (unless persist).
export function createNatureMode(config) {
  const nature = config.types.nature;
  const mixes = {};
  let preset = nature.defaultPreset;
  let scenes = null, output = null, bus = null, intensity = null;
  let lastFxAt = 0, busScene = null;

  function mixOf(name) {
    if (!mixes[name]) {
      const scene = nature.presets[name], vol = {}, rate = {};
      for (const [k, part] of Object.entries(scene.parts)) {
        vol[k] = part.vol;
        if (part.rate != null) rate[k] = part.rate;
      }
      mixes[name] = { vol, rate, keys: { ...scene.keys } };
    }
    return mixes[name];
  }

  function sceneStrength(now) {
    const scene = nature.presets[preset];
    if (!intensity.started) return null;
    if (!scene.persist && intensity.idle(now) >= config.intensity.silenceSec) return null;
    const idle = scene.idle ?? nature.idleLevel;
    return idle + (1 - idle) * intensity.level;
  }

  return {
    get preset() { return preset; },
    applyPreset(name) { preset = name; },

    start(audio, transpose) {
      ({ output, intensity } = audio);
      bus = output.addBus(nature.bus.sends, 0);
      scenes = createScenes(audio.ctx, bus, nature, config.theory);
      scenes.setTranspose(transpose);
    },

    setTranspose(n) { scenes.setTranspose(n); },

    keyDown(ev, now, canSound) {
      if (!canSound || now - lastFxAt < nature.minGap) return false;
      lastFxAt = now;
      scenes.interact(now + config.keyLead, jitter(intensity.softening(), config.velocityJitter), mixOf(preset));
      return true;
    },

    tick(now, active) {
      const x = active ? sceneStrength(now) : null;
      const scene = x === null ? null : preset;
      if (scene && scene !== busScene) {
        busScene = scene;
        output.fade(bus, nature.bus.gain * nature.presets[scene].gain, 1.5);
      }
      scenes.update(now, scene, x ?? 0, scene ? mixOf(scene) : null);
    },

    cutoff: (now, hi) => hi,
    play: (name, v, level) => scenes.play(name, v, level),
  };
}

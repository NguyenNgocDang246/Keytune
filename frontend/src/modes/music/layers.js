export const LAYERS = ['pad', 'bass', 'comp', 'drums', 'answer'];

// Typing intensity decides how many layers play. Off thresholds sit below on thresholds so layers don't flicker.
export function createLayers(thresholds, intensity, { settleSec, silenceSec }) {
  const on = Object.fromEntries(LAYERS.map((k) => [k, false]));
  const offAt = Object.fromEntries(LAYERS.map((k) => [k, -1e9]));
  const reached = (k) => intensity.level >= (on[k] ? thresholds[k].off : thresholds[k].on);

  return {
    on,

    // Returns the layers that just changed: [[name, on?], …]
    update(now, padEnabled, active) {
      const idle = intensity.idle(now);
      const awake = active && idle < settleSec;
      const want = {
        pad: active && intensity.started && padEnabled && idle < silenceSec,
        bass: awake && reached('bass'),
        comp: awake && reached('comp'),
        drums: awake && reached('drums'),
        answer: awake && reached('answer'),
      };
      const changes = [];
      for (const k of LAYERS) {
        if (want[k] === on[k]) continue;
        on[k] = want[k];
        if (!want[k]) offAt[k] = now;
        changes.push([k, want[k]]);
      }
      return changes;
    },

    // Still needs notes: on, or fading out.
    audible: (k, now) => on[k] || now < offAt[k] + thresholds.rampSec * 1.5,
  };
}

// Typing intensity 0..1: each key adds to it, it decays over time. A long pause drops it so typing builds up again.
export function createIntensity({ perKey, tau, settleSec, settleLevel, fastSoftening }) {
  let level = 0, lastUpdate = 0, lastKeyAt = -1e9, started = false;

  function decay(now) {
    level *= Math.exp(-Math.max(0, now - lastUpdate) / tau);
    lastUpdate = now;
  }

  return {
    get level() { return level; },
    get started() { return started; },
    idle: (now) => now - lastKeyAt,
    // 1 when typing slowly, smaller when fast: sounds get softer and shorter.
    softening: () => 1 - fastSoftening * level,

    bump(now) {
      decay(now);
      level += perKey * (1 - level);
      lastKeyAt = now;
      started = true;
    },

    update(now) {
      decay(now);
      if (now - lastKeyAt >= settleSec) level = Math.min(level, settleLevel);
    },
  };
}

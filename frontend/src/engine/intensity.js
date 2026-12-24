// Typing density 0..1, computed when read: no timer needed.
export function createIntensity({ perKey, tau }) {
  let level = 0, at = 0;

  const levelAt = (now) => level * Math.exp(-Math.max(0, now - at) / tau);

  return {
    levelAt,
    bump(now) {
      const l = levelAt(now);
      level = l + perKey * (1 - l);
      at = now;
    },
  };
}

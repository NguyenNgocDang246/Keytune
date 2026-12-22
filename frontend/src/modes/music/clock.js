// 16th-note clock on AudioContext time. Pure logic: anything can drive advance().
export function createClock(bpm) {
  let stepDur = 60 / bpm / 4;
  let next = 0, step = 0;

  return {
    get stepDur() { return stepDur; },
    get nextTime() { return next; },
    setBpm(bpm) { stepDur = 60 / bpm / 4; },
    start(t) { next = t; step = 0; },

    advance(now, lookahead, onStep) {
      if (next < now - 0.25) next = now + 0.01;
      while (next < now + lookahead) {
        onStep(step, next);
        next += stepDur;
        step++;
      }
    },

    gridAfter(t, k = 1) {
      let g = next;
      while (g - stepDur > t) g -= stepDur;
      while (g <= t) g += stepDur;
      return g + (k - 1) * stepDur;
    },

    stepsFromNext: (t) => Math.round((t - next) / stepDur),
  };
}

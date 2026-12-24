import { rand } from '../util/math.js';

// window.keytune: helpers for the page console, in every build. Simulated typing sends the same press/release
// signals as the keyboard hook, straight to the engine.
export function exposeConsole(engine) {
  let stopRun = null;

  const api = {
    engine,

    // Starting a new run stops the previous one.
    simulate({ cps = 8, seconds = 10 } = {}) {
      stopRun?.();
      return new Promise((resolve) => {
        const id = setInterval(() => {
          engine.press();
          setTimeout(() => engine.release(), rand(70, 130));
        }, 1000 / cps);
        const timer = setTimeout(done, seconds * 1000);
        function done() {
          clearInterval(id);
          clearTimeout(timer);
          stopRun = null;
          resolve();
        }
        stopRun = done;
      });
    },

    stopSimulate() { stopRun?.(); },
    get simulating() { return stopRun !== null; },
  };
  window.keytune = api;
  return api;
}

import { normalizeKey } from '../input/normalize.js';
import { rand } from '../util/math.js';

// window.keytune: helpers for the page console, in every build.
export function exposeConsole(engine, config) {
  let stopRun = null;

  const api = {
    CONFIG: config,
    engine,
    normalizeKey,

    // Starting a new run stops the previous one.
    simulate({ text = '', cps = 8, seconds = 10, random = false } = {}) {
      stopRun?.();
      const pool = 'asdfghjkl qwertyuiop zxcvbnm asdf jkl, qwer. ';
      let i = 0;
      return new Promise((resolve) => {
        const id = setInterval(() => {
          const ch = random ? pool[Math.floor(Math.random() * pool.length)] : text[i++ % text.length];
          const ev = normalizeKey(ch === '\n' ? 'Enter' : ch, '', performance.now());
          if (!ev) return;
          engine.handleKey(ev);
          setTimeout(() => engine.handleKeyUp(), rand(70, 130));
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

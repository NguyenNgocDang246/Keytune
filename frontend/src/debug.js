import { normalizeKey } from './input/normalize.js';
import { rand } from './util/math.js';

// From the console: keytune.simulate({ random: true, cps: 30, seconds: 15 })
export function exposeDebug(engine, config) {
  window.keytune = {
    CONFIG: config,
    engine,
    normalizeKey,

    simulate({ text = '', cps = 8, seconds = 10, random = false } = {}) {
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
        setTimeout(() => { clearInterval(id); resolve(); }, seconds * 1000);
      });
    },
  };
}

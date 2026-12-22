import { normalizeKey } from './normalize.js';

// Every key source feeds into this. ev.echo = synthetic IME key arriving right after the previous one.
export function createKeyStream(echoMs) {
  const downListeners = [], upListeners = [];
  const held = new Set();
  let lastDown = -1e9, lastUp = -1e9;

  return {
    onKey: (fn) => downListeners.push(fn),
    onKeyUp: (fn) => upListeners.push(fn),

    down(key, code, t) {
      const ev = normalizeKey(key, code, t);
      if (!ev) return;
      ev.echo = t - lastDown < echoMs;
      lastDown = t;
      held.add(code);
      downListeners.forEach((fn) => fn(ev));
    },

    up(code, t) {
      if (!held.delete(code)) return;
      const echo = t - lastUp < echoMs;
      lastUp = t;
      if (!echo) upListeners.forEach((fn) => fn({ type: 'up', t }));
    },
  };
}

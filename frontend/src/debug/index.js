import { exposeConsole } from './console.js';
import { mountPanel } from './panel.js';
import { trace } from './trace.js';

const SAMPLE = 'the quick brown fox jumps over the lazy dog while soft music plays ';

// Debug mode: a `wails build -debug` or `wails dev` build, or the page opened with ?debug.
async function isDebugMode() {
  if (new URLSearchParams(location.search).has('debug')) return true;
  try {
    const env = await window.runtime?.Environment?.();
    return env?.buildType === 'debug' || env?.buildType === 'dev';
  } catch {
    return false;
  }
}

export async function startDebug(engine, config) {
  const helpers = exposeConsole(engine, config);
  if (!(await isDebugMode())) return;

  trace.on = true;
  window.runtime?.WindowSetTitle('Keytune (debug)');
  window.runtime?.WindowSetSize(820, 900);
  mountPanel(engine, [
    { group: 'Test', label: 'Type 20 s', run: () => helpers.simulate({ text: SAMPLE, cps: 6, seconds: 20 }) },
    { group: 'Test', label: 'Type fast 20 s', run: () => helpers.simulate({ random: true, cps: 12, seconds: 20 }) },
    { group: 'Test', label: 'Stop typing', run: () => helpers.stopSimulate() },
    { group: 'Test', label: 'Clear log', run: () => trace.clear() },
  ]);
}

import { exposeConsole } from './console.js';
import { mountPanel } from './panel.js';

// Debug mode: a `wails build -debug` or `wails dev` build.
async function isDebugMode() {
  try {
    const env = await window.runtime?.Environment?.();
    return env?.buildType === 'debug' || env?.buildType === 'dev';
  } catch {
    return false;
  }
}

// The panel is for listening to the sound; everything else is tested without it.
export async function startDebug(engine) {
  const helpers = exposeConsole(engine);
  if (!(await isDebugMode())) return;

  window.runtime?.WindowSetTitle('Keytune (debug)');
  window.runtime?.WindowSetSize(820, 900);
  mountPanel(engine, [
    { group: 'Test', label: 'Type 20 s', run: () => helpers.simulate({ cps: 6, seconds: 20 }) },
    { group: 'Test', label: 'Type fast 20 s', run: () => helpers.simulate({ cps: 12, seconds: 20 }) },
    { group: 'Test', label: 'Stop typing', run: () => helpers.stopSimulate() },
  ]);
}

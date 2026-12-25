export const onPress = (fn) => window.runtime.EventsOn('key:down', fn);
export const onRelease = (fn) => window.runtime.EventsOn('key:up', fn);
export const onPowerToggle = (fn) => window.runtime.EventsOn('power:toggle', fn);

let queue = Promise.resolve(true);

// Calls into Go may finish out of order, so quick on/off clicks are applied one after another.
// Resolves to false when the keyboard hook could not be installed.
export function setPower(on) {
  queue = queue.then(() => window.go.main.App.SetPower(on)).then(() => true, () => false);
  return queue;
}

// → { presets: [{ name, settings, voices: [{ name, json }] }], errors: [text] }: the sounds folder, as raw JSON.
export async function loadPresets() {
  try {
    const r = await window.go.main.App.LoadPresets();
    return { presets: r?.presets ?? [], errors: r?.errors ?? [] };
  } catch (e) {
    return { presets: [], errors: [`Couldn't read the sounds folder: ${e?.message ?? e}`] };
  }
}

export const reportPresetErrors = (errors) => window.go.main.App.ReportPresetErrors(errors).catch(() => {});

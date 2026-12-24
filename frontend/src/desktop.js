// Bridge to the Go side. Key signals come in without any key information; power goes out.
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

// Bridge to the Go side (app.go). Keys arrive shaped like a KeyboardEvent {key, code}.
export const isDesktop = () => typeof window.runtime?.EventsOn === 'function';

export function listenDesktopKeys(stream) {
  window.runtime.EventsOn('key', (e) => (e.up ? stream.up(e.code, e.t) : stream.down(e.key, e.code, e.t)));
}

// Rejects when the hook cannot be installed. Off removes the hook, so no key is read at all.
export const setDesktopListening = (on) => window.go.main.App.SetListening(on);

// "Turn off / Turn on" in the tray menu.
export const onTrayToggle = (fn) => window.runtime.EventsOn('power:toggle', fn);

// Bridge to the Go side. Keys arrive shaped like a KeyboardEvent {key, code}.
export const isDesktop = () => typeof window.runtime?.EventsOn === 'function';

export function listenDesktopKeys(stream) {
  window.runtime.EventsOn('key', (e) => (e.up ? stream.up(e.code, e.t) : stream.down(e.key, e.code, e.t)));
}

// Rejects when the hook cannot be installed.
export const setDesktopListening = (on) => window.go.main.App.SetListening(on);

export const onTrayToggle = (fn) => window.runtime.EventsOn('power:toggle', fn);

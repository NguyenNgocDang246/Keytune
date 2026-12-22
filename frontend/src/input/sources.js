import { listenWebKeys } from './web-keys.js';
import { isDesktop, listenDesktopKeys, onTrayToggle, setDesktopListening } from './desktop.js';

// Where keys come from: the system-wide hook on desktop, otherwise keys pressed while this page has focus.
// The hook already sees keys typed into this window, so on desktop the page is only the fallback.
export function createKeySources(stream) {
  const desktop = isDesktop();
  let systemWide = desktop;
  let queue = Promise.resolve();

  if (desktop) listenDesktopKeys(stream);
  else listenWebKeys(window, stream);

  async function apply(on) {
    if (!systemWide) return;
    try {
      await setDesktopListening(on);
    } catch {
      systemWide = false;
      listenWebKeys(window, stream);
    }
  }

  return {
    desktop,
    get systemWide() { return systemWide; },
    // Calls into Go may finish out of order, so quick on/off clicks are applied one after another.
    setListening(on) {
      queue = queue.then(() => apply(on));
      return queue;
    },
    onToggleRequest(fn) {
      if (desktop) onTrayToggle(fn);
    },
  };
}

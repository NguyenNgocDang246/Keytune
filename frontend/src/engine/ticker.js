// Page timers are throttled to ~1/s when the window is hidden or minimized; Worker timers are not.
export function startTicker(intervalMs, onTick) {
  try {
    const source = `setInterval(() => postMessage(0), ${intervalMs});`;
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    worker.onmessage = onTick;
  } catch {
    setInterval(onTick, intervalMs);
  }
}

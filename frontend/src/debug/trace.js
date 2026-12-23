// Event log for the debug panel. Off outside debug mode, where emit returns at once.
export const trace = {
  on: false,
  events: [],
  count: 0,
  emit(tag, text) {
    if (!this.on) return;
    this.events.push({ at: performance.now() / 1000, tag, text });
    if (this.events.length > 200) this.events.shift();
    this.count++;
  },
  clear() {
    this.events.length = 0;
    this.count++;
  },
};

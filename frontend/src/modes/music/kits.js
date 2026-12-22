export const hum = () => (Math.random() - 0.5) * 0.008;
const accent = () => 0.8 + Math.random() * 0.3;

// Drum patterns by 16th position in the bar (bar = 0..15), lv = typing intensity.
// swingAt(bar): delay of the off-beat 8ths from the preset's swing.
export const KITS = {
  soft(bar, t, lv, { drums, swingAt }) {
    if (bar === 0) drums.kick(t, 0.9);
    if (bar === 8 && lv > 0.7) drums.kick(t, 0.55);
    if (bar % 2 === 0) drums.shaker(t + swingAt(bar) + hum(), (bar % 4 === 2 ? 1 : 0.6) * accent());
    else if (lv > 0.75 && Math.random() < 0.25) drums.shaker(t + hum(), 0.35);
    if ([3, 6, 11, 14].includes(bar) && Math.random() < 0.2) drums.wood(t + hum(), 0.7);
  },

  lofi(bar, t, lv, { drums, swingAt }) {
    const swing = swingAt(bar);
    if (bar === 0) drums.lofiKick(t, 0.9);
    if (bar === 10 && Math.random() < 0.7) drums.lofiKick(t + swing, 0.6);
    if (bar === 7 && lv > 0.75 && Math.random() < 0.3) drums.lofiKick(t + hum(), 0.4);
    if (bar === 4 || bar === 12) drums.snare(t + hum(), 0.8 * (0.9 + Math.random() * 0.2));
    if (bar === 15 && Math.random() < 0.15) drums.snare(t + hum(), 0.3);
    if (bar % 2 === 0) drums.hat(t + swing + hum(), (bar % 4 === 0 ? 0.6 : 1) * accent());
  },

  minimal(bar, t, lv, { drums, swingAt }) {
    if (bar % 2 === 0) drums.shaker(t + swingAt(bar) + hum(), (bar % 4 === 2 ? 0.8 : 0.5) * accent());
  },
};

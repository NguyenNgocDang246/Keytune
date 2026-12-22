import { createNodes } from './nodes.js';

// Short sounds for the Keys and Nature modes. Also works on an OfflineAudioContext.
export function createVoiceKit(ctx, out, noise) {
  const { filter } = createNodes(ctx);

  function route(node, pan) {
    if (!pan) return node.connect(out);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node.connect(p);
    p.connect(out);
  }

  function envelope(g, t, peak, attack, tau) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + attack, tau);
    return t + attack + tau * 8;
  }

  function burst(t, { hz, q = 1, type = 'bandpass', peak, tau, att = 0.001, pan = 0 }) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = filter(type, hz, q), g = ctx.createGain();
    const end = envelope(g, t, peak, att, tau);
    s.connect(f); f.connect(g); route(g, pan);
    s.start(t, Math.random() * (noise.duration - 0.5));
    s.stop(end);
    s.onended = () => g.disconnect();
  }

  function tone(t, { hz, to = hz, glide = 0.03, peak, tau, att = 0.001, pan = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    // No glide → fixed frequency: a late-scheduled exponentialRamp sometimes makes Chrome emit a very loud blip.
    if (to === hz) o.frequency.value = hz;
    else {
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(to, t + glide);
    }
    const end = envelope(g, t, peak, att, tau);
    o.connect(g); route(g, pan);
    o.start(t);
    o.stop(end);
    o.onended = () => g.disconnect();
  }

  return { route, burst, tone };
}

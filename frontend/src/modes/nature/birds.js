import { rand, randInt } from '../../util/math.js';

export function createBirds(ctx, out) {
  // A whistle with slight vibrato: sine + frequency LFO.
  function whistle(t, { hz, to = hz, dur, peak, pan, vib = 0, vibHz = 25 }) {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = vibHz;
      lg.gain.value = hz * vib;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.015, dur / 3));
    g.gain.setValueAtTime(peak, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    p.pan.value = pan;
    o.connect(g); g.connect(p); p.connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
    o.onended = () => p.disconnect();
  }

  const SONGS = [
    function chirps(t, v, pan) {
      const base = rand(2000, 2800);
      for (let i = 0, at = t, n = 2 + randInt(4); i < n; i++) {
        const dur = rand(0.05, 0.1), hz = base * rand(0.9, 1.1);
        whistle(at, { hz, to: hz * rand(0.7, 1.4), dur, peak: 0.035 * v, pan });
        at += dur + rand(0.05, 0.1);
      }
    },
    function trill(t, v, pan) {
      let hz = rand(3200, 4000);
      for (let i = 0, n = 8 + randInt(7); i < n; i++) {
        whistle(t + i * 0.045, { hz, to: hz * 0.85, dur: 0.035, peak: 0.028 * v * (1 - i * 0.03), pan });
        hz *= 0.98;
      }
    },
    function twoNote(t, v, pan) {
      const hz = rand(1800, 2400);
      whistle(t, { hz, to: hz * 1.02, dur: 0.28, peak: 0.032 * v, pan, vib: 0.015, vibHz: 8 });
      whistle(t + 0.36, { hz: hz * 1.2, to: hz * 1.35, dur: 0.22, peak: 0.03 * v, pan, vib: 0.015, vibHz: 8 });
    },
    function falling(t, v, pan) {
      let hz = rand(3000, 3600);
      for (let i = 0, n = 4 + randInt(3); i < n; i++) {
        whistle(t + i * 0.14, { hz: hz * 1.15, to: hz * 0.9, dur: 0.09, peak: 0.03 * v, pan });
        hz *= 0.9;
      }
    },
    function canary(t, v, pan) {
      const hz = rand(2600, 3200);
      whistle(t, { hz, to: hz * 1.1, dur: 0.35, peak: 0.028 * v, pan, vib: 0.06, vibHz: 30 });
      for (let i = 0; i < 3; i++) whistle(t + 0.42 + i * 0.08, { hz: hz * 1.2, to: hz, dur: 0.05, peak: 0.025 * v, pan });
    },
  ];

  let last = -1;
  return {
    // A different song each time, never the one just sung.
    sing(t, v, pan) {
      last = (last + 1 + randInt(SONGS.length - 1)) % SONGS.length;
      SONGS[last](t, v, pan);
    },
  };
}

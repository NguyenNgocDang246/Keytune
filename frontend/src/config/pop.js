// Each key plays a random one-shot from the bank. weight: how often it is picked.
// Voices are in modes/pop/voices.js.
export const pop = {
  label: 'Pop',
  defaultPreset: 'bubbles',
  presets: {
    bubbles: {
      label: 'Bubbles', hint: 'Bubbles, pops, claps and wooden plinks', level: 0.9, sends: [0.12, 0.3],
      voices: [
        { voice: 'bubble', weight: 3 }, { voice: 'pop', weight: 3 },
        { voice: 'boing', weight: 1 }, { voice: 'woodblock', weight: 2 },
        { voice: 'clap', weight: 1.5 }, { voice: 'shaker', weight: 1.5 },
        { voice: 'kalimba', weight: 2.5 }, { voice: 'marimba', weight: 2.5 },
        { voice: 'tom', weight: 1 }, { voice: 'stab', weight: 0.8 },
      ],
    },
    glass: {
      label: 'Glass', hint: 'Bells, chimes, droplets and shimmer', level: 0.62, sends: [0.2, 0.55],
      voices: [
        { voice: 'bell', weight: 2 }, { voice: 'ping', weight: 3 },
        { voice: 'chimes', weight: 1.2 }, { voice: 'bowl', weight: 0.6 },
        { voice: 'droplet', weight: 3 }, { voice: 'celesta', weight: 3 },
        { voice: 'sparkle', weight: 1 }, { voice: 'glimmer', weight: 1 },
        { voice: 'whoosh', weight: 0.6 },
      ],
    },
    synth: {
      label: 'Synth', hint: 'Bleeps, zaps, arps and drops', level: 1, sends: [0.25, 0.25],
      voices: [
        { voice: 'bleep', weight: 3 }, { voice: 'zap', weight: 1.5 },
        { voice: 'laser', weight: 1 }, { voice: 'arp', weight: 1.2 },
        { voice: 'sawStab', weight: 0.8 }, { voice: 'drop', weight: 0.6 },
        { voice: 'riser', weight: 0.5 }, { voice: 'blip', weight: 3 },
        { voice: 'robot', weight: 1 }, { voice: 'kickHat', weight: 1.5 },
      ],
    },
  },
  // Pitched voices pick a note of this scale in this range (before Pitch): any mix of them is consonant.
  theory: { tonicMidi: 60, scale: [0, 2, 4, 7, 9] },
  register: [60, 81],
  maxVoices: 10,
  listenGapSec: 1.3,

  // How this type uses the shared controls and master chain.
  // As loud as the other types at the same Volume (measured per sound, see README).
  gain: 0.21,
  // Fully: every note stays on the scale, and the Pitch slider can show the key.
  pitchFollow: 1,
  // The master lowpass is Brightness times this: these sounds want a lot of top end.
  brightnessFollow: 2,
  compress: true,
};

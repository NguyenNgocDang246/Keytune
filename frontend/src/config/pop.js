// Each key plays a random one-shot from the bank. weight: how often · size: 1 short … 3 big (rarer when typing fast)
// Voices are in modes/pop/voices.js.
export const pop = {
  label: 'Pop',
  defaultPreset: 'bubbles',
  presets: {
    bubbles: {
      label: 'Bubbles', hint: 'Bubbles, pops, claps and wooden plinks', sends: [0.12, 0.3],
      voices: [
        { voice: 'bubble', weight: 3, size: 1 }, { voice: 'pop', weight: 3, size: 1 },
        { voice: 'boing', weight: 1, size: 2 }, { voice: 'woodblock', weight: 2, size: 1 },
        { voice: 'clap', weight: 1.5, size: 1 }, { voice: 'shaker', weight: 1.5, size: 1 },
        { voice: 'kalimba', weight: 2.5, size: 2 }, { voice: 'marimba', weight: 2.5, size: 1 },
        { voice: 'tom', weight: 1, size: 2 }, { voice: 'stab', weight: 0.8, size: 3 },
      ],
    },
    glass: {
      label: 'Glass', hint: 'Bells, chimes, droplets and shimmer', sends: [0.2, 0.55],
      voices: [
        { voice: 'bell', weight: 2, size: 2 }, { voice: 'ping', weight: 3, size: 1 },
        { voice: 'chimes', weight: 1.2, size: 2 }, { voice: 'bowl', weight: 0.6, size: 3 },
        { voice: 'droplet', weight: 3, size: 1 }, { voice: 'celesta', weight: 3, size: 1 },
        { voice: 'sparkle', weight: 1, size: 2 }, { voice: 'glimmer', weight: 1, size: 2 },
        { voice: 'whoosh', weight: 0.6, size: 3 },
      ],
    },
    synth: {
      label: 'Synth', hint: 'Bleeps, zaps, arps and drops', sends: [0.25, 0.25],
      voices: [
        { voice: 'bleep', weight: 3, size: 1 }, { voice: 'zap', weight: 1.5, size: 1 },
        { voice: 'laser', weight: 1, size: 2 }, { voice: 'arp', weight: 1.2, size: 2 },
        { voice: 'sawStab', weight: 0.8, size: 3 }, { voice: 'drop', weight: 0.6, size: 3 },
        { voice: 'riser', weight: 0.5, size: 3 }, { voice: 'blip', weight: 3, size: 1 },
        { voice: 'robot', weight: 1, size: 2 }, { voice: 'kickHat', weight: 1.5, size: 1 },
      ],
    },
  },
  // Pitched voices pick a pentatonic note in this range (before Pitch).
  register: [60, 81],
  busGain: 0.9,
  maxVoices: 10,
  // Typing fast: softer and shorter, and big sounds get rarer.
  denseSoftening: 0.35, denseShortening: 0.4, bigFade: 0.8,
  // The master lowpass follows Brightness, at this multiple: these sounds want a lot of top end.
  brightnessScale: 2,
  listenGapSec: 1.3,
};

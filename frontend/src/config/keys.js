// Parameters fitted from real keyboard recordings.
// hit: impact, filtered noise bands {hz, q, peak, tau} · down: resonance after impact [Hz, tau, level]
// up: key release {hit, modes}, ~9–12 dB quieter than the press
export const keys = {
  label: 'Mech keys',
  defaultPreset: 'linearCrisp',
  presets: {
    linearCrisp: { label: 'Crisp linear', hint: 'Linear switches: a clean, tight click', level: 1.35,
      hit: [{ hz: 150, q: 1.2, peak: 0.0799, tau: 0.025 }, { hz: 300, q: 1.2, peak: 0.0223, tau: 0.025 }, { hz: 500, q: 2.0, peak: 0.915, tau: 0.004 }, { hz: 500, q: 1.2, peak: 0.0835, tau: 0.012 }, { hz: 500, q: 1.2, peak: 0.0569, tau: 0.025 }, { hz: 1800, q: 2.0, peak: 0.678, tau: 0.004 }, { hz: 2500, q: 2.0, peak: 0.418, tau: 0.004 }, { hz: 3500, q: 2.0, peak: 0.243, tau: 0.004 }],
      down: [[510, 0.0098, 0.0111], [1746, 0.0027, 0.228], [1939, 0.0023, 0.151], [4711, 0.0035, 0.111]],
      up: { hit: [{ hz: 150, q: 1.2, peak: 0.0466, tau: 0.025 }, { hz: 300, q: 1.2, peak: 0.0292, tau: 0.025 }, { hz: 500, q: 2.0, peak: 0.126, tau: 0.004 }, { hz: 500, q: 1.2, peak: 0.0856, tau: 0.012 }, { hz: 800, q: 2.0, peak: 0.348, tau: 0.004 }, { hz: 1200, q: 2.0, peak: 0.288, tau: 0.004 }, { hz: 2500, q: 2.0, peak: 0.136, tau: 0.004 }, { hz: 3500, q: 2.0, peak: 0.198, tau: 0.004 }],
            modes: [[1471, 0.0045, 0.0395], [1951, 0.0029, 0.121], [2256, 0.0025, 0.104]] } },
    linearSoft: { label: 'Soft linear', hint: 'Linear switches in a foam-dampened board: soft and round', level: 1,
      hit: [{ hz: 150, q: 1.2, peak: 0.0744, tau: 0.012 }, { hz: 150, q: 1.2, peak: 0.202, tau: 0.025 }, { hz: 300, q: 1.2, peak: 0.0501, tau: 0.025 }, { hz: 500, q: 2.0, peak: 0.853, tau: 0.004 }, { hz: 800, q: 2.0, peak: 0.594, tau: 0.004 }, { hz: 800, q: 1.2, peak: 0.0498, tau: 0.012 }, { hz: 1200, q: 2.0, peak: 0.68, tau: 0.004 }, { hz: 1800, q: 0.8, peak: 0.205, tau: 0.002 }, { hz: 2500, q: 2.0, peak: 0.869, tau: 0.004 }, { hz: 7000, q: 0.8, peak: 0.209, tau: 0.002 }],
      down: [[135, 0.0167, 0.0173], [457, 0.0076, 0.0224], [1723, 0.002, 0.287], [2098, 0.0044, 0.204], [2408, 0.0039, 0.239]],
      up: { hit: [{ hz: 150, q: 1.2, peak: 0.0493, tau: 0.025 }, { hz: 300, q: 1.2, peak: 0.07, tau: 0.025 }, { hz: 500, q: 1.2, peak: 0.0475, tau: 0.012 }, { hz: 800, q: 0.8, peak: 0.584, tau: 0.002 }, { hz: 800, q: 2.0, peak: 0.102, tau: 0.004 }, { hz: 1200, q: 2.0, peak: 0.284, tau: 0.004 }, { hz: 1800, q: 0.8, peak: 0.146, tau: 0.002 }, { hz: 1800, q: 2.0, peak: 0.204, tau: 0.004 }, { hz: 3500, q: 2.0, peak: 0.0403, tau: 0.004 }],
            modes: [[1037, 0.004, 0.0312], [2555, 0.005, 0.0507], [2836, 0.0048, 0.0532]] } },
    tactileClack: { label: 'Clacky tactile', hint: 'Tactile switches in a plastic case: clacky, more ringing', level: 1.3,
      hit: [{ hz: 500, q: 1.2, peak: 0.164, tau: 0.025 }, { hz: 1200, q: 2.0, peak: 0.278, tau: 0.004 }, { hz: 1200, q: 1.2, peak: 0.222, tau: 0.025 }, { hz: 1800, q: 1.2, peak: 0.248, tau: 0.025 }, { hz: 7000, q: 0.8, peak: 0.263, tau: 0.002 }],
      down: [[1605, 0.0019, 0.158], [1863, 0.0023, 0.278], [2297, 0.0024, 0.165]],
      up: { hit: [{ hz: 800, q: 1.2, peak: 0.0369, tau: 0.025 }, { hz: 1200, q: 1.2, peak: 0.0778, tau: 0.025 }, { hz: 1800, q: 1.2, peak: 0.173, tau: 0.025 }, { hz: 3500, q: 2.0, peak: 0.181, tau: 0.004 }, { hz: 3500, q: 1.2, peak: 0.125, tau: 0.025 }],
            modes: [[135, 0.0155, 0.0365], [3029, 0.0087, 0.0167]] } },
  },
  // A release right after another press (rollover) is dropped; the faster the typing, the quieter releases get.
  release: { maskMs: 35, fastDuck: 0.5 },
  sends: [0, 0.12], // delay, reverb

  // How this type uses the shared controls and master chain.
  // As loud as the other types at the same Volume (measured per sound, see README). Clicks peak high for how loud
  // they sound, so this is about as far up as they go before the limiter bends them.
  gain: 1.45,
  // Half of Pitch: switch noise shifted a lot no longer sounds like a keyboard.
  pitchFollow: 0.5,
  // 0 = Brightness is not used (its slider hides): the master lowpass stays almost fully open at cutoff.
  brightnessFollow: 0, cutoff: 14000,
  // Rapid key clicks make the master compressor pump, so keys come out uneven.
  compress: false,
};

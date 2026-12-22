// gain: balances loudness between scenes · idle: strength while not typing · persist: never fades out
// beds: continuous layers {name: scale}
// auto: spontaneous events {event: [per second when idle, added at densest typing, exponent]};
//       exponent > 1 = almost only when typing very densely
// keys: sounds on key press {event: weight} · link: event shares the volume of another part
// parts: default volume / rate per part (vol 0 = off)
export const nature = {
  label: 'Nature',
  defaultPreset: 'rain',
  presets: {
    rain: {
      label: 'Rain', hint: 'Steady rain in the background; each key is a raindrop, dense typing makes it pour, with the odd thunderclap',
      gain: 1.8, idle: 0.1, persist: true,
      beds: { rain: 1 },
      auto: { tick: [5, 80], raindrop: [0.3, 2], thunder: [0.008, 0.04, 2] },
      link: { tick: 'rain' },
      keys: { raindrop: 1 },
      parts: {
        rain:     { label: 'Rain', vol: 1 },
        heavy:    { label: 'Heavy rain', vol: 1 },
        raindrop: { label: 'Raindrops', vol: 1, rate: 1 },
        thunder:  { label: 'Thunder', vol: 1, rate: 1 },
      },
    },
    forest: {
      label: 'Forest', hint: 'Rustling leaves and birdsong (5 songs); each key rustles the leaves, now and then a bird sings',
      gain: 5.5,
      beds: {},
      auto: { bird: [0.1, 0.2], leaf: [0.2, 1.2] },
      keys: { leaf: 75, bird: 25 },
      parts: {
        bird: { label: 'Birdsong', vol: 1, rate: 1 },
        leaf: { label: 'Leaves', vol: 1, rate: 1 },
      },
    },
  },
  idleLevel: 0.15,
  minGap: 0.04,
  bus: { gain: 1.6, sends: [0, 0.3] },
};

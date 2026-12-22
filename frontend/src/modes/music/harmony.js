// Chord progression driven by the clock. Enter switches progression; a sentence end resolves to I.
export function createHarmony(music) {
  const span = 16 * music.barsPerChord;
  let section = 0, idx = 0, pos = 0;
  let force = false, resolve = false, pendingSection = null;
  const progression = () => music.progressions[section];

  const api = {
    get name() { return progression()[idx]; },
    get chord() { return music.chords[api.name]; },
    get pos() { return pos; },

    // Call exactly once per 16th step.
    step() {
      let changed = false;
      if (pos >= span || (force && pos % 4 === 0)) {
        if (pendingSection !== null) {
          section = pendingSection;
          pendingSection = null;
          idx = 0;
        } else if (resolve && progression().includes('I')) idx = progression().indexOf('I');
        else idx = (idx + 1) % progression().length;
        pos = 0; force = false; resolve = false; changed = true;
      } else if (resolve && pos > 0 && pos % 16 === 0) {
        resolve = false;
        const i = progression().indexOf('I');
        if (i >= 0 && api.name !== 'I') { idx = i; pos = 0; changed = true; }
      }
      return { changed, pos: pos++ };
    },

    nextSection() {
      pendingSection = (section + 1) % music.progressions.length;
      force = true;
      resolve = false;
    },

    requestResolve() {
      if (api.name !== 'I') resolve = true;
    },
  };
  return api;
}

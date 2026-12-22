# Keytune

Turn your typing into calm background sound.

Keytune listens to your keyboard and responds with generative music, mechanical keyboard sounds or a nature soundscape. The more you type, the richer it gets; when you stop, it settles back down. It is designed to sit quietly in the background while you work.

All audio is synthesized in real time with the Web Audio API. No samples are used.

## Features

- **Three sound types.** *Music* builds a small band around your typing, *Mech keys* gives every key press a mechanical switch sound, and *Nature* turns typing into rain or a forest.
- **System-wide on Windows.** The desktop app hears keys typed in any application. A browser version works inside its own page.
- **Runs in the background.** Closing the window keeps Keytune in the system tray. One click turns it on or off.
- **Private by design.** Keys are only used to trigger sound. They are never stored, logged or sent anywhere, and turning Keytune off removes the keyboard hook entirely.
- **IME-aware.** Vietnamese input methods (Unikey, EVKey) are handled, so a corrected character sounds once instead of several times.

## Getting started

### Desktop app (Windows)

Requirements: [Go](https://go.dev/dl/) 1.26.5 or newer, the [Wails](https://wails.io) v2 CLI and the Microsoft Edge WebView2 Runtime (preinstalled on Windows 10 and 11).

```sh
go install github.com/wailsapp/wails/v2/cmd/wails@latest   # once
wails dev      # run with live reload of the frontend
wails build    # produce build/bin/keytune.exe
```

Only one instance runs at a time: launching Keytune again brings the existing window to the front.

### Browser

The browser version only hears keys while its page has focus. The frontend uses native ES modules, so it must be served over HTTP rather than opened from disk:

```sh
python -m http.server -d frontend
```

Then open http://localhost:8000. While `wails dev` is running, the same frontend is also available at http://localhost:34115.

### Prototype

`prototype/index.html` is the original single-file version. It opens directly in a browser and is kept for reference only; it is no longer developed.

## Using Keytune

| Control | Description |
|---|---|
| **On / Off** | Turns Keytune off completely: the keyboard hook is removed and audio stops. The setting is remembered between launches. |
| **Sound** | Music, Mech keys or Nature. |
| **Preset** | Variations of the selected sound. Hover over a preset for details. |
| **Volume** | Master volume. *Pad* toggles the sustained background pad (Music only). |
| **Pitch** | Transposes every sound type. Defaults to the key of G. |
| **Brightness** | Ceiling of the master low-pass filter: lower is warmer, higher is brighter. Not used by Mech keys. |

The bar at the bottom shows typing density; in Music it also shows which layers are playing.

### Running in the background

Closing the window hides it; Keytune keeps running with an icon in the system tray. Windows may place new icons in the overflow area (the **^** arrow), from which you can drag it to the taskbar.

- **Left-click** the tray icon to open the window.
- **Right-click** for the menu: *Open Keytune*, *Turn off* / *Turn on* and *Quit*.
- The icon turns grey while Keytune is off.
- *Quit* in the tray menu is the only way to exit completely.

### Typing in Vietnamese

Input methods such as Unikey and EVKey rewrite characters by sending a burst of synthetic keys (`dd` becomes Backspace followed by `đ`). Keys that arrive within 12 ms of the previous one (`CONFIG.echoMs`) are treated as part of the same press: they still update the word being tracked, but the whole burst makes a single sound. This applies to both the desktop and browser versions.

## Sound types

### Music

Each key plays a soft melody note; words, punctuation and line breaks shape the phrase.

| Key | Effect |
|---|---|
| Letters, digits, symbols | Plays a melody note immediately. Notes move stepwise through the current chord and never repeat. |
| Space | Plays a motif derived from the word just typed. The same word always yields the same melodic shape, with slight variation. |
| `.` `!` `?` | Full cadence: the melody resolves to the tonic and the harmony returns to I on the next bar. |
| `,` `;` `:` | Half cadence: the melody comes to rest on the fifth. |
| Enter | Starts a new section with the next chord progression. |
| Backspace | Removes a character from the current word without playing a note. |

Layers join as typing density increases: Pad from the first key, Bass at 0.25, Chords at 0.35, Drums at 0.45 and Answer at 0.60. After 8 seconds without typing only the pad remains; after 30 seconds the music stops.

| Role | What it plays |
|---|---|
| **Lead** | The main voice, driven directly by your keys: notes, motifs and cadences. |
| **Answer** | An automatic counter-melody that continues the lead's line on a different instrument. Joins when typing is dense. |
| **Chords** | Harmony in the low-middle register. Plucked instruments (guitar, harp, kalimba, marimba) arpeggiate; sustained ones (Rhodes, felt piano, vibraphone, handpan) play block chords. |
| **Bass** | Root and fifth of the current chord. |
| **Drums** | Soft, Lofi or Minimal kit. |

| Preset | Lead | Answer | Chords | Bass | Drums |
|---|---|---|---|---|---|
| **Jazz** (default) | Felt piano | Vibraphone | Nylon guitar (arpeggiated) | Upright | Lofi |
| Lofi | Vibraphone | Kalimba | Rhodes (block chords) | Upright | Lofi |
| Acoustic | Nylon guitar | Marimba | Harp (arpeggiated) | Upright | Minimal |
| Zen | Handpan | Kalimba | Harp (arpeggiated) | Soft sine | Minimal |
| Café | Felt piano | Nylon guitar | Rhodes (block chords) | Upright | Soft |

The whole band shares one note-density budget. While Chords are playing, the melody gives up `compBudget` (1.5) notes per second and upcoming chord hits are reserved in advance, so the total never exceeds `maxNotesPerSec`.

Nylon guitar, harp and upright bass use Karplus-Strong string synthesis (`modes/music/instruments/strings.js`). Their waveforms are pre-rendered when a preset is selected, so key presses never stall.

Presets are defined in `frontend/src/config/music.js`.

### Mech keys

| Preset | Character |
|---|---|
| **Crisp linear** (default) | Linear switches: a clean, tight click. |
| Soft linear | Linear switches in a foam-dampened board: soft and round. |
| Clacky tactile | Tactile switches in a plastic case: clacky, with more ring. |

Each press combines an impact (filtered noise bands) with a short resonance (a few fast-decaying sine partials). The parameters were fitted to real recordings with `tools/keysound-fit`. Key releases sound at the moment you let go. Every key is treated the same: no pitch offsets, no velocity changes and no dropped keys at high speed. In this mode the master filter is fully open and the master compressor is bypassed.

Parameters live in `frontend/src/config/keys.js`.

### Nature

| Scene | Background | On each key | Spontaneous events |
|---|---|---|---|
| **Rain** (default) | Light rain that never stops, growing heavier as typing gets denser. | A raindrop, varying each time: on leaves, into water (pitched), on a roof, into a puddle. | Raindrops; thunder roughly every two minutes when calm (distant and quiet), closer and more frequent in heavy rain, at least 12 seconds apart. |
| Forest | None | Rustling leaves (75%) or birdsong (25%). | Birds and leaves. |

Birds sing five distinct songs, never repeat the previous one and keep at least 1.5 seconds apart. When typing stops, a scene settles to its `idle` level and fades out after 30 seconds, except scenes marked `persist: true` (Rain).

Scenes are defined in `frontend/src/config/nature.js`; continuous beds live in `modes/nature/beds.js` and individual sounds in `modes/nature/sounds.js`.

## Architecture

```
Keytune/
├─ main.go, app.go, wails.json   Desktop shell: Wails window, key hook bridge, on/off, close-to-tray
├─ tray.go                       System tray icon and menu
├─ internal/keyhook/             System-wide keyboard hook (Windows: WH_KEYBOARD_LL)
├─ build/appicon.png, windows/   App and tray icons generated from frontend/icon.svg
├─ frontend/                     UI and all audio (Web Audio), shared by desktop and browser
│  ├─ index.html, style.css, icon.svg
│  └─ src/
│     ├─ main.js                 Wiring: config → engine → key sources → UI
│     ├─ config/                 Every tunable parameter: shared (index.js) and per sound type
│     ├─ input/                  Key normalization, key sources (sources.js), Go bridge (desktop.js)
│     ├─ engine/                 Shared core: AudioContext, typing intensity, scheduler tick
│     ├─ audio/                  Output chain (effects, limiter) and shared audio nodes
│     ├─ modes/                  One folder per sound type: music/, keys/, nature/
│     ├─ ui/                     Controls and persisted settings
│     └─ util/                   Math and music theory helpers
├─ prototype/index.html          Original single-file version, kept for reference
└─ tools/
   ├─ keysound-fit/              Fits Mech keys parameters to real recordings
   └─ icon/                      Renders the PNG/ICO icons from frontend/icon.svg
```

### Data flow

```
key source (browser | Go hook) → key stream (normalize, merge IME bursts) → engine → active mode → output → speakers
```

The Go hook emits keys in the same shape as a browser `KeyboardEvent` (`{key, code, up, t}`), so both platforms share a single normalization step (`input/normalize.js`).

The frontend owns the on/off state. The hook is not installed at launch; the frontend calls `App.SetListening(true | false)` according to the saved setting and the On/Off button. *Turn off* in the tray menu emits a `power:toggle` event to the frontend, which then follows the same path, so the window and the tray always agree.

### Adding a sound type

1. Implement `createXMode(config)` in `frontend/src/modes/x/`. The mode interface is documented in `modes/index.js`.
2. Add `frontend/src/config/x.js` with `label`, `defaultPreset` and `presets`.
3. Register the mode in `modes/index.js`.

The engine and the UI pick up the new type automatically.

## Configuration

| Parameter | File | Purpose |
|---|---|---|
| `theory.tonicMidi`, `theory.scale` | `config/index.js` | Tonic (C) and scale (major pentatonic). |
| `transpose` | `config/index.js` | **Pitch** slider range; default −5 (key of G). |
| `brightness` | `config/index.js` | **Brightness** slider: master low-pass ceiling. |
| `intensity` | `config/index.js` | Increment per key, decay rate, settle and silence times. |
| `echoMs` | `config/index.js` | Window for merging IME key bursts. |
| `progressions`, `bpm`, `barsPerChord` | `config/music.js` | Chord progressions and default tempo (presets may override it). |
| `maxNotesPerSec`, `maxVoices` | `config/music.js` | Maximum note density and polyphony. |
| `layers` | `config/music.js` | Density thresholds at which each layer joins. |
| `buses` | `config/music.js` | Level and delay/reverb sends per role. |

## Development

### Debugging in the browser console

These helpers are available in the page console, in the browser or under `wails dev`:

```js
await keytune.simulate({ random: true, cps: 30, seconds: 15 });                   // random typing
await keytune.simulate({ text: 'A test sentence. Another, please! ', cps: 6, seconds: 15 });
keytune.engine.stats;                                   // typing intensity and active layers
keytune.engine.modes.nature.play('thunder', 1, 0.9);    // play a single sound (after the first key); last argument: 0 = far, 1 = near
```

### Tests

```sh
go test ./...    # Windows virtual keys → {key, code}, key repeat and shortcut filtering
```

### App icon

Every icon is generated from `frontend/icon.svg`. After editing it, regenerate the icons and rebuild:

```sh
python tools/icon/make_icons.py    # requires Microsoft Edge and Pillow
wails build
```

Windows Explorer caches icons per file path, so an old icon may still appear for an existing `keytune.exe`. Running `ie4uinit.exe -show` refreshes the cache.

## Limitations

- System-wide key capture and the tray are implemented for Windows only. macOS would need a `CGEventTap` hook, and its tray must run on the main thread.
- The executable is not code-signed, so some antivirus software may flag the keyboard hook.
- Keytune does not start automatically with Windows.

# Keytune

Turn your typing into playful sound.

Keytune listens to your keyboard and answers every key with a playful one-shot sound or a mechanical switch sound. It is designed to run in the background while you work.

All audio is synthesized in real time with the Web Audio API. No samples are used.

## Features

- **Two sound types.** *Pop* fires a random playful sound (bubbles, bells, bleeps…) for each key, and *Mech keys* gives every key press a mechanical switch sound.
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

## Using Keytune

| Control | Description |
|---|---|
| **On / Off** | Turns Keytune off completely: the keyboard hook is removed and audio stops. The setting is remembered between launches. |
| **Sound** | Pop or Mech keys. |
| **Preset** | Variations of the selected sound. Hover over a preset for details. |
| **Volume** | Master volume. |
| **Pitch** | Transposes every sound type. Defaults to the key of G. |
| **Brightness** | Ceiling of the master low-pass filter: lower is warmer, higher is brighter. Not used by Mech keys. |

The bar at the bottom shows typing density.

### Running in the background

Closing the window hides it; Keytune keeps running with an icon in the system tray. Windows may place new icons in the overflow area (the **^** arrow), from which you can drag it to the taskbar.

- **Left-click** the tray icon to open the window.
- **Right-click** for the menu: *Open Keytune*, *Turn off* / *Turn on*, *Start with Windows* and *Quit*.
- The icon turns grey while Keytune is off.
- *Quit* in the tray menu is the only way to exit completely.

*Start with Windows* is off by default. When it is ticked, Keytune starts when you sign in, straight to the tray without opening its window, and sounds from the first key. It adds a `Keytune` entry under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, which Task Manager's *Startup* tab can also disable.

Windows remembers a tray icon you dragged to the taskbar by the path of the executable, so keep running the same `keytune.exe`. The `wails dev` build is a different executable and gets its own icon setting.

### Typing in Vietnamese

Input methods such as Unikey and EVKey rewrite characters by sending a burst of synthetic keys (`dd` becomes Backspace followed by `đ`). Keys that arrive within 12 ms of the previous one (`CONFIG.echoMs`) are treated as part of the same press, so the whole burst makes a single sound. This applies to both the desktop and browser versions.

## Sound types

### Pop

Every key fires a short, playful one-shot picked at random from the bank, never the same sound twice in a row. All keys are equal. Pitched sounds take a random note of the pentatonic scale, so any mix stays consonant. The faster you type, the softer and shorter the sounds get, and the big ones (stabs, drops, whooshes) become rarer. All sounds are synthesized.

| Preset | Sounds |
|---|---|
| **Bubbles** (default) | Bubble, pop, boing, wood block, clap, shaker, kalimba, marimba, tom, chord stab. |
| Glass | FM bell, crystal ping, wind chimes, singing bowl, droplet, celesta, sparkle, glimmer, whoosh. |
| Synth | Bleep, zap, laser, arp, saw stab, sub drop, riser, blip, ring-mod robot, kick + hat. |

Banks and weights live in `frontend/src/config/pop.js`, the sounds in `frontend/src/modes/pop/voices.js`. The master filter follows **Brightness** at twice its value.

### Mech keys

| Preset | Character |
|---|---|
| **Crisp linear** (default) | Linear switches: a clean, tight click. |
| Soft linear | Linear switches in a foam-dampened board: soft and round. |
| Clacky tactile | Tactile switches in a plastic case: clacky, with more ring. |

Each press combines an impact (filtered noise bands) with a short resonance (a few fast-decaying sine partials). The parameters were fitted to real keyboard recordings. Key releases sound at the moment you let go. Every key is treated the same: no pitch offsets, no velocity changes and no dropped keys at high speed. In this mode the master filter is fully open and the master compressor is bypassed.

Parameters live in `frontend/src/config/keys.js`.

## Architecture

```
Keytune/
├─ main.go, app.go, wails.json   Desktop shell: Wails window, key hook bridge, on/off, close-to-tray
├─ tray.go                       System tray icon and menu
├─ internal/keyhook/             System-wide keyboard hook (Windows: WH_KEYBOARD_LL)
├─ internal/autostart/           Start with Windows (HKCU Run key)
├─ build/appicon.png, windows/   App and tray icons generated from frontend/icon.svg
└─ frontend/                     UI and all audio (Web Audio), shared by desktop and browser
   ├─ index.html, style.css, icon.svg
   └─ src/
      ├─ main.js                 Wiring: config → engine → key sources → UI
      ├─ config/                 Every tunable parameter: shared (index.js) and per sound type
      ├─ input/                  Key normalization, key sources (sources.js), Go bridge (desktop.js)
      ├─ engine/                 Shared core: AudioContext, typing intensity, scheduler tick
      ├─ audio/                  Output chain (effects, limiter) and shared audio nodes
      ├─ modes/                  One folder per sound type: pop/, keys/
      ├─ debug/                  Console helpers, debug panel and its event log
      ├─ ui/                     Controls and persisted settings
      └─ util/                   Math and scale helpers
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
| `intensity` | `config/index.js` | Increment per key, decay rate and settle time. |
| `echoMs` | `config/index.js` | Window for merging IME key bursts. |
| `presets`, `maxVoices`, `dense*` | `config/pop.js` | Pop banks and sound weights, polyphony, how fast typing softens and thins the sounds. |

## Development

### Debug mode

```sh
wails build -debug -o keytune-debug.exe    # produce build/bin/keytune-debug.exe
```

The debug build opens a taller window titled *Keytune (debug)* with a **Debug** panel under the controls:

- **State:** sound and preset, audio state, typing intensity; in Pop, the bank, the last sound and note, and how many sounds are ringing.
- **Test:** simulated typing (`Type 20 s`, `Type fast 20 s`, `Stop typing`), `Clear log`.
- **Listen** (Pop): one button per sound of the current bank, plus `All` and `Stop`.
- **Log:** recent events, such as the sounds played from **Listen**.

DevTools are enabled (right-click → *Inspect*). The panel also appears under `wails dev` and in the browser with `?debug` (http://localhost:8000/?debug). Only one Keytune runs at a time, so quit the regular `keytune.exe` from the tray before starting the debug build; otherwise launching it just brings the regular window back.

To add to the panel, a mode provides `debug: { state(), actions }` (see `modes/index.js`), and code anywhere logs events with `trace.emit(tag, text)` from `debug/trace.js`. Outside debug mode `trace.emit` returns at once.

These helpers are available in the page console in every build:

```js
await keytune.simulate({ random: true, cps: 30, seconds: 15 });                   // random typing
await keytune.simulate({ text: 'A test sentence. Another, please! ', cps: 6, seconds: 15 });
keytune.stopSimulate();
keytune.engine.stats;                                   // typing intensity
```

### Tests

```sh
go test ./...    # Windows virtual keys → {key, code}, key repeat and shortcut filtering
```

## Limitations

- System-wide key capture and the tray are implemented for Windows only. macOS would need a `CGEventTap` hook, and its tray must run on the main thread.
- The executable is not code-signed, so some antivirus software may flag the keyboard hook.
- Keytune does not start automatically with Windows.

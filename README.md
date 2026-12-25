# Keytune

Turn your typing into playful sound.

Keytune answers every key you type with a playful sound or a mechanical switch click. It runs in the background while you work. All audio is synthesized in real time with the Web Audio API; no samples are used.

## Features

- **Six presets:** three play a random playful sound (bubbles, bells, bleeps…) for each key; three sound like a mechanical keyboard.
- **Sounds are files:** every preset is a folder of JSON files next to the app. Edit them or add your own, then press *Reload*.
- **System-wide on Windows:** works in any application.
- **Runs in the background:** closing the window keeps Keytune in the system tray.
- **Private:** keys only trigger sound. Which key was pressed is never stored, logged or sent anywhere, and turning Keytune off removes the keyboard hook.
- **Vietnamese input methods:** with Unikey or EVKey, a corrected character sounds once, not several times.

## Getting started

Requirements: [Go](https://go.dev/dl/) 1.26.5 or newer, the [Wails](https://wails.io) v2 CLI and the Microsoft Edge WebView2 Runtime (preinstalled on Windows 10 and 11).

```sh
go install github.com/wailsapp/wails/v2/cmd/wails@latest   # once
wails dev      # run with live reload of ui/, engine/ and sounds/
wails build    # produce build/bin/keytune.exe
```

## Using Keytune

| Control | Description |
|---|---|
| **On / Off** | Turns Keytune off completely. Remembered between launches. |
| **Preset** | One chip per folder in `sounds/`. Hover over a preset for details. |
| **Reload** | Reads the `sounds/` folder again: new, changed and removed presets. |
| **Volume** | Master volume. |
| **Pitch** | Shifts the pitch of the sounds. |
| **Brightness** | Lower is warmer, higher is brighter. Only on presets that use it. |

Closing the window hides it to the system tray. Left-click the tray icon to open the window; right-click for *Turn off* / *Turn on*, *Start with Windows* and *Quit*. *Quit* is the only way to exit completely. Only one Keytune runs at a time.

### Presets

The playful presets pick a random sound for every key, never the same one twice in a row. Pitched sounds stay on a pentatonic scale, so they always fit together.

| Preset | Sounds |
|---|---|
| **Bubbles** (default) | Bubble, pop, boing, wood block, clap, shaker, kalimba, marimba, tom, chord stab. |
| Glass | FM bell, crystal ping, wind chimes, singing bowl, droplet, celesta, sparkle, glimmer, whoosh. |
| Synth | Bleep, zap, laser, arp, saw stab, sub drop, riser, blip, ring-mod robot, kick + hat. |

The keyboard presets sound a click when you press a key and a softer one when you release it. Their sound was fitted to real keyboard recordings.

| Preset | Character |
|---|---|
| Crisp linear | A clean, tight click. |
| Soft linear | Foam-dampened: soft and round. |
| Clacky tactile | Plastic case: clacky, with more ring. |

### Sound files

Presets live in a `sounds/` folder next to `keytune.exe`. On first launch, or whenever that folder is missing, Keytune writes the six default presets there; it never overwrites a folder that exists. If the folder can't be created there (for example, a read-only location), Keytune plays the built-in presets and says so in the window. Rename a folder to rename its chip, copy one to start a new preset, delete one to remove it, then press **Reload**. A file that can't be read is skipped and the window says which one; the rest keep working. To get the defaults back, delete or rename the `sounds/` folder and restart Keytune.

## Architecture

```
Keytune/
├─ main.go, app.go               Wails window and desktop wiring (on/off, key signals, close to tray)
├─ tray.go                       System tray icon and menu
├─ internal/keyhook/             System-wide keyboard hook → press/release signals
├─ internal/autostart/           Start with Windows
├─ internal/presetfiles/         Reads the sounds folder; writes the defaults on first launch
├─ sounds/                       Default presets, built into the exe
├─ ui/                           The window
│  ├─ main.js                    Wiring: the only module that knows the others
│  ├─ desktop.js                 Bridge to Go
│  ├─ settings.js                User settings in localStorage
│  ├─ ui.js                      The window's controls
│  └─ debug/                     Debug panel and console helpers
└─ engine/                       All audio; knows nothing about ui/
   ├─ index.js                   AudioContext, typing density, master chain
   ├─ presets.js                 Preset format and validation
   ├─ player.js                  Picks voices and notes, voice limit, release clicks
   ├─ render.js                  Turns a recipe into Web Audio nodes
   ├─ takes.js                   Pre-rendered takes for presets with evenTakes
   ├─ config.js                  Settings shared by every preset
   └─ audio/, util/              Output chain, synthesis helpers, math, music theory
```

```
keyhook → "key:down" / "key:up" → main.js → engine → player → render → output → speakers
```

The keyboard hook and the sound engine are independent: only press and release signals cross between them, with nothing about which key. Deciding which keys sound (and dropping auto-repeat, shortcuts and input-method bursts) happens in Go.

### Adding a preset

No code changes are needed. Make a folder in `sounds/` (next to the exe, or in the repo to change the built-in defaults). Its name is the chip's name. Put two kinds of file in it:

- `preset.json`: settings for the whole preset: loudness (`gain`), effect sends, how much it follows Pitch and Brightness, and optionally a scale to pick notes from.
- One JSON file per voice: how often it is picked (`weight`) and a `press` recipe, plus an optional `release` recipe. A recipe is a list of layers. Each layer is a sine/square/saw/triangle tone or a filtered noise burst, with its own frequency, peak and decay.

Every field is documented at the top of [engine/presets.js](engine/presets.js), and the six default presets are working examples. A file with an unknown or misspelled field, a field that does nothing where it is, or a value past the limits listed there (too loud, too long, too many sounds) is skipped, and the window says why. Copying one of them is the quickest start. Match its `gain` to the defaults so all presets sound equally loud.

## Development

### Debug build

```sh
wails build -debug -o keytune-debug.exe
```

The debug build (and `wails dev`) adds a **Debug** panel for listening: simulated typing and a button for each sound of the current preset. DevTools are enabled (right-click → *Inspect*). Quit the regular Keytune from the tray first, since only one instance runs at a time.

In the page console of any build:

```js
await keytune.simulate({ cps: 12, seconds: 15 });   // simulated typing
keytune.stopSimulate();
```

### Tests

```sh
go test ./...
```

## Limitations

- System-wide key capture and the tray work on Windows only.
- The executable is not code-signed, so some antivirus software may flag the keyboard hook.

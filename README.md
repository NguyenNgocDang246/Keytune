# Keytune

Turn your typing into playful sound.

Keytune answers every key you type with a playful sound or a mechanical switch click. It runs in the background while you work. All audio is synthesized in real time with the Web Audio API; no samples are used.

## Features

- **Two sound types:** *Pop* plays a random playful sound (bubbles, bells, bleeps…) for each key; *Mech keys* sounds like a mechanical keyboard.
- **System-wide on Windows:** works in any application.
- **Runs in the background:** closing the window keeps Keytune in the system tray.
- **Private:** keys only trigger sound. Which key was pressed is never stored, logged or sent anywhere, and turning Keytune off removes the keyboard hook.
- **Vietnamese input methods:** with Unikey or EVKey, a corrected character sounds once, not several times.

## Getting started

Requirements: [Go](https://go.dev/dl/) 1.26.5 or newer, the [Wails](https://wails.io) v2 CLI and the Microsoft Edge WebView2 Runtime (preinstalled on Windows 10 and 11).

```sh
go install github.com/wailsapp/wails/v2/cmd/wails@latest   # once
wails dev      # run with live reload of the frontend
wails build    # produce build/bin/keytune.exe
```

## Using Keytune

| Control | Description |
|---|---|
| **On / Off** | Turns Keytune off completely. Remembered between launches. |
| **Sound** | Pop or Mech keys. |
| **Preset** | Variations of the selected sound. Hover over a preset for details. |
| **Volume** | Master volume. |
| **Pitch** | Shifts the pitch of the sounds. |
| **Brightness** | Lower is warmer, higher is brighter. Pop only. |

Closing the window hides it to the system tray. Left-click the tray icon to open the window; right-click for *Turn off* / *Turn on*, *Start with Windows* and *Quit*. *Quit* is the only way to exit completely. Only one Keytune runs at a time.

### Sound types

**Pop** picks a random sound from the preset for every key, never the same one twice in a row. Pitched sounds stay on a pentatonic scale, so they always fit together.

| Preset | Sounds |
|---|---|
| **Bubbles** (default) | Bubble, pop, boing, wood block, clap, shaker, kalimba, marimba, tom, chord stab. |
| Glass | FM bell, crystal ping, wind chimes, singing bowl, droplet, celesta, sparkle, glimmer, whoosh. |
| Synth | Bleep, zap, laser, arp, saw stab, sub drop, riser, blip, ring-mod robot, kick + hat. |

**Mech keys** sounds a click when you press a key and a softer one when you release it. Its sound was fitted to real keyboard recordings.

| Preset | Character |
|---|---|
| **Crisp linear** (default) | A clean, tight click. |
| Soft linear | Foam-dampened: soft and round. |
| Clacky tactile | Plastic case: clacky, with more ring. |

## Architecture

```
Keytune/
├─ main.go, app.go               Wails window and desktop wiring (on/off, key signals, close to tray)
├─ tray.go                       System tray icon and menu
├─ internal/keyhook/             System-wide keyboard hook → press/release signals
├─ internal/autostart/           Start with Windows
└─ frontend/                     UI and all audio
   └─ src/
      ├─ main.js                 Wiring: the only module that knows the others
      ├─ desktop.js              Bridge to Go
      ├─ settings.js             User settings in localStorage
      ├─ config/                 Every tunable parameter
      ├─ engine/                 AudioContext, typing density, active sound type
      ├─ audio/                  Output chain and shared synthesis helpers
      ├─ modes/                  One folder per sound type
      ├─ ui/                     The window's controls
      └─ debug/                  Debug panel and console helpers
```

```
keyhook → "key:down" / "key:up" → main.js → engine → active mode → output → speakers
```

The keyboard hook and the sound engine are independent: only press and release signals cross between them, with nothing about which key. Deciding which keys sound (and dropping auto-repeat, shortcuts and input-method bursts) happens in Go.

### Adding a sound type

1. Implement the mode in `frontend/src/modes/x/` (the interface is documented in `modes/index.js`).
2. Add its parameters in `frontend/src/config/x.js`.
3. Register it in `modes/index.js`.
4. Set its `gain` and preset `level`s so it sounds as loud as the other types.

The engine and the UI pick up the new type automatically.

## Development

### Debug build

```sh
wails build -debug -o keytune-debug.exe
```

The debug build (and `wails dev`) adds a **Debug** panel for listening: simulated typing and, in Pop, a button for each sound. DevTools are enabled (right-click → *Inspect*). Quit the regular Keytune from the tray first, since only one instance runs at a time.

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

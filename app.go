package main

import (
	"context"
	"fmt"
	"io/fs"
	"os"
	"sync"
	"sync/atomic"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"keytune/internal/autostart"
	"keytune/internal/keyhook"
	"keytune/internal/presetfiles"
)

// App wires the desktop parts together; none of them knows the others.
type App struct {
	ctx      context.Context
	tray     *tray
	quitting atomic.Bool

	mu       sync.Mutex
	stopHook func()

	presetsDir     string
	defaultPresets fs.FS
}

// defaults holds the default presets under a top-level sounds/ folder, as embedded.
func NewApp(presetsDir string, defaults fs.FS) *App {
	sub, err := fs.Sub(defaults, "sounds")
	if err != nil {
		panic(err)
	}
	return &App{tray: newTray(), presetsDir: presetsDir, defaultPresets: sub}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	a.tray.run(trayActions{
		open:         a.showWindow,
		toggle:       a.togglePower,
		quit:         a.quit,
		autostartOn:  autostart.Enabled(),
		setAutostart: a.setAutostart,
	})
}

func (a *App) setAutostart(on bool) error {
	err := autostart.Set(on)
	if err != nil {
		runtime.LogErrorf(a.ctx, "autostart: %v", err)
	}
	return err
}

// SetPower is called by the frontend, which keeps the on/off setting.
func (a *App) SetPower(on bool) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.tray.setOn(on)

	if !on {
		if a.stopHook != nil {
			a.stopHook()
			a.stopHook = nil
		}
		return nil
	}
	if a.stopHook != nil {
		return nil
	}
	stop, err := keyhook.Start(func(up bool) {
		event := "key:down"
		if up {
			event = "key:up"
		}
		runtime.EventsEmit(a.ctx, event)
	})
	if err != nil {
		runtime.LogErrorf(a.ctx, "keyhook: %v", err)
		return err
	}
	a.stopHook = stop
	return nil
}

// PresetLoad is what LoadPresets hands the sound engine: the raw files, and the problems met reading them.
type PresetLoad struct {
	Presets []presetfiles.Preset `json:"presets"`
	Errors  []string             `json:"errors"`
}

// LoadPresets reads the presets folder, creating it from the defaults if it does not exist (also on Reload).
// If it can't be created, e.g. next to an exe in a read-only place, the built-in defaults still give sound.
func (a *App) LoadPresets() PresetLoad {
	var presets []presetfiles.Preset
	var errs []error
	if err := presetfiles.EnsureDefaults(a.presetsDir, a.defaultPresets); err != nil {
		errs = append(errs, fmt.Errorf("can't use the sounds folder %s, playing the built-in presets: %w", a.presetsDir, err))
		presets, _ = presetfiles.Load(a.defaultPresets)
	} else {
		var loadErrs []error
		presets, loadErrs = presetfiles.Load(os.DirFS(a.presetsDir))
		errs = append(errs, loadErrs...)
	}
	msgs := make([]string, len(errs))
	for i, err := range errs {
		msgs[i] = err.Error()
		runtime.LogErrorf(a.ctx, "presets: %v", err)
	}
	return PresetLoad{Presets: presets, Errors: msgs}
}

// ReportPresetErrors logs the preset files the sound engine rejected, next to the ones Go could not read.
func (a *App) ReportPresetErrors(msgs []string) {
	for _, m := range msgs {
		runtime.LogErrorf(a.ctx, "presets: %s", m)
	}
}

// togglePower goes through the frontend, so the window button and the tray always agree.
func (a *App) togglePower() {
	runtime.EventsEmit(a.ctx, "power:toggle")
}

func (a *App) showWindow() {
	runtime.WindowShow(a.ctx)
}

// beforeClose hides the window instead of quitting, unless the tray never came up to bring it back.
func (a *App) beforeClose(ctx context.Context) (prevent bool) {
	if a.quitting.Load() || !a.tray.ready() {
		return false
	}
	runtime.WindowHide(ctx)
	return true
}

func (a *App) quit() {
	a.quitting.Store(true)
	runtime.Quit(a.ctx)
}

func (a *App) shutdown(context.Context) {
	a.SetPower(false)
	a.tray.stop()
}

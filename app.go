package main

import (
	"context"
	"sync"
	"sync/atomic"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"keytune/internal/autostart"
	"keytune/internal/keyhook"
)

// App wires the desktop parts together; none of them knows the others.
// Key signals go to the frontend as "key:down" / "key:up" events, with nothing about which key.
// Closing the window only hides it: Keytune keeps running in the tray until "Quit" is chosen there.
type App struct {
	ctx      context.Context
	tray     *tray
	quitting atomic.Bool

	mu       sync.Mutex
	stopHook func()
}

func NewApp() *App {
	return &App{tray: newTray()}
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

// SetPower is called by the frontend, which keeps the on/off setting. Off removes the hook, so no key is read at all.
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

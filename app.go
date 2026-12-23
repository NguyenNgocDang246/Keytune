package main

import (
	"context"
	"sync"
	"sync/atomic"

	"github.com/wailsapp/wails/v2/pkg/runtime"

	"keytune/internal/autostart"
	"keytune/internal/keyhook"
)

// App forwards every system-wide key press to the frontend as a "key" event while listening is on.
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
	a.tray.run(trayActions{open: a.showWindow, toggle: a.togglePower, autostart: a.setAutostart, quit: a.quit})
}

func (a *App) setAutostart(on bool) error {
	err := autostart.Set(on)
	if err != nil {
		runtime.LogErrorf(a.ctx, "autostart: %v", err)
	}
	return err
}

// SetListening turns the system-wide hook on or off. Off removes it, so no key is read at all.
func (a *App) SetListening(on bool) error {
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
	stop, err := keyhook.Start(func(e keyhook.Event) {
		runtime.EventsEmit(a.ctx, "key", e)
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
	a.SetListening(false)
	a.tray.stop()
}

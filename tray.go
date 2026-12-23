package main

import (
	_ "embed"
	"runtime"
	"sync"

	"fyne.io/systray"

	"keytune/internal/autostart"
)

var (
	//go:embed build/windows/icon.ico
	trayIconOn []byte
	//go:embed build/windows/tray-off.ico
	trayIconOff []byte
)

type trayActions struct {
	open, toggle, quit func()
	autostart          func(on bool) error
}

// tray is the icon in the notification area, the way back to Keytune while its window is hidden.
type tray struct {
	mu     sync.Mutex
	on     bool
	toggle *systray.MenuItem // nil until the tray is up
}

func newTray() *tray {
	return &tray{on: true}
}

func (t *tray) run(act trayActions) {
	go func() {
		// The tray's hidden window and its message loop must stay on one OS thread.
		runtime.LockOSThread()
		systray.Run(func() { t.build(act) }, nil)
	}()
}

func (t *tray) build(act trayActions) {
	systray.SetOnTapped(func() { go act.open() })
	open := systray.AddMenuItem("Open Keytune", "")
	toggle := systray.AddMenuItem("", "")
	startup := systray.AddMenuItemCheckbox("Start with Windows", "", autostart.Enabled())
	systray.AddSeparator()
	quit := systray.AddMenuItem("Quit", "")

	go func() {
		for {
			select {
			case <-open.ClickedCh:
				act.open()
			case <-toggle.ClickedCh:
				act.toggle()
			case <-startup.ClickedCh:
				on := !startup.Checked()
				if act.autostart(on) != nil {
					continue
				}
				if on {
					startup.Check()
				} else {
					startup.Uncheck()
				}
			case <-quit.ClickedCh:
				act.quit()
			}
		}
	}()

	t.mu.Lock()
	defer t.mu.Unlock()
	t.toggle = toggle
	t.show()
}

func (t *tray) setOn(on bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.on = on
	t.show()
}

func (t *tray) show() {
	if t.toggle == nil {
		return
	}
	if t.on {
		systray.SetIcon(trayIconOn)
		systray.SetTooltip("Keytune: on")
		t.toggle.SetTitle("Turn off")
	} else {
		systray.SetIcon(trayIconOff)
		systray.SetTooltip("Keytune: off")
		t.toggle.SetTitle("Turn on")
	}
}

func (t *tray) ready() bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.toggle != nil
}

func (t *tray) stop() {
	if t.ready() {
		systray.Quit()
	}
}

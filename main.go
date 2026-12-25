package main

import (
	"embed"
	"io/fs"
	"log"
	"net/http"
	"os"
	"slices"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"

	"keytune/internal/autostart"
)

// The window loads ui/ at the root; the sound engine is a sibling folder, served under /engine/.
//
//go:embed all:ui all:engine
var web embed.FS

// The default presets, copied next to the exe on first run.
//
//go:embed all:sounds
var defaultSounds embed.FS

func main() {
	ui, err := fs.Sub(web, "ui")
	if err != nil {
		log.Fatal(err)
	}
	app := NewApp(presetsDir(), defaultSounds)
	err = wails.Run(&options.App{
		Title:            "Keytune",
		Width:            820,
		Height:           470,
		MinWidth:         520,
		MinHeight:        420,
		StartHidden:      slices.Contains(os.Args[1:], autostart.Flag),
		BackgroundColour: &options.RGBA{R: 0x12, G: 0x14, B: 0x17, A: 0xff},
		AssetServer:      &assetserver.Options{Assets: ui, Handler: engineHandler(engineFS())},
		OnStartup:        app.startup,
		OnBeforeClose:    app.beforeClose,
		OnShutdown:       app.shutdown,
		Bind:             []any{app},
		// Two running copies would sound every key twice: a second launch just brings the first window back.
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId:               "keytune-desktop-7c1f3a52",
			OnSecondInstanceLaunch: func(options.SecondInstanceData) { app.showWindow() },
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}

// engineHandler serves /engine/ from a sub-filesystem rooted at engine/: a ".." in the path can't climb out of it,
// so nothing else from the project folder is reachable in dev.
func engineHandler(fsys fs.FS) http.Handler {
	sub, err := fs.Sub(fsys, "engine")
	if err != nil {
		log.Fatal(err)
	}
	return http.StripPrefix("/engine/", http.FileServerFS(sub))
}

package main

import (
	"embed"
	"log"
	"os"
	"slices"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"

	"keytune/internal/autostart"
)

//go:embed all:frontend
var assets embed.FS

func main() {
	app := NewApp()
	err := wails.Run(&options.App{
		Title:            "Keytune",
		Width:            820,
		Height:           470,
		MinWidth:         520,
		MinHeight:        420,
		StartHidden:      slices.Contains(os.Args[1:], autostart.Flag),
		BackgroundColour: &options.RGBA{R: 0x12, G: 0x14, B: 0x17, A: 0xff},
		AssetServer:      &assetserver.Options{Assets: assets},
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

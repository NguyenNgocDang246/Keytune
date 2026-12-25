//go:build dev

package main

import (
	"io/fs"
	"os"
)

// `wails dev` runs from the project folder: serve the engine and the presets from source, so edits show on reload.
func engineFS() fs.FS { return os.DirFS(".") }

func presetsDir() string { return "sounds" }

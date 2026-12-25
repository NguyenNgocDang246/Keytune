//go:build !dev

package main

import (
	"io/fs"
	"os"
	"path/filepath"
)

func engineFS() fs.FS { return web }

// presetsDir is the sounds folder next to the exe, where the user adds and edits presets.
func presetsDir() string {
	exe, err := os.Executable()
	if err != nil {
		return "sounds"
	}
	return filepath.Join(filepath.Dir(exe), "sounds")
}

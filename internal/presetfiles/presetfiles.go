// Package presetfiles reads the sound presets from disk: one folder per preset, holding preset.json and one
// file per voice. It only checks that each file is JSON; what the JSON must contain is up to the sound engine.
package presetfiles

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
)

// SettingsFile holds a preset's own settings; every other .json file in the folder is a voice.
const SettingsFile = "preset.json"

// MaxFileSize is far above any real preset file: a bigger one is a wrong file, not read.
const MaxFileSize = 1 << 20

type Voice struct {
	Name string `json:"name"`
	JSON string `json:"json"`
}

type Preset struct {
	Name     string  `json:"name"`
	Settings string  `json:"settings"`
	Voices   []Voice `json:"voices"`
}

// EnsureDefaults copies the defaults to dir only when dir does not exist yet, so presets the user deleted stay deleted.
// The copy is built in a sibling folder and renamed into place, so a failed copy never leaves a partial dir behind.
func EnsureDefaults(dir string, defaults fs.FS) error {
	if _, err := os.Stat(dir); !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	tmp, err := os.MkdirTemp(filepath.Dir(dir), "."+filepath.Base(dir)+"-*")
	if err != nil {
		return err
	}
	if err := os.CopyFS(tmp, defaults); err != nil {
		os.RemoveAll(tmp)
		return err
	}
	if err := os.Rename(tmp, dir); err != nil {
		os.RemoveAll(tmp)
		return err
	}
	return nil
}

// Load reads every preset folder in fsys, sorted by name. A file that can't be read or isn't JSON is skipped and
// reported; a folder without preset.json is skipped and reported. Error messages name the file as preset/file.
func Load(fsys fs.FS) ([]Preset, []error) {
	entries, err := fs.ReadDir(fsys, ".")
	if err != nil {
		return nil, []error{err}
	}
	var presets []Preset
	var errs []error
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		p, perrs := loadPreset(fsys, e.Name())
		errs = append(errs, perrs...)
		if p != nil {
			presets = append(presets, *p)
		}
	}
	return presets, errs
}

func loadPreset(fsys fs.FS, name string) (*Preset, []error) {
	entries, err := fs.ReadDir(fsys, name)
	if err != nil {
		return nil, []error{fmt.Errorf("%s: %w", name, err)}
	}
	p := &Preset{Name: name}
	var errs []error
	hasSettings := false
	for _, e := range entries {
		file := e.Name()
		if e.IsDir() || !strings.EqualFold(path.Ext(file), ".json") {
			continue
		}
		data, err := readJSON(fsys, path.Join(name, file))
		if err != nil {
			errs = append(errs, fmt.Errorf("%s: %w", path.Join(name, file), err))
			if strings.EqualFold(file, SettingsFile) {
				return nil, errs
			}
			continue
		}
		if strings.EqualFold(file, SettingsFile) {
			p.Settings, hasSettings = data, true
		} else {
			p.Voices = append(p.Voices, Voice{Name: strings.TrimSuffix(file, path.Ext(file)), JSON: data})
		}
	}
	if !hasSettings {
		return nil, append(errs, fmt.Errorf("%s: missing %s", name, SettingsFile))
	}
	slices.SortFunc(p.Voices, func(a, b Voice) int { return strings.Compare(a.Name, b.Name) })
	return p, errs
}

// readJSON returns the file's text if it is valid JSON. Notepad can save a UTF-8 byte order mark, which JSON forbids:
// it is dropped. A syntax error names its line, so the user can find it.
func readJSON(fsys fs.FS, name string) (string, error) {
	info, err := fs.Stat(fsys, name)
	if err != nil {
		return "", err
	}
	if info.Size() > MaxFileSize {
		return "", fmt.Errorf("larger than %d MB, not a preset file", MaxFileSize>>20)
	}
	data, err := fs.ReadFile(fsys, name)
	if err != nil {
		return "", err
	}
	data = bytes.TrimPrefix(data, []byte("\xef\xbb\xbf"))
	var v any
	if err := json.Unmarshal(data, &v); err != nil {
		var syntax *json.SyntaxError
		if errors.As(err, &syntax) {
			return "", fmt.Errorf("line %d: %v", 1+bytes.Count(data[:min(int(syntax.Offset), len(data))], []byte("\n")), err)
		}
		return "", err
	}
	return string(data), nil
}

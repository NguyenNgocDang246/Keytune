package presetfiles

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
)

func write(t *testing.T, dir, rel, content string) {
	t.Helper()
	p := filepath.Join(dir, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestLoad(t *testing.T) {
	dir := t.TempDir()
	write(t, dir, "Glass/preset.json", `{"gain":1}`)
	write(t, dir, "Glass/ping.json", `{"weight":1}`)
	write(t, dir, "Glass/bell.json", `{"weight":2}`)
	write(t, dir, "Glass/broken.json", "{\n  \"weight\": 1,\n  \"press\": }")
	write(t, dir, "Glass/bom.json", "\xef\xbb\xbf{\"weight\":3}")
	write(t, dir, "Glass/huge.json", "["+strings.Repeat("0,", MaxFileSize/2)+"0]")
	write(t, dir, "Glass/notes.txt", `not a voice`)
	write(t, dir, "Bubbles/preset.json", `{}`)
	write(t, dir, "NoSettings/pop.json", `{}`)
	write(t, dir, "BadSettings/preset.json", `nope`)
	write(t, dir, "stray.json", `{}`)

	presets, errs := Load(os.DirFS(dir))

	var names []string
	for _, p := range presets {
		names = append(names, p.Name)
	}
	if got := strings.Join(names, ","); got != "Bubbles,Glass" {
		t.Fatalf("presets = %s, want Bubbles,Glass", got)
	}
	glass := presets[1]
	if glass.Settings != `{"gain":1}` {
		t.Errorf("settings = %q", glass.Settings)
	}
	if len(glass.Voices) != 3 || glass.Voices[0].Name != "bell" || glass.Voices[1].Name != "bom" || glass.Voices[2].Name != "ping" {
		t.Errorf("voices = %+v, want bell, bom, ping", glass.Voices)
	}
	if glass.Voices[1].JSON != `{"weight":3}` {
		t.Errorf("byte order mark kept: %q", glass.Voices[1].JSON)
	}

	var msgs []string
	for _, e := range errs {
		msgs = append(msgs, e.Error())
	}
	all := strings.Join(msgs, "\n")
	for _, want := range []string{"Glass/broken.json: line 3", "Glass/huge.json: larger than 1 MB", "NoSettings: missing preset.json", "BadSettings/preset.json"} {
		if !strings.Contains(all, want) {
			t.Errorf("errors %q do not mention %q", all, want)
		}
	}
	if len(errs) != 4 {
		t.Errorf("got %d errors, want 4: %s", len(errs), all)
	}
}

func TestLoadMissingDir(t *testing.T) {
	presets, errs := Load(os.DirFS(filepath.Join(t.TempDir(), "nope")))
	if presets != nil || len(errs) != 1 {
		t.Fatalf("got %v, %v", presets, errs)
	}
}

func TestEnsureDefaults(t *testing.T) {
	defaults := fstest.MapFS{
		"Crisp linear/preset.json": {Data: []byte(`{}`)},
		"Crisp linear/click.json":  {Data: []byte(`{"weight":1}`)},
	}
	dir := filepath.Join(t.TempDir(), "sounds")

	if err := EnsureDefaults(dir, defaults); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(filepath.Join(dir, "Crisp linear", "click.json"))
	if err != nil || string(data) != `{"weight":1}` {
		t.Fatalf("click.json = %q, %v", data, err)
	}
	if entries, _ := os.ReadDir(filepath.Dir(dir)); len(entries) != 1 {
		t.Errorf("leftovers next to the sounds folder: %v", entries)
	}
	// The user can edit the copied files.
	write(t, dir, "Crisp linear/click.json", `{"weight":5}`)

	// An existing folder is the user's: deleted defaults stay deleted, edits stay.
	os.Remove(filepath.Join(dir, "Crisp linear", "click.json"))
	write(t, dir, "Crisp linear/preset.json", `{"gain":2}`)
	if err := EnsureDefaults(dir, defaults); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "Crisp linear", "click.json")); !os.IsNotExist(err) {
		t.Errorf("deleted default came back: %v", err)
	}
	if data, _ := os.ReadFile(filepath.Join(dir, "Crisp linear", "preset.json")); string(data) != `{"gain":2}` {
		t.Errorf("preset.json overwritten: %q", data)
	}
}

func TestEnsureDefaultsFails(t *testing.T) {
	// The parent is a file, so the folder can't be made: the caller must hear about it.
	parent := filepath.Join(t.TempDir(), "file")
	write(t, filepath.Dir(parent), "file", "x")
	if err := EnsureDefaults(filepath.Join(parent, "sounds"), fstest.MapFS{"A/preset.json": {Data: []byte(`{}`)}}); err == nil {
		t.Fatal("no error")
	}
}

func TestLoadEmbedded(t *testing.T) {
	presets, errs := Load(fstest.MapFS{
		"A/preset.json": {Data: []byte(`{}`)},
		"A/v.json":      {Data: []byte(`{"weight":1}`)},
	})
	if len(errs) != 0 || len(presets) != 1 || len(presets[0].Voices) != 1 {
		t.Fatalf("got %+v, %v", presets, errs)
	}
}

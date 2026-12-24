package keyhook

import (
	"testing"
	"time"
)

type step struct {
	name                   string
	vk                     uint32
	up, injected, modifier bool
	atMs                   float64
	want                   bool
}

func run(t *testing.T, steps []step) {
	t.Helper()
	tr := newTranslator()
	start := time.Now()
	for _, s := range steps {
		at := start.Add(time.Duration(s.atMs * float64(time.Millisecond)))
		if got := tr.translate(s.vk, s.up, s.injected, s.modifier, at); got != s.want {
			t.Errorf("%s: got %v, want %v", s.name, got, s.want)
		}
	}
}

const backspace = 0x08

func TestFilters(t *testing.T) {
	run(t, []step{
		{"letter", 'A', false, false, false, 0, true},
		{"auto-repeat while held", 'A', false, false, false, 100, false},
		{"release", 'A', true, false, false, 200, true},
		{"digit", '1', false, false, false, 300, true},
		{"release digit", '1', true, false, false, 400, true},
		{"Ctrl+C shortcut", 'C', false, false, true, 500, false},
		{"Ctrl released, C still held", 'C', false, false, false, 550, false},
		{"release of a dropped shortcut", 'C', true, false, false, 600, false},
		{"ignored key (F1)", 0x70, false, false, false, 700, false},
		{"Enter", 0x0D, false, false, false, 800, true},
		{"release of a key pressed before the hook started", 'Z', true, false, false, 900, false},
	})
}

// The IME's hook runs after Keytune's: the real key is seen, then the IME's rewrite. One press, one release.
func TestIMEAfterKeytune(t *testing.T) {
	run(t, []step{
		{"real d", 'D', false, false, false, 0, true},
		{"injected Backspace", backspace, false, true, false, 0.3, false},
		{"injected Backspace released", backspace, true, true, false, 0.4, false},
		{"injected letter", 'E', false, true, false, 0.6, false},
		{"injected letter released", 'E', true, true, false, 0.7, false},
		{"real d released", 'D', true, false, false, 80, true},
	})
}

// The IME's hook runs first and swallows the real key: only its rewrite is seen. One press, one release.
func TestIMEBeforeKeytune(t *testing.T) {
	run(t, []step{
		{"earlier real key", 'A', false, false, false, 0, true},
		{"earlier real key released", 'A', true, false, false, 60, true},
		{"injected Backspace", backspace, false, true, false, 200, true},
		{"injected letter, chained", 'D', false, true, false, 200.4, false},
		{"injected Backspace released", backspace, true, true, false, 200.5, true},
		{"injected letter released", 'D', true, true, false, 200.6, false},
		{"injected letter, chained 11 ms later", 'E', false, true, false, 211, false},
		{"real d released (its down was swallowed)", 'D', true, false, false, 260, false},
	})
}

func TestRealKeysNeverMerged(t *testing.T) {
	run(t, []step{
		{"real key", 'A', false, false, false, 0, true},
		{"second real key 2 ms later", 'S', false, false, false, 2, true},
		{"first released", 'A', true, false, false, 90, true},
		{"second released 0.5 ms later", 'S', true, false, false, 90.5, true},
	})
}

// On-screen keyboards and key remappers send every key as synthetic, at typing speed.
func TestSyntheticTyping(t *testing.T) {
	run(t, []step{
		{"first", 'A', false, true, false, 0, true},
		{"first released", 'A', true, true, false, 70, true},
		{"second", 'S', false, true, false, 150, true},
		{"second released", 'S', true, true, false, 220, true},
	})
}

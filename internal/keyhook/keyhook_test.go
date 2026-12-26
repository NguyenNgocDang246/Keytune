package keyhook

import (
	"testing"
	"time"
)

type step struct {
	name         string
	vk           uint32
	up, injected bool
	atMs         float64
	want         bool
}

func run(t *testing.T, steps []step) {
	t.Helper()
	tr := newTranslator()
	start := time.Now()
	for _, s := range steps {
		at := start.Add(time.Duration(s.atMs * float64(time.Millisecond)))
		if got := tr.translate(s.vk, s.up, s.injected, at); got != s.want {
			t.Errorf("%s: got %v, want %v", s.name, got, s.want)
		}
	}
}

const (
	backspace = 0x08
	lShift    = 0xA0
	lCtrl     = 0xA2
	arrowLeft = 0x25
	f1        = 0x70
	vkPacket  = 0xE7
)

func TestFilters(t *testing.T) {
	run(t, []step{
		{"letter", 'A', false, false, 0, true},
		{"auto-repeat while held", 'A', false, false, 100, false},
		{"release", 'A', true, false, 200, true},
		{"digit", '1', false, false, 300, true},
		{"release digit", '1', true, false, 400, true},
		{"arrow", arrowLeft, false, false, 500, true},
		{"F1", f1, false, false, 600, true},
		{"software-sent Unicode text", vkPacket, false, true, 700, false},
		{"its release", vkPacket, true, true, 701, false},
		{"Enter", 0x0D, false, false, 800, true},
		{"release of a key pressed before the hook started", 'Z', true, false, 900, false},
	})
}

func TestCombinations(t *testing.T) {
	run(t, []step{
		{"Shift", lShift, false, false, 0, true},
		{"Shift auto-repeat", lShift, false, false, 500, false},
		{"A", 'A', false, false, 530, true},
		{"A released", 'A', true, false, 600, true},
		{"Shift released", lShift, true, false, 650, true},
		{"Ctrl", lCtrl, false, false, 800, true},
		{"C", 'C', false, false, 850, true},
		{"Ctrl released, C still held", lCtrl, true, false, 900, true},
		{"C auto-repeat", 'C', false, false, 950, false},
		{"C released", 'C', true, false, 1000, true},
	})
}

// The IME's hook runs after Keytune's: the real key is seen, then the IME's rewrite. One press, one release.
func TestIMEAfterKeytune(t *testing.T) {
	run(t, []step{
		{"real d", 'D', false, false, 0, true},
		{"injected Backspace", backspace, false, true, 0.3, false},
		{"injected Backspace released", backspace, true, true, 0.4, false},
		{"injected letter", 'E', false, true, 0.6, false},
		{"injected letter released", 'E', true, true, 0.7, false},
		{"real d released", 'D', true, false, 80, true},
	})
}

// The IME's hook runs first and swallows the real key: only its rewrite is seen. One press, one release.
func TestIMEBeforeKeytune(t *testing.T) {
	run(t, []step{
		{"earlier real key", 'A', false, false, 0, true},
		{"earlier real key released", 'A', true, false, 60, true},
		{"injected Backspace", backspace, false, true, 200, true},
		{"injected letter, chained", 'D', false, true, 200.4, false},
		{"injected Backspace released", backspace, true, true, 200.5, true},
		{"injected letter released", 'D', true, true, 200.6, false},
		{"injected letter, chained 11 ms later", 'E', false, true, 211, false},
		{"real d released (its down was swallowed)", 'D', true, false, 260, false},
	})
}

func TestRealKeysNeverMerged(t *testing.T) {
	run(t, []step{
		{"real key", 'A', false, false, 0, true},
		{"second real key 2 ms later", 'S', false, false, 2, true},
		{"first released", 'A', true, false, 90, true},
		{"second released 0.5 ms later", 'S', true, false, 90.5, true},
	})
}

// On-screen keyboards and key remappers send every key as synthetic, at typing speed.
func TestSyntheticTyping(t *testing.T) {
	run(t, []step{
		{"first", 'A', false, true, 0, true},
		{"first released", 'A', true, true, 70, true},
		{"second", 'S', false, true, 150, true},
		{"second released", 'S', true, true, 220, true},
	})
}

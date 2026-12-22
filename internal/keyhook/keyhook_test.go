package keyhook

import "testing"

func TestTranslate(t *testing.T) {
	tr := newTranslator()
	steps := []struct {
		name                string
		vk                  uint32
		up, shift, modifier bool
		want                Event
		emitted             bool
	}{
		{"letter", 'A', false, false, false, Event{Key: "a", Code: "KeyA"}, true},
		{"auto-repeat while held", 'A', false, false, false, Event{}, false},
		{"release", 'A', true, false, false, Event{Code: "KeyA", Up: true}, true},
		{"shift + 1", '1', false, true, false, Event{Key: "!", Code: "Digit1"}, true},
		{"period", 0xBE, false, false, false, Event{Key: ".", Code: "Period"}, true},
		{"Ctrl+C shortcut", 'C', false, false, true, Event{}, false},
		{"Ctrl released, C still held", 'C', false, false, false, Event{}, false},
		{"ignored key (F1)", 0x70, false, false, false, Event{}, false},
		{"Enter", 0x0D, false, false, false, Event{Key: "Enter", Code: "Enter"}, true},
	}
	for _, s := range steps {
		got, ok := tr.translate(s.vk, s.up, s.shift, s.modifier, 0)
		if ok != s.emitted || got != s.want {
			t.Errorf("%s: got %+v (%v), want %+v (%v)", s.name, got, ok, s.want, s.emitted)
		}
	}
}

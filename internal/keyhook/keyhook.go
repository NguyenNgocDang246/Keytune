// Package keyhook captures key presses system-wide. Keys only pass through memory to trigger sounds; nothing is recorded.
package keyhook

// Event mirrors the browser's KeyboardEvent (key, code) so the frontend can reuse one normalizer.
type Event struct {
	Key  string  `json:"key,omitempty"`
	Code string  `json:"code"`
	Up   bool    `json:"up,omitempty"`
	T    float64 `json:"t"` // ms, only used to measure the gap between two keys
}

type translator struct {
	held map[uint32]bool
}

func newTranslator() *translator {
	return &translator{held: map[uint32]bool{}}
}

// translate drops auto-repeat while a key is held, and shortcuts with Ctrl/Alt/Win.
func (tr *translator) translate(vk uint32, up, shift, withModifier bool, t float64) (Event, bool) {
	code, key, ok := keyFor(vk, shift)
	if !ok {
		return Event{}, false
	}
	if up {
		delete(tr.held, vk)
		return Event{Code: code, Up: true, T: t}, true
	}
	if tr.held[vk] {
		return Event{}, false
	}
	tr.held[vk] = true
	if withModifier {
		return Event{}, false
	}
	return Event{Key: key, Code: code, T: t}, true
}

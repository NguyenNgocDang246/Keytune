// Package keyhook captures key presses system-wide and reduces them to press/release signals.
// Which key was pressed never leaves this package: keys only pass through memory to trigger sounds.
package keyhook

import "time"

// Software rewriting text (e.g. a Vietnamese IME turning "dd" into "đ") sends a burst of synthetic keys.
// A synthetic key within echoWindow of the previous key belongs to that key's press, so a burst gives one signal.
// Real keys are never merged.
const echoWindow = 12 * time.Millisecond

type translator struct {
	down     map[uint32]bool // keys held down; true if the press was signaled, so the release is too
	lastDown time.Time
}

func newTranslator() *translator {
	return &translator{down: map[uint32]bool{}}
}

// translate reports whether a key event becomes a signal: a press, or a release when up.
// Every press signal is followed by exactly one release signal.
func (tr *translator) translate(vk uint32, up, injected bool, t time.Time) bool {
	if !sounding(vk) {
		return false
	}
	signaled, held := tr.down[vk]
	if up {
		delete(tr.down, vk)
		return signaled
	}
	if held { // auto-repeat
		return false
	}
	signal := !injected || t.Sub(tr.lastDown) >= echoWindow
	tr.lastDown = t
	tr.down[vk] = signal
	return signal
}

// Every key sounds, except codes that are not a key.
func sounding(vk uint32) bool {
	return vk != 0xE7 && vk != 0xFF // VK_PACKET (Unicode text sent by software), unmapped driver codes
}

package keyhook

import (
	"strconv"
	"strings"
)

type keyDef struct {
	code, key, shifted string
}

// Windows virtual-key code → code/key on a US layout. Enough to classify keys (letter, digit, punctuation…);
// the exact character does not matter.
var keymap = buildKeymap()

func buildKeymap() map[uint32]keyDef {
	m := map[uint32]keyDef{
		0x08: {"Backspace", "Backspace", "Backspace"},
		0x0D: {"Enter", "Enter", "Enter"},
		0x20: {"Space", " ", " "},
		0x2E: {"Delete", "Delete", "Delete"},
		0x6A: {"NumpadMultiply", "*", "*"},
		0x6B: {"NumpadAdd", "+", "+"},
		0x6D: {"NumpadSubtract", "-", "-"},
		0x6E: {"NumpadDecimal", ".", "."},
		0x6F: {"NumpadDivide", "/", "/"},
		0xBA: {"Semicolon", ";", ":"},
		0xBB: {"Equal", "=", "+"},
		0xBC: {"Comma", ",", "<"},
		0xBD: {"Minus", "-", "_"},
		0xBE: {"Period", ".", ">"},
		0xBF: {"Slash", "/", "?"},
		0xC0: {"Backquote", "`", "~"},
		0xDB: {"BracketLeft", "[", "{"},
		0xDC: {"Backslash", `\`, "|"},
		0xDD: {"BracketRight", "]", "}"},
		0xDE: {"Quote", "'", `"`},
	}
	for c := 'A'; c <= 'Z'; c++ {
		letter := string(c)
		m[uint32(c)] = keyDef{"Key" + letter, strings.ToLower(letter), letter}
	}
	const shiftedDigits = ")!@#$%^&*("
	for d := 0; d <= 9; d++ {
		digit := strconv.Itoa(d)
		m[uint32('0'+d)] = keyDef{"Digit" + digit, digit, string(shiftedDigits[d])}
		m[uint32(0x60+d)] = keyDef{"Numpad" + digit, digit, digit}
	}
	return m
}

func keyFor(vk uint32, shift bool) (code, key string, ok bool) {
	def, ok := keymap[vk]
	if !ok {
		return "", "", false
	}
	if shift {
		return def.code, def.shifted, true
	}
	return def.code, def.key, true
}

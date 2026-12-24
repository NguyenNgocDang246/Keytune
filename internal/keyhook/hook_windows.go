//go:build windows

package keyhook

import (
	"runtime"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32                  = windows.NewLazySystemDLL("user32.dll")
	procSetWindowsHookEx    = user32.NewProc("SetWindowsHookExW")
	procUnhookWindowsHookEx = user32.NewProc("UnhookWindowsHookEx")
	procCallNextHookEx      = user32.NewProc("CallNextHookEx")
	procGetMessage          = user32.NewProc("GetMessageW")
	procPostThreadMessage   = user32.NewProc("PostThreadMessageW")
	procGetAsyncKeyState    = user32.NewProc("GetAsyncKeyState")
)

const (
	whKeyboardLL  = 13
	wmQuit        = 0x0012
	llkhfInjected = 0x10
	llkhfUp       = 0x80

	vkControl = 0x11
	vkMenu    = 0x12
	vkLWin    = 0x5B
	vkRWin    = 0x5C
)

type kbdllhookstruct struct {
	VkCode, ScanCode, Flags, Time uint32
	ExtraInfo                     uintptr
}

type msg struct {
	hwnd           uintptr
	message        uint32
	wParam, lParam uintptr
	time           uint32
	pt             [2]int32
	lPrivate       uint32
}

type session struct {
	tr      *translator
	signals chan bool // true = release
}

// Windows callbacks are never freed, so the hook procedure is created once and reads the current session.
// It only runs on the hook thread, which is also the only one that sets current.
var (
	current  *session
	hookProc = windows.NewCallback(func(nCode, wParam uintptr, k *kbdllhookstruct) uintptr {
		if s := current; s != nil && int32(nCode) >= 0 {
			s.handle(k)
		}
		r, _, _ := procCallNextHookEx.Call(0, nCode, wParam, uintptr(unsafe.Pointer(k)))
		return r
	})
)

func (s *session) handle(k *kbdllhookstruct) {
	up := k.Flags&llkhfUp != 0
	injected := k.Flags&llkhfInjected != 0
	modifier := !up && (pressed(vkControl) || pressed(vkMenu) || pressed(vkLWin) || pressed(vkRWin))
	if s.tr.translate(k.VkCode, up, injected, modifier, time.Now()) {
		select {
		case s.signals <- up:
		default:
		}
	}
}

// Start installs a WH_KEYBOARD_LL hook on a dedicated OS thread with a message loop (Windows requires one).
// The hook must return quickly, so signals go through a channel and another goroutine delivers them.
// emit receives up = false for a press, true for a release.
// Only one hook may run at a time; stop returns once it has been removed.
func Start(emit func(up bool)) (stop func(), err error) {
	s := &session{tr: newTranslator(), signals: make(chan bool, 256)}
	started := make(chan error, 1)
	done := make(chan struct{})
	var threadID uint32

	go func() {
		defer close(done)
		runtime.LockOSThread()
		threadID = windows.GetCurrentThreadId()
		current = s
		defer func() { current = nil }()

		hook, _, callErr := procSetWindowsHookEx.Call(whKeyboardLL, hookProc, 0, 0)
		if hook == 0 {
			started <- callErr
			return
		}
		started <- nil

		var m msg
		for {
			r, _, _ := procGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
			if int32(r) <= 0 {
				break
			}
		}
		procUnhookWindowsHookEx.Call(hook)
		close(s.signals)
	}()

	if err := <-started; err != nil {
		return nil, err
	}
	go func() {
		for up := range s.signals {
			emit(up)
		}
	}()
	return func() {
		procPostThreadMessage.Call(uintptr(threadID), wmQuit, 0, 0)
		<-done
	}, nil
}

func pressed(vk uintptr) bool {
	r, _, _ := procGetAsyncKeyState.Call(vk)
	return r&0x8000 != 0
}

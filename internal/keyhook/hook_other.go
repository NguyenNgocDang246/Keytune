//go:build !windows

package keyhook

import "errors"

// No hook for this OS yet: the frontend falls back to keys typed in its own window.
func Start(emit func(Event)) (stop func(), err error) {
	return nil, errors.New("system-wide key capture is not supported on this OS")
}

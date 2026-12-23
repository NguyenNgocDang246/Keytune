//go:build !windows

package autostart

import "errors"

func Enabled() bool { return false }

func Set(on bool) error {
	return errors.New("starting at sign-in is not supported on this OS")
}

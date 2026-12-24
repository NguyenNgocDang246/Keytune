//go:build !windows

package keyhook

import "errors"

func Start(emit func(up bool)) (stop func(), err error) {
	return nil, errors.New("system-wide key capture is not supported on this OS")
}

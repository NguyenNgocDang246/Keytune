package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestEngineHandler(t *testing.T) {
	h := engineHandler(fstest.MapFS{
		"engine/index.js": {Data: []byte("engine")},
		"go.mod":          {Data: []byte("secret")},
	})
	for path, want := range map[string]int{
		"/engine/index.js":    http.StatusOK,
		"/go.mod":             http.StatusNotFound,
		"/engine/../go.mod":   http.StatusNotFound,
		"/engine/..%2fgo.mod": http.StatusNotFound,
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		if w.Code != want {
			t.Errorf("%s: got %d %q, want %d", path, w.Code, w.Body.String(), want)
		}
	}
}

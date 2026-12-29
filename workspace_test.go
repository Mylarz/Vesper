package main

import (
	"os"
	"strings"
	"testing"
)

func TestWorkspaceRoundtrip(t *testing.T) {
	dir := t.TempDir()
	const a = `{"wall":1,"positions":{},"hidden":[],"memo":"local"}`
	pins := []dockPin{{strings.Repeat("a", 32), "local.exe"}}
	check := func(s string) bool { return s == "local.exe" }
	if !writeWorkspace(dir, 1, a, pins, check) {
		t.Fatal("write")
	}
	for _, i := range []int{-1, 4, 99} {
		if writeWorkspace(dir, i, a, pins, check) {
			t.Fatal("invalid slot")
		}
	}
	if writeWorkspace(dir, 1, "{}", pins, check) || writeWorkspace(dir, 1, a, append(pins, pins...), check) {
		t.Fatal("invalid overwrite")
	}
	w, ok := readWorkspace(dir, 1, check)
	if !ok || w.Layout != a || len(w.Pins) != 1 || w.Pins[0] != pins[0] {
		t.Fatal("round trip")
	}
	if _, ok := readWorkspace(dir, 1, func(string) bool { return false }); ok {
		t.Fatal("pin validation")
	}
	if os.WriteFile(workspacePath(dir, 1), []byte("{"), 0600) != nil {
		t.Fatal("test setup")
	}
	if _, ok := readWorkspace(dir, 1, check); ok {
		t.Fatal("truncated workspace")
	}
}
func TestMalformedLayout(t *testing.T) {
	for _, extra := range []string{`"profiles":{"true":null}`, `"sizes":{"x":200}`, `"fps":0`, `"widgetCopies":"x"`, `"cardData":{"x":4}`, `"resolution":9000`, `"pins":{}`} {
		if valid([]byte(`{"wall":0,"hidden":[],"positions":{},` + extra + `}`)) {
			t.Fatal(extra)
		}
	}
}

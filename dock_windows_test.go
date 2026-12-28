package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Run on Windows. The picker result is simulated and no process is launched.
func TestDockPinFile(t *testing.T) {
	dir := t.TempDir()
	pinPath := filepath.Join(dir, "dock-pins.json")
	selected := filepath.Join(dir, "Sample application.exe")
	if !validDockPath(selected) {
		t.Skip("test directory requires a fixed local drive")
	}
	if e := os.WriteFile(selected, []byte("test fixture"), 0600); e != nil {
		t.Fatal(e)
	}
	d := dockState{path: pinPath}
	choose := func(path string) string {
		d.picker = make(chan string, 1)
		if d.finishPick() != "pending" {
			t.Fatal("picker did not wait for selection")
		}
		d.picker <- path
		return d.finishPick()
	}
	if choose("") != "cancelled" || len(d.pins) != 0 {
		t.Fatal("cancelled selection persisted")
	}
	if choose(selected) != "pinned" || len(d.pins) != 1 {
		t.Fatal("pin failed")
	}
	if choose(selected) == "pinned" || len(d.pins) != 1 {
		t.Fatal("duplicate pin")
	}
	if len(d.pins[0].ID) != 32 || d.launch("unknown-key") {
		t.Fatal("unexpected pin ID")
	}
	data, e := json.Marshal(d.entries(false))
	if e != nil {
		t.Fatal(e)
	}
	if strings.Contains(string(data), ".exe") || strings.Contains(string(data), "dock-pins.json") {
		t.Fatal("path crossed the renderer bridge")
	}
	other := filepath.Join(dir, "Second.EXE")
	if e := os.WriteFile(other, nil, 0600); e != nil {
		t.Fatal(e)
	}
	if choose(other) != "pinned" || len(d.pins) != 2 {
		t.Fatal("second pin failed")
	}
	id := d.pins[1].ID
	if !d.change(id, -1) || d.pins[0].ID != id || d.change(id, -1) {
		t.Fatal("invalid reordering")
	}
	if !d.change(id, 0) || len(d.pins) != 1 {
		t.Fatal("removal failed")
	}
	raw, e := os.ReadFile(pinPath)
	if e != nil {
		t.Fatal(e)
	}
	var restored []dockPin
	if json.Unmarshal(raw, &restored) != nil || len(restored) != 1 || restored[0] != d.pins[0] {
		t.Fatal("disk state does not match dock")
	}
}
func TestInvalidDockPaths(t *testing.T) {
	for _, path := range []string{"", "relative.exe", `C:\folder\one.lnk`, `C:\tool.exe /args`, `C:\folder\..\tool.exe`, `C:\x:tool.exe`, `\\server\share\app.exe`, `\\?\C:\tool.exe`, "C:\\bad\x00.exe"} {
		if validDockPath(path) {
			t.Errorf("accepted invalid path %q", path)
		}
	}
}

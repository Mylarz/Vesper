package main

import (
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"time"
)

const maxDockPins = 24

type dockPin struct{ ID, Path string }
type workspaceRecord struct {
	Version int
	Saved   int64
	Layout  string
	Pins    []dockPin
}

func readLimited(path string, limit int64) ([]byte, error) {
	f, e := os.Open(path)
	if e != nil {
		return nil, e
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, limit+1))
	if int64(len(b)) > limit {
		return nil, os.ErrInvalid
	}
	return b, e
}
func workspacePath(dir string, slot int) string {
	if slot < 0 || slot > 3 {
		return ""
	}
	return filepath.Join(dir, []string{"workspace.restore.json", "workspace.1.json", "workspace.2.json", "workspace.3.json"}[slot])
}
func (w workspaceRecord) check(allowed func(string) bool) bool {
	if w.Version != 1 || w.Saved <= 0 || !valid([]byte(w.Layout)) || len(w.Pins) > maxDockPins {
		return false
	}
	ids := map[string]bool{}
	for _, p := range w.Pins {
		if _, err := hex.DecodeString(p.ID); err != nil || len(p.ID) != 32 || ids[p.ID] || !allowed(p.Path) {
			return false
		}
		ids[p.ID] = true
	}
	return true
}
func readWorkspace(dir string, slot int, allowed func(string) bool) (workspaceRecord, bool) {
	var w workspaceRecord
	b, err := readLimited(workspacePath(dir, slot), 4<<20)
	ok := err == nil && json.Unmarshal(b, &w) == nil && w.check(allowed)
	return w, ok
}
func writeWorkspace(dir string, slot int, layout string, pins []dockPin, allowed func(string) bool) bool {
	path := workspacePath(dir, slot)
	w := workspaceRecord{1, time.Now().UnixMilli(), layout, pins}
	if path == "" || !w.check(allowed) {
		return false
	}
	b, e := json.Marshal(w)
	return e == nil && len(b) <= 4<<20 && atomicWrite(path, string(b)) == nil
}

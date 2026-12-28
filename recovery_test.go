package main

import (
	"path/filepath"
	"testing"
	"time"
)

func TestLaunchRecovery(t *testing.T) {
	dir := t.TempDir()
	now := time.Unix(1000, 0)
	for i, want := range []bool{false, false, true} {
		got, clean, err := beginLaunch(dir, now.Add(time.Duration(i)*time.Second), false)
		if err != nil || got != want {
			t.Fatalf("launch %d: %v %v", i, got, err)
		}
		if got {
			clean()
		}
	}
	if safe, _, _ := beginLaunch(dir, now, false); safe {
		t.Fatal("clean exit did not reset count")
	}
	if safe, _, _ := beginLaunch(dir, now.Add(4*time.Minute), false); safe {
		t.Fatal("old failures counted")
	}
	if safe, _, _ := beginLaunch(dir, now, true); !safe {
		t.Fatal("manual safe mode ignored")
	}
}
func TestResetCheckpoint(t *testing.T) {
	p := filepath.Join(t.TempDir(), "layout.json")
	before := `{"wall":2,"hidden":["clock"],"positions":{}}`
	if save(p, before) != nil || checkpoint(p) != nil || resetLayout(p) != nil {
		t.Fatal("reset failed")
	}
	if load(p) == before || load(p) == "" || load(p+".session") != before || load(p+".before-reset") != before {
		t.Fatal("recovery history missing")
	}
}

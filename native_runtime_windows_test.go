package main

import "testing"

func TestIslandGeometry(t *testing.T) {
	area := rect{-1920, 40, 0, 1080}
	for _, dpi := range []uintptr{0, 96, 144, 192} {
		for _, x := range []float64{-1, 0, .5, 1, 2} {
			b := islandRect(area, dpi, true, 1, x)
			if !area.covers(b) || !b.valid() || b.Y != area.Y {
				t.Fatal(b)
			}
			if dpi == 144 && b.R-b.X != 510 {
				t.Fatal("incorrect DPI")
			}
		}
	}
}
func TestDisplayLoss(t *testing.T) {
	old := monitor{Bounds: rect{0, 0, 1920, 1080}, Work: rect{0, 0, 1920, 1040}}
	now := old
	now.Work.B -= 20
	if displayPresent("island", old, []monitor{now}) || !displayPresent("wallpaper", old, []monitor{now}) || displayPresent("wallpaper", old, nil) {
		t.Fatal("wrong layer survival")
	}
	if old.Work.covers(old.Bounds) || old.Bounds.covers(rect{}) {
		t.Fatal("fullscreen false positive")
	}
}
func TestLateSpectrum(t *testing.T) {
	old := make(chan struct{})
	close(old)
	captureStop = make(chan struct{})
	defer func() { captureStop = nil; frames.Store(nil) }()
	current := &spectrum{3}
	publishSpectrum(captureStop, current)
	publishSpectrum(old, &spectrum{9})
	if frames.Load() != current {
		t.Fatal("old endpoint frame published")
	}
}

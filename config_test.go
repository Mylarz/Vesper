package main

import (
	"math"
	"os"
	"path/filepath"
	"testing"
)

func TestRecovery(t *testing.T) {
	p := filepath.Join(t.TempDir(), "layout.json")
	a := `{"wall":0,"hidden":[],"positions":{}}`
	b := `{"wall":1,"hidden":["clock"],"positions":{"clock":[0.5,0.2]}}`
	for _, s := range []string{a, b, b} {
		if err := save(p, s); err != nil {
			t.Fatal(err)
		}
	}
	if load(p) != b || load(p+".bak") != a {
		t.Fatal("snapshot mismatch")
	}
	if err := os.WriteFile(p, []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if load(p) != a {
		t.Fatal("backup not restored")
	}
}
func TestInvalid(t *testing.T) {
	for _, s := range []string{"", "{}", "null", `{"wall":4,"hidden":[],"positions":{}}`} {
		if valid([]byte(s)) {
			t.Fatal("invalid layout accepted")
		}
	}
}
func TestSilence(t *testing.T) {
	if analyze([1024]float64{}) != (spectrum{}) {
		t.Fatal("noise floor")
	}
}
func TestFrequency(t *testing.T) {
	for _, f := range []int{2, 17, 64, 200, 460} {
		var a [1024]float64
		for i := range a {
			a[i] = .1 * math.Sin(float64(i*f)*2*math.Pi/1024)
		}
		out := analyze(a)
		peak := 0
		for i, v := range out {
			if v > out[peak] {
				peak = i
			}
			if v < 0 || v > 255 {
				t.Fatal(v)
			}
		}
		if peak != int(math.Sqrt(float64(f-1)/511)*128) {
			t.Fatal(f, peak)
		}
	}
}

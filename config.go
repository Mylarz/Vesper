package main

import (
	"encoding/json"
	"math"
	"math/cmplx"
	"os"
	"path/filepath"
)

const maxLayout = 1 << 20

type geometry struct {
	Wall                       *int
	Hidden                     []string
	Positions                  map[string][]float64
	Sizes, Opacity, LayerOrder map[string]float64
}

func (g geometry) sane() bool {
	if g.Wall == nil || *g.Wall < 0 || *g.Wall > 2 || g.Hidden == nil || g.Positions == nil {
		return false
	}
	for _, xy := range g.Positions {
		if len(xy) != 2 {
			return false
		}
	}
	for _, z := range g.Sizes {
		if z < .25 || z > 4 {
			return false
		}
	}
	return true
}
func valid(b []byte) bool {
	var v struct {
		geometry
		Profiles                         map[string]geometry
		WidgetCopies, Todos, Pins, Order []string
		CardData                         map[string]map[string]json.RawMessage
		Displays                         map[string]string
		FPS, Resolution                  *float64
	}
	if len(b) > maxLayout || json.Unmarshal(b, &v) != nil || !v.sane() || len(v.WidgetCopies) > 8 {
		return false
	}
	if v.FPS != nil && (*v.FPS < 1 || *v.FPS > 240) || v.Resolution != nil && (*v.Resolution < 1 || *v.Resolution > 4096) {
		return false
	}
	for _, g := range v.Profiles {
		if !g.sane() {
			return false
		}
	}
	return true
}
func load(p string) string {
	for _, f := range []string{p, p + ".bak"} {
		if b, e := readLimited(f, maxLayout); e == nil && valid(b) {
			return string(b)
		}
	}
	return ""
}
func atomicWrite(p, s string) error {
	f, e := os.CreateTemp(filepath.Dir(p), "save*.tmp")
	if e != nil {
		return e
	}
	defer os.Remove(f.Name())
	_, e = f.WriteString(s)
	if e == nil {
		e = f.Sync()
	}
	c := f.Close()
	if e != nil {
		return e
	}
	if c != nil {
		return c
	}
	return os.Rename(f.Name(), p)
}
func save(p, s string) error {
	if !valid([]byte(s)) {
		return os.ErrInvalid
	}
	if old := load(p); old != "" && old != s {
		if e := atomicWrite(p+".bak", old); e != nil {
			return e
		}
	}
	return atomicWrite(p, s)
}

type spectrum [128]int

func analyze(samples [1024]float64) (out spectrum) {
	var x [1024]complex128
	for i, j := 0, 0; i < 1024; i++ {
		x[j] = complex(samples[i]*(.5-.5*math.Cos(2*math.Pi*float64(i)/1023)), 0)
		bit := 512
		for ; j&bit != 0; bit >>= 1 {
			j ^= bit
		}
		j ^= bit
	}
	for n := 2; n <= 1024; n *= 2 {
		step := cmplx.Rect(1, -2*math.Pi/float64(n))
		for start := 0; start < 1024; start += n {
			w := complex(1., 0.)
			for j := start; j < start+n/2; j++ {
				v := x[j+n/2] * w
				x[j+n/2] = x[j] - v
				x[j] += v
				w *= step
			}
		}
	}
	for i := 1; i < 512; i++ {
		k := int(math.Sqrt(float64(i-1)/511) * 128)
		out[k] = max(out[k], min(255, int(math.Log1p(cmplx.Abs(x[i])*2)*43)))
	}
	return
}

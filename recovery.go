package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"time"
)

// A clean exit clears the marker. Only consecutive abnormal exits during
// startup count toward recovery. Recovery never reopens the suspect layout.
type attempt struct {
	Started int64
	Count   int
}

func beginLaunch(dir string, now time.Time, manual bool) (bool, func(), error) {
	path := filepath.Join(dir, "launch.json")
	var prev attempt
	data, _ := os.ReadFile(path)
	if json.Unmarshal(data, &prev) != nil || prev.Count < 0 || now.Unix() < prev.Started || now.Unix()-prev.Started > 180 {
		prev = attempt{}
	}
	safe := manual || prev.Count >= 2
	b, _ := json.Marshal(attempt{now.Unix(), min(prev.Count+1, 3)})
	e := atomicWrite(path, string(b))
	return safe, func() { _ = os.Remove(path) }, e
}

// Keep the last working session independently of the change-by-change backup.
func checkpoint(path string) error {
	raw := load(path)
	if raw == "" {
		return nil
	}
	return atomicWrite(path+".session", raw)
}
func resetLayout(path string) error {
	if old := load(path); old != "" {
		if err := atomicWrite(path+".before-reset", old); err != nil {
			return err
		}
	}
	return save(path, `{"wall":0,"positions":{},"hidden":[],"profiles":{}}`)
}

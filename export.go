package main

import (
	"bytes"
	"encoding/base64"
	"image/png"
	"os"
	"path/filepath"
)

// Accept canvas PNGs only. The renderer never supplies a filesystem path.
func exportFrame(dir, data string) string {
	if len(data) > 32<<20 {
		return ""
	}
	buf, err := base64.StdEncoding.DecodeString(data)
	if err != nil {
		return ""
	}
	cfg, err := png.DecodeConfig(bytes.NewReader(buf))
	if err != nil || cfg.Width > 2560 || cfg.Height > 8192 || int64(cfg.Width)*int64(cfg.Height) > 12000000 {
		return ""
	}
	if _, err = png.Decode(bytes.NewReader(buf)); err != nil {
		return ""
	}
	folder := filepath.Join(dir, "Frames")
	if os.MkdirAll(folder, 0700) != nil {
		return ""
	}
	f, err := os.CreateTemp(folder, "Vesper-*.png")
	if err != nil {
		return ""
	}
	_, err = f.Write(buf)
	closeErr := f.Close()
	if err != nil || closeErr != nil {
		os.Remove(f.Name())
		return ""
	}
	return filepath.Base(f.Name())
}

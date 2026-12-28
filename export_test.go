package main

import (
	"bytes"
	"encoding/base64"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

func TestFrameExport(t *testing.T) {
	dir := t.TempDir()
	var buf bytes.Buffer
	if err := png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 20, 20))); err != nil {
		t.Fatal(err)
	}
	encode := base64.StdEncoding.EncodeToString
	for _, bad := range []string{"!", "", encode([]byte("invalid")), encode(buf.Bytes()[:35])} {
		if exportFrame(dir, bad) != "" {
			t.Fatal("accepted invalid frame")
		}
	}
	name := exportFrame(dir, encode(buf.Bytes()))
	data, err := os.ReadFile(filepath.Join(dir, "Frames", name))
	if err != nil || !bytes.Equal(data, buf.Bytes()) || name == exportFrame(dir, encode(buf.Bytes())) {
		t.Fatal("missing, changed or overwritten frame")
	}
}

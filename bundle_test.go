package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBundledDocument(t *testing.T) {
	for _, mode := range []string{"editor", "island", "wallpaper"} {
		var bridge strings.Builder
		for _, key := range []string{"rendererHealth", "desktopAction", "loadLayout", "writeLayout", "workspaceList", "workspaceSave", "workspaceLoad", "reloadEditor", "healthInfo"} {
			bridge.WriteString(bridgeScript(key, "test-ticket"))
		}
		page := renderPage(mode, bridge.String())
		if strings.Contains(page, "/*SCRIPT*/") || strings.Contains(page, "script-src 'unsafe-inline'") || !strings.Contains(page, "startVesper();") || len(page) > 1900000 {
			t.Fatal(mode)
		}
		if dir := os.Getenv("VESPER_TEST_HTML"); dir != "" {
			if e := os.WriteFile(filepath.Join(dir, mode+".html"), []byte(page), 0600); e != nil {
				t.Fatal(e)
			}
		}
	}
}

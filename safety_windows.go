package main

import (
	"fmt"
	"github.com/jchv/go-webview2/webviewloader"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"time"
	"unsafe"
)

// Use an independent OS message queue so a blocked renderer cannot swallow
// the emergency shortcut. Only our own process and its children are closed.
func emergency(h uintptr) bool {
	ready := make(chan bool, 1)
	go func() {
		runtime.LockOSThread()
		if win("RegisterHotKey", 0, 91, 0x4007, 0x79) == 0 {
			ready <- false
			return
		}
		ready <- true
		var msg struct {
			Wnd     uintptr
			Message uint32
			W, L    uintptr
			Time    uint32
			Point   [2]int32
			Private uint32
		}
		for int32(win("GetMessageW", uintptr(unsafe.Pointer(&msg)), 0, 0, 0)) > 0 {
			if msg.Message == 0x312 && msg.W == 91 {
				win("UnregisterHotKey", 0, 91)
				win("PostMessageW", h, 16, 0, 0)
				time.Sleep(2500 * time.Millisecond)
				os.Exit(0)
			}
		}
	}()
	return <-ready
}
func runtimeVersion() string {
	version, e := webviewloader.GetInstalledVersion()
	if e != nil || version == "" {
		log.Printf("WebView2 unavailable: %v", e)
		win("MessageBoxW", 0, uintptr(unsafe.Pointer(wide("Vesper needs Microsoft Edge WebView2 Runtime. Install or repair the Evergreen Runtime from Microsoft, then open Vesper again."))), uintptr(unsafe.Pointer(wide("Vesper"))), 16)
		return ""
	}
	return version
}
func diagnostics(dir string, version string, safe, hotkey bool) bool {
	var m runtime.MemStats
	runtime.ReadMemStats(&m)
	report := fmt.Sprintf("Vesper private beta\r\nUTC %s\r\nWindows %s\r\nGo %s\r\nWebView2 %s\r\nDisplays %d\r\nRecovery %t\r\nEmergency shortcut %t\r\nGo heap %d bytes (excludes WebView2)\r\nWallpaper %t\r\nIsland %t\r\n", time.Now().UTC().Format(time.RFC3339), runtime.GOARCH, runtime.Version(), version, len(screens()), safe, hotkey, m.HeapAlloc, layers()["wallpaper"], layers()["island"])
	return atomicWrite(filepath.Join(dir, "Diagnostics.txt"), report) == nil
}

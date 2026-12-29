package main

import (
	"crypto/rand"

	"golang.org/x/sys/windows"
	"log"
	"time"

	web "github.com/jchv/go-webview2"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
)

func main() {
	runtime.LockOSThread()
	dir := filepath.Join(os.Getenv("LOCALAPPDATA"), "Vesper")
	if err := os.MkdirAll(dir, 0700); err != nil {
		panic(err)
	}
	layout := filepath.Join(dir, "layout.json")
	user := syscall.NewLazyDLL("user32.dll")
	win("SetProcessDpiAwarenessContext", ^uintptr(3))
	mode, mon := childMode()
	if mode == "editor" {
		mutex, e := windows.CreateMutex(nil, false, wide(`Local\VesperPrivateEditor`))
		if e == windows.ERROR_ALREADY_EXISTS {
			return
		}
		if e == nil {
			defer windows.CloseHandle(mutex)
		}
	}
	logPath := filepath.Join(dir, mode+".log")
	if info, e := os.Stat(logPath); e == nil && info.Size() > 1<<20 {
		_ = os.Rename(logPath, logPath+".old")
	}
	if f, e := os.OpenFile(logPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600); e == nil {
		defer f.Close()
		log.SetOutput(f)
	}
	version := runtimeVersion()
	if version == "" {
		return
	}
	safe, hotkey := false, false
	if mode == "editor" {
		manual := len(os.Args) == 2 && os.Args[1] == "--safe"
		recovery, clean, err := beginLaunch(dir, time.Now(), manual)
		if err != nil {
			log.Print("Startup guard unavailable: ", err)
		}
		safe = recovery
		if safe {
			layout = filepath.Join(dir, "safe.json")
		} else if err := checkpoint(layout); err != nil {
			log.Print("Checkpoint failed: ", err)
		}
		defer func() {
			if r := recover(); r != nil {
				panic(r)
			}
			clean()
		}()
	}
	profile := "Edge"
	if safe {
		profile = "RecoveryEdge"
	}

	// The WebView host shows its initial window synchronously. Keep it tiny
	// until the desktop region is calculated. Safe mode always opens the editor.
	shellHost := len(os.Args) == 2 && os.Args[1] == "--shell" && !safe
	normal := mode == "editor" && !safe && !(len(os.Args) == 2 && os.Args[1] == "--editor")
	width, height := uint(1100), uint(700)
	if normal || mode != "editor" {
		width, height = 1, 1
	}
	previous := win("GetForegroundWindow")
	w := web.NewWithOptions(web.WebViewOptions{DataPath: filepath.Join(dir, profile), AutoFocus: !normal && mode == "editor", WindowOptions: web.WindowOptions{Title: "Vesper", IconId: 1, Width: width, Height: height, Center: true}})
	if w == nil {
		panic("WebView2 unavailable")
	}
	defer w.Destroy()
	hwnd := uintptr(w.Window())
	if mode == "editor" {
		if normal {
			win("SetWindowPos", hwnd, 1, 0, 0, 0, 0, 0x13)
			if previous != 0 && previous != hwnd {
				win("SetForegroundWindow", previous)
			}
		} else {
			win("ShowWindow", hwnd, 3)
		}
		hotkey = emergency(hwnd)
		clean := tray(hwnd, func() {
			w.Dispatch(func() { w.Eval("if(typeof updateOverlay==='function' && transparent)updateOverlay(false)") })
		})
		defer clean()
		defer stopChild("island")
		defer stopChild("wallpaper")
	} else {
		win("SetWindowLongPtrW", hwnd, ^uintptr(15), 0x90000000)
		win("SetWindowLongPtrW", hwnd, ^uintptr(19), 0x80)
		if mode == "wallpaper" {
			if !attach(hwnd, mon) {
				log.Print("Desktop layer unavailable")
				return
			}
		} else {
			islandSize(hwnd, mon, false, 1, .5)
		}
	}
	token := rand.Text()
	var bootstrap strings.Builder
	bind := func(key string, f any) {
		bootstrap.WriteString(bridgeScript(key, token))
		if err := w.Bind(key, guarded(token, f)); err != nil {
			panic(err)
		}
	}
	bind("rendererHealth", func(ok bool) {
		if ok {
			log.Printf("Renderer ready, desktop mode %t", overlay)
		} else {
			log.Print("Renderer error. Restart Vesper in Safe Mode if needed.")
			if normal && !overlay {
				win("ShowWindow", hwnd, 3)
			}
		}
	})
	bind("loadLayout", func() string {
		if safe {
			return ""
		}
		return load(layout)
	})
	bind("healthInfo", func() map[string]any { return map[string]any{"safe": safe, "hotkey": hotkey, "version": version} })

	bind("systemStatus", func() systemInfo { return status(hwnd) })
	if mode == "editor" {
		if !safe {
			bindLauncher(bind, hwnd)
			bindSurface(bind, hwnd)
		}
		bind("shellHost", func() bool { return shellHost })
		bind("fullDesktop", func() bool {
			if safe || !overlay {
				return false
			}
			// A complete desktop needs no per-widget clipping region.
			return win("SetWindowRgn", hwnd, 0, 1) != 0
		})
		bind("startDesktop", func(index int, editor bool) int {
			if !normal || (editor && !shellHost) {
				win("ShowWindow", hwnd, 3)
				return -1
			}
			ms := screens()
			if index < 0 || index >= len(ms) {
				index = 0
				for i, m := range ms {
					if m.Flags&1 != 0 {
						index = i
						break
					}
				}
			}
			if !overlayMode(hwnd, true, index) {
				win("ShowWindow", hwnd, 3)
				return -1
			}
			return index
		})
		bind("exportScene", func(data string) string { return exportFrame(dir, data) })
		bind("diagnosticFile", func() bool { return diagnostics(dir, version, safe, hotkey) })
		bind("sessionSnapshot", func(which string) string {
			p := filepath.Join(dir, "layout.json")
			switch which {
			case "session":
				return load(p + ".session")
			case "reset":
				return load(p + ".before-reset")
			}
			return ""
		})
		bind("factoryLayout", func() bool {
			stopChild("island")
			stopChild("wallpaper")
			overlayMode(hwnd, false, 0)
			return resetLayout(filepath.Join(dir, "layout.json")) == nil
		})
		bind("overlayMode", func(active bool, index int) bool { return (!safe || !active) && overlayMode(hwnd, active, index) })
		bind("clipWidgets", func(boxes [][5]float64) bool { return clipWidgets(hwnd, boxes) })
		bind("layerState", layers)
		bind("setLayer", func(name string, i int, on bool) bool { return (!safe || !on) && layer(name, i, on) })
		bind("setStartup", func(on bool) bool { return (!safe || !on) && startup(on) })
		if !safe {
			bindDock(bind, hwnd, dir)
		}
		bind("listApps", running)
		bind("focusApp", activate)
		bind("writeLayout", func(s string) error { return save(layout, s) })
		bind("restoreBackup", func() string { return load(layout + ".bak") })
	} else if mode == "island" {
		bind("sizeIsland", func(open bool, zoom, x float64) { islandSize(hwnd, mon, open, zoom, x) })
	}
	if mode != "wallpaper" && !safe {
		bind("systemVolume", volume)
	}
	bind("mediaInfo", func() *metadata { return track.Load() })
	bind("seekSession", func(value float64) {
		select {
		case seekRequest <- value:
		default:
		}
	})
	bind("readBands", func() *spectrum { return frames.Load() })
	bind("listenSystem", func(on bool) {
		if !safe {
			capture(on)
		}
	})
	if mode != "wallpaper" && !safe {
		go mediaThread()
	}
	launch := func(path string, args ...string) bool {
		cmd := exec.Command(path, args...)
		if cmd.Start() != nil {
			return false
		}
		go cmd.Wait()
		return true
	}
	bind("desktopAction", func(action string) bool {
		root := os.Getenv("SystemRoot")
		switch action {
		case "allApps":
			cmd := exec.Command(filepath.Join(root, "explorer.exe"), "shell:AppsFolder")
			if cmd.Start() != nil {
				return false
			}
			go cmd.Wait()
			return true
		case "recycle":
			return launch(filepath.Join(root, "explorer.exe"), "shell:RecycleBinFolder")
		case "mute", "louder", "quieter":
			code := map[string]uintptr{"mute": 173, "louder": 175, "quieter": 174}[action]
			key := user.NewProc("keybd_event")
			key.Call(code, 0, 1, 0)
			key.Call(code, 0, 3, 0)
		case "files":
			return launch(filepath.Join(root, "explorer.exe"))
		case "notes", "calc":
			exe := map[string]string{"notes": "notepad.exe", "calc": "calc.exe"}[action]
			return launch(filepath.Join(root, "System32", exe))
		case "prev", "play", "next":
			code := map[string]uintptr{"next": 176, "prev": 177, "play": 179}[action]
			key := user.NewProc("keybd_event")
			key.Call(code, 0, 1, 0)
			key.Call(code, 0, 3, 0)
		default:
			return false
		}
		return true
	})
	var page string
	if mode == "editor" {
		bind("reloadEditor", func() {
			capture(false)
			overlayMode(hwnd, false, 0)
			w.Dispatch(func() { w.SetHtml(page) })
		})
	}
	page = renderPage(mode, bootstrap.String())
	w.SetHtml(page)
	w.Run()
}

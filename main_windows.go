package main

import (
	"embed"

	web "github.com/jchv/go-webview2"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
)

//go:embed ui/*
var files embed.FS

func read(name string) string {
	data, err := files.ReadFile("ui/" + name)
	if err != nil {
		panic(err)
	}
	return string(data)
}

func main() {
	runtime.LockOSThread()
	dir := filepath.Join(os.Getenv("LOCALAPPDATA"), "Vesper")
	if err := os.MkdirAll(dir, 0700); err != nil {
		panic(err)
	}
	layout := filepath.Join(dir, "layout.json")
	user := syscall.NewLazyDLL("user32.dll")
	user.NewProc("SetProcessDPIAware").Call()
	w := web.NewWithOptions(web.WebViewOptions{DataPath: filepath.Join(dir, "Edge"), AutoFocus: true, WindowOptions: web.WindowOptions{Title: "Vesper", Width: 1100, Height: 700, Center: true}})
	if w == nil {
		panic("WebView2 unavailable")
	}
	defer w.Destroy()
	hwnd := uintptr(w.Window())
	user.NewProc("ShowWindow").Call(hwnd, 3)
	bind := func(key string, f any) {
		if err := w.Bind(key, f); err != nil {
			panic(err)
		}
	}
	bind("loadLayout", func() string { return load(layout) })
	bind("writeLayout", func(s string) error { return save(layout, s) })
	bind("restoreBackup", func() string { return load(layout + ".bak") })
	bind("mediaInfo", func() *metadata { return track.Load() })
	bind("seekSession", func(value float64) {
		select {
		case seekRequest <- value:
		default:
		}
	})
	bind("readBands", func() *spectrum { return frames.Load() })
	bind("listenSystem", capture)
	go mediaThread()
	bind("desktopAction", func(action string) bool {
		root := os.Getenv("SystemRoot")
		switch action {
		case "minimize":
			user.NewProc("ShowWindowAsync").Call(hwnd, 6)
		case "files":
			return exec.Command(filepath.Join(root, "explorer.exe")).Start() == nil
		case "notes", "calc":
			exe := map[string]string{"notes": "notepad.exe", "calc": "calc.exe"}[action]
			return exec.Command(filepath.Join(root, "System32", exe)).Start() == nil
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
	html := strings.Replace(read("index.html"), "/*STYLE*/", read("style.css"), 1)
	w.SetHtml(strings.Replace(html, "/*SCRIPT*/", read("app.js"), 1))
	w.Run()
}

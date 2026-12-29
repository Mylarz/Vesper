package main

import (
	"bytes"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"

	ole "github.com/go-ole/go-ole"
	"golang.org/x/sys/windows"
)

type dockEntry struct {
	Key, Name string
	Pinned    bool
	Windows   []appWindow
}
type dockState struct {
	path    string
	pins    []dockPin
	images  map[string]string
	picker  chan string
	preview uintptr
}

var shellDock = windows.NewLazySystemDLL("shell32.dll")
var dwmDock = windows.NewLazySystemDLL("dwmapi.dll")
var queryPath = kernel.NewProc("QueryFullProcessImageNameW")

// Only local absolute executables selected through the native picker qualify.
// The renderer receives opaque IDs and cannot supply a launch path or arguments.
func validDockPath(path string) bool {
	if len(path) < 7 || strings.ContainsAny(path, "\x00\"") || !filepath.IsAbs(path) || len(filepath.VolumeName(path)) != 2 || filepath.Clean(path) != path || strings.Contains(path[2:], ":") || !strings.EqualFold(filepath.Ext(path), ".exe") {
		return false
	}
	drive := windows.GetDriveType(wide(path[:3]))
	return drive == 3
}
func pickDockPath(owner uintptr, result chan<- string) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	path := ""
	defer func() { result <- path }()
	if err := ole.CoInitializeEx(0, ole.COINIT_APARTMENTTHREADED); err != nil {
		return
	}
	defer ole.CoUninitialize()
	filter := utf16.Encode([]rune("Windows applications (*.exe)\x00*.exe\x00\x00"))
	var name [32768]uint16
	// OPENFILENAMEW. Keep the dialog on its own STA to avoid WebView2 reentrancy.
	var req struct {
		Size                           uint32
		Owner, Instance                uintptr
		Filter, CustomFilter           *uint16
		MaxCustom, FilterIndex         uint32
		File                           *uint16
		MaxFile                        uint32
		FileTitle                      *uint16
		MaxTitle                       uint32
		Directory, Title               *uint16
		Flags                          uint32
		FileOffset, Extension          uint16
		DefaultExtension               *uint16
		Data, Hook, Template, Reserved uintptr
		Reserved2, FlagsEx             uint32
	}
	req.Size = uint32(unsafe.Sizeof(req))
	req.Owner = owner
	req.Filter = &filter[0]
	req.FilterIndex = 1
	req.File = &name[0]
	req.MaxFile = uint32(len(name))
	req.Title = wide("Pin an application to Vesper")
	req.Flags = 0x80000 | 0x1000 | 0x800 | 0x8 | 0x4 | 0x02000000
	ok, _, _ := windows.NewLazySystemDLL("comdlg32.dll").NewProc("GetOpenFileNameW").Call(uintptr(unsafe.Pointer(&req)))
	if ok != 0 {
		path = syscall.UTF16ToString(name[:])
	}
}
func (d *dockState) persist(pins []dockPin) bool {
	data, e := json.Marshal(pins)
	if e != nil || atomicWrite(d.path, string(data)) != nil {
		return false
	}
	d.pins = pins
	return true
}
func (d *dockState) finishPick() string {
	if d.picker == nil {
		return "cancelled"
	}
	select {
	case path := <-d.picker:
		d.picker = nil
		if path == "" {
			return "cancelled"
		}
		if !validDockPath(path) {
			return "Choose an EXE on a local fixed drive."
		}
		if info, e := os.Stat(path); e != nil || !info.Mode().IsRegular() {
			return "Application unavailable."
		}
		for _, p := range d.pins {
			if strings.EqualFold(p.Path, path) {
				return "Already pinned."
			}
		}
		if len(d.pins) >= maxDockPins {
			return "Unpin an app first. Limit of 24."
		}
		var id [16]byte
		if _, e := rand.Read(id[:]); e != nil || !d.persist(append(d.pins, dockPin{hex.EncodeToString(id[:]), path})) {
			return "Could not save this pin."
		}
		return "pinned"
	default:
		return "pending"
	}
}
func (d *dockState) change(id string, step int) bool {
	for i, p := range d.pins {
		if id != p.ID {
			continue
		}
		next := append([]dockPin{}, d.pins...)
		switch step {
		case 0:
			next = append(next[:i], next[i+1:]...)
		case -1, 1:
			j := i + step
			if j < 0 || j >= len(next) {
				return false
			}
			next[i], next[j] = next[j], next[i]
		default:
			return false
		}
		return d.persist(next)
	}
	return false
}
func (d *dockState) launch(id string) bool {
	for _, p := range d.pins {
		if p.ID != id || !validDockPath(p.Path) {
			continue
		}
		if info, e := os.Stat(p.Path); e != nil || !info.Mode().IsRegular() {
			return false
		}
		// Use the system shell for Windows launch prompts. No command interpreter.
		result, _, _ := shellDock.NewProc("ShellExecuteW").Call(0, uintptr(unsafe.Pointer(wide("open"))), uintptr(unsafe.Pointer(wide(p.Path))), 0, uintptr(unsafe.Pointer(wide(filepath.Dir(p.Path)))), 1)
		return result > 32
	}
	return false
}
func (d *dockState) engine(id, action string) bool {
	for _, p := range d.pins {
		if p.ID != id || !validDockPath(p.Path) {
			continue
		}
		args := engineArgs(filepath.Base(p.Path), action)
		if args == nil {
			return false
		}
		info, e := os.Stat(p.Path)
		if e != nil || !info.Mode().IsRegular() {
			return false
		}
		cmd := exec.Command(p.Path, args...)
		cmd.Dir = filepath.Dir(p.Path)
		if cmd.Start() != nil {
			return false
		}
		go cmd.Wait()
		return true
	}
	return false
}
func dockImagePath(pid uint32) string {
	h, e := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if e != nil {
		return ""
	}
	defer windows.CloseHandle(h)
	var path [2048]uint16
	n := uint32(len(path))
	ok, _, _ := queryPath.Call(uintptr(h), 0, uintptr(unsafe.Pointer(&path)), uintptr(unsafe.Pointer(&n)))
	if ok == 0 {
		return ""
	}
	return syscall.UTF16ToString(path[:])
}
func (d *dockState) entries(include bool) []dockEntry {
	items := []dockEntry{}
	groups := map[string]int{}
	d.images = map[string]string{}
	add := func(key, path string, pin bool) int {
		name := strings.TrimSuffix(filepath.Base(path), filepath.Ext(path))
		i := len(items)
		items = append(items, dockEntry{key, name, pin, []appWindow{}})
		if path != "" {
			groups[strings.ToLower(path)] = i
			d.images[key] = path
		}
		return i
	}
	for _, p := range d.pins {
		add(p.ID, p.Path, true)
	}
	if !include && len(items) == 0 {
		return items
	}
	paths := map[uint32]string{}
	for _, w := range running() {
		var pid, cloaked uint32
		win("GetWindowThreadProcessId", w.ID, uintptr(unsafe.Pointer(&pid)))
		if pid == 0 || pid == uint32(os.Getpid()) {
			continue
		}
		dwmDock.NewProc("DwmGetWindowAttribute").Call(w.ID, 14, uintptr(unsafe.Pointer(&cloaked)), 4)
		if cloaked != 0 {
			continue
		}
		path, ok := paths[pid]
		if !ok {
			path = dockImagePath(pid)
			paths[pid] = path
		}
		i, found := groups[strings.ToLower(path)]
		if !found {
			if !include {
				continue
			}
			key := fmt.Sprintf("w-%x-%x", pid, w.ID)
			i = add(key, path, false)
			if path == "" {
				items[i].Name = w.Title
			}
		}
		items[i].Windows = append(items[i].Windows, w)
	}
	return items
}

// Render the icon on black and white. The difference recovers transparency
// for both masked legacy icons and premultiplied 32-bit icons.
func dockIcon(path string) string {
	if !validDockPath(path) {
		return ""
	}
	var icon uintptr
	count, _, _ := shellDock.NewProc("ExtractIconExW").Call(uintptr(unsafe.Pointer(wide(path))), 0, uintptr(unsafe.Pointer(&icon)), 0, 1)
	if count != 1 || icon == 0 {
		return ""
	}
	return renderNativeIcon(icon)
}
func renderNativeIcon(icon uintptr) string {
	defer win("DestroyIcon", icon)
	const size = 48
	dc, _, _ := gdi.NewProc("CreateCompatibleDC").Call(0)
	if dc == 0 {
		return ""
	}
	defer gdi.NewProc("DeleteDC").Call(dc)
	header := [11]uint32{40, size, ^uint32(size - 1), 32<<16 | 1}
	var pixels *[size * size * 4]byte
	bitmap, _, _ := gdi.NewProc("CreateDIBSection").Call(dc, uintptr(unsafe.Pointer(&header)), 0, uintptr(unsafe.Pointer(&pixels)), 0, 0)
	if bitmap == 0 || pixels == nil {
		return ""
	}
	defer gdi.NewProc("DeleteObject").Call(bitmap)
	old, _, _ := gdi.NewProc("SelectObject").Call(dc, bitmap)
	if old == 0 {
		return ""
	}
	defer gdi.NewProc("SelectObject").Call(dc, old)
	draw := func(bg byte) bool {
		for i := range pixels {
			pixels[i] = bg
		}
		ok := win("DrawIconEx", dc, 0, 0, icon, size, size, 0, 0, 3)
		gdi.NewProc("GdiFlush").Call()
		return ok != 0
	}
	if !draw(0) {
		return ""
	}
	dark := *pixels
	if !draw(255) {
		return ""
	}
	out := image.NewRGBA(image.Rect(0, 0, size, size))
	for i := 0; i < len(dark); i += 4 {
		a := byte(255 - min(255, max(0, int(pixels[i])-int(dark[i]))))
		out.Pix[i], out.Pix[i+1], out.Pix[i+2], out.Pix[i+3] = min(dark[i+2], a), min(dark[i+1], a), min(dark[i], a), a
	}
	var buf bytes.Buffer
	if png.Encode(&buf, out) != nil {
		return ""
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())
}

// DWM composites the preview directly. No screenshot data enters the renderer.
func (d *dockState) show(owner, source uintptr, area [4]int32) bool {
	if d.preview != 0 {
		dwmDock.NewProc("DwmUnregisterThumbnail").Call(d.preview)
		d.preview = 0
	}
	if source == 0 {
		return true
	}
	allowed := false
	for _, w := range running() {
		if w.ID == source {
			allowed = true
			break
		}
	}
	if !allowed || source == owner || area[0] < 0 || area[1] < 0 || area[2] < 1 || area[3] < 1 || area[2] > 2048 || area[3] > 2048 {
		return false
	}
	var handle uintptr
	hr, _, _ := dwmDock.NewProc("DwmRegisterThumbnail").Call(owner, source, uintptr(unsafe.Pointer(&handle)))
	if hr != 0 {
		return false
	}
	var size [2]int32
	hr, _, _ = dwmDock.NewProc("DwmQueryThumbnailSourceSize").Call(handle, uintptr(unsafe.Pointer(&size)))
	if hr != 0 || size[0] <= 0 || size[1] <= 0 {
		dwmDock.NewProc("DwmUnregisterThumbnail").Call(handle)
		return false
	}
	ratio := min(float64(area[2])/float64(size[0]), float64(area[3])/float64(size[1]))
	w, h := int32(float64(size[0])*ratio), int32(float64(size[1])*ratio)
	x, y := area[0]+(area[2]-w)/2, area[1]+(area[3]-h)/2
	props := struct {
		Flags               uint32
		Destination, Source rect
		Opacity             byte
		Visible, Client     int32
	}{Flags: 13, Destination: rect{x, y, x + w, y + h}, Opacity: 255, Visible: 1}
	hr, _, _ = dwmDock.NewProc("DwmUpdateThumbnailProperties").Call(handle, uintptr(unsafe.Pointer(&props)))
	if hr != 0 {
		dwmDock.NewProc("DwmUnregisterThumbnail").Call(handle)
		return false
	}
	d.preview = handle
	return true
}
func bindDock(bind func(string, any), hwnd uintptr, dir string) {
	d := &dockState{path: filepath.Join(dir, "dock-pins.json")}
	if b, e := readLimited(d.path, 2<<20); e == nil && len(b) <= 2<<20 {
		var saved []dockPin
		if json.Unmarshal(b, &saved) == nil {
			for _, p := range saved {
				if _, e := hex.DecodeString(p.ID); e == nil && len(p.ID) == 32 && validDockPath(p.Path) {
					d.pins = append(d.pins, p)
				}
				if len(d.pins) >= maxDockPins {
					break
				}
			}
		}
	}
	bind("workspaceList", func() [4]int64 {
		var times [4]int64
		for i := range times {
			if w, ok := readWorkspace(dir, i, validDockPath); ok {
				times[i] = w.Saved
			}
		}
		return times
	})
	bind("workspaceSave", func(slot int, raw string) bool {
		return slot > 0 && writeWorkspace(dir, slot, raw, d.pins, validDockPath)
	})
	bind("workspaceLoad", func(slot int, current string) bool {
		if d.picker != nil {
			return false
		}
		w, ok := readWorkspace(dir, slot, validDockPath)
		if !ok || !writeWorkspace(dir, 0, current, d.pins, validDockPath) {
			return false
		}
		old := d.pins
		if !d.persist(w.Pins) {
			return false
		}
		if save(filepath.Join(dir, "layout.json"), w.Layout) != nil {
			_ = d.persist(old)
			return false
		}
		stopChild("wallpaper")
		stopChild("island")
		return true
	})
	bind("dockSelect", func() bool {
		if d.picker != nil {
			return false
		}
		d.picker = make(chan string, 1)
		go pickDockPath(hwnd, d.picker)
		return true
	})
	bind("dockSelection", d.finishPick)
	bind("dockChange", d.change)
	bind("dockLaunch", d.launch)
	bind("engineControl", d.engine)
	bind("dockEntries", d.entries)
	bind("dockIcon", func(id string) string { return dockIcon(d.images[id]) })
	bind("dockPreview", func(source uintptr, area [4]int32) bool { return d.show(hwnd, source, area) })
}

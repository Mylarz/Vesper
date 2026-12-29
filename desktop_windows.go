package main

import (
	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"syscall"
	"unsafe"
)

var u = windows.NewLazySystemDLL("user32.dll")
var gdi = windows.NewLazySystemDLL("gdi32.dll")
var kernel = windows.NewLazySystemDLL("kernel32.dll")

func wide(s string) *uint16 { return syscall.StringToUTF16Ptr(s) }

//go:uintptrescapes
func win(name string, args ...uintptr) uintptr { v, _, _ := u.NewProc(name).Call(args...); return v }

type rect struct{ X, Y, R, B int32 }
type monitor struct {
	Size         uint32
	Bounds, Work rect
	Flags        uint32
}

func info(h uintptr) monitor {
	var m monitor
	m.Size = uint32(unsafe.Sizeof(m))
	win("GetMonitorInfoW", h, uintptr(unsafe.Pointer(&m)))
	return m
}

func (r rect) valid() bool { return r.R > r.X && r.B > r.Y }
func (r rect) covers(b rect) bool {
	return b.valid() && r.X <= b.X && r.Y <= b.Y && r.R >= b.R && r.B >= b.B
}

var enumMon = syscall.NewCallback(func(h, dc, r uintptr, p *[]monitor) uintptr {
	m := info(h)
	if m.Bounds.valid() && m.Work.valid() {
		*p = append(*p, m)
	}
	return 1
})

func screens() []monitor {
	var list []monitor
	win("EnumDisplayMonitors", 0, 0, enumMon, uintptr(unsafe.Pointer(&list)))
	return list
}

var enumDesktop = syscall.NewCallback(func(h uintptr, result *uintptr) uintptr {
	if win("FindWindowExW", h, 0, uintptr(unsafe.Pointer(wide("SHELLDLL_DefView"))), 0) != 0 {
		*result = win("FindWindowExW", 0, h, uintptr(unsafe.Pointer(wide("WorkerW"))), 0)
		if *result != 0 {
			return 0
		}
	}
	return 1
})

func attach(h uintptr, m monitor) bool {
	prog := win("FindWindowW", uintptr(unsafe.Pointer(wide("Progman"))), 0)
	if prog == 0 {
		return false
	}
	var response, parent uintptr
	win("SendMessageTimeoutW", prog, 0x052c, 0xd, 1, 2, 1000, uintptr(unsafe.Pointer(&response)))
	parent = win("FindWindowExW", prog, 0, uintptr(unsafe.Pointer(wide("WorkerW"))), 0)
	if parent == 0 {
		win("EnumWindows", enumDesktop, uintptr(unsafe.Pointer(&parent)))
	}
	if parent == 0 {
		return false
	}
	win("SetWindowLongPtrW", h, ^uintptr(15), 0x50000000)
	win("SetParent", h, parent)
	if win("GetParent", h) != parent {
		return false
	}
	b := m.Bounds
	win("MapWindowPoints", 0, parent, uintptr(unsafe.Pointer(&b)), 2)
	return win("SetWindowPos", h, 1, uintptr(b.X), uintptr(b.Y), uintptr(b.R-b.X), uintptr(b.B-b.Y), 0x70) != 0
}
func islandRect(b rect, dpi uintptr, open bool, zoom, x float64) rect {
	if dpi == 0 {
		dpi = 96
	}
	scale := float64(dpi) / 96 * max(.75, min(1.45, zoom))
	w, h := 186., 41.
	if open {
		w, h = 340, 162
	}
	width, height := min(b.R-b.X, int32(w*scale+.5)), min(b.B-b.Y, int32(h*scale+.5))
	left := b.X + int32(float64(b.R-b.X)*max(0., min(x, 1.))) - width/2
	left = max(b.X, min(b.R-width, left))
	return rect{left, b.Y, left + width, b.Y + height}
}
func islandSize(h uintptr, m monitor, open bool, zoom, x float64) {
	if !m.Work.valid() {
		return
	}
	for i := 0; i < 2; i++ {
		dpi := win("GetDpiForWindow", h)
		r := islandRect(m.Work, dpi, open, zoom, x)
		if win("SetWindowPos", h, ^uintptr(0), uintptr(r.X), uintptr(r.Y), uintptr(r.R-r.X), uintptr(r.B-r.Y), 0x70) == 0 {
			return
		}
		// The monitor transition can cause Windows to update the initial DPI.
		if i == 0 && win("GetDpiForWindow", h) != dpi {
			continue
		}
		radius := uintptr(r.B - r.Y)
		if open {
			radius = radius * 64 / 162
		}
		region, _, _ := gdi.NewProc("CreateRoundRectRgn").Call(0, 0, uintptr(r.R-r.X+1), uintptr(r.B-r.Y+1), radius, radius)
		if region != 0 && win("SetWindowRgn", h, region, 1) == 0 {
			gdi.NewProc("DeleteObject").Call(region)
		}
		return
	}
}
func fullScreen(own uintptr) bool {
	f := win("GetForegroundWindow")
	if f == 0 || f == own || f == win("GetShellWindow") {
		return false
	}
	var class [128]uint16
	win("GetClassNameW", f, uintptr(unsafe.Pointer(&class)), 128)
	switch syscall.UTF16ToString(class[:]) {
	case "WorkerW", "Progman", "Shell_TrayWnd", "Shell_SecondaryTrayWnd":
		return false
	}
	var r rect
	if win("IsIconic", f) != 0 || win("GetClientRect", f, uintptr(unsafe.Pointer(&r))) == 0 || !r.valid() {
		return false
	}
	win("MapWindowPoints", f, 0, uintptr(unsafe.Pointer(&r)), 2)
	b := info(win("MonitorFromWindow", f, 2)).Bounds
	return r.covers(b)
}

type appWindow struct {
	Minimized bool
	ID        uintptr
	Title     string
}

var enumApps = syscall.NewCallback(func(h uintptr, list *[]appWindow) uintptr {
	if win("IsWindowVisible", h) == 0 || win("GetWindow", h, 4) != 0 || win("GetWindowLongPtrW", h, ^uintptr(19))&128 != 0 {
		return 1
	}
	var text [256]uint16
	if win("GetWindowTextW", h, uintptr(unsafe.Pointer(&text)), 256) > 0 {
		title := syscall.UTF16ToString(text[:])
		if title != "Vesper" && title != "Program Manager" {
			*list = append(*list, appWindow{ID: h, Title: title, Minimized: win("IsIconic", h) != 0})
		}
	}
	return 1
})

func running() []appWindow {
	list := []appWindow{}
	win("EnumWindows", enumApps, uintptr(unsafe.Pointer(&list)))
	return list
}
func activate(id uintptr) bool {
	for _, item := range running() {
		if item.ID == id {
			if win("IsIconic", id) != 0 {
				win("ShowWindowAsync", id, 9)
			}
			return win("SetForegroundWindow", id) != 0
		}
	}
	return false
}

const autoKey = `Software\Microsoft\Windows\CurrentVersion\Run`

func startup(enable bool) bool {
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	k, _, err := registry.CreateKey(registry.CURRENT_USER, autoKey, registry.SET_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	if enable {
		return k.SetStringValue("Vesper", `"`+exe+`"`) == nil
	}
	err = k.DeleteValue("Vesper")
	return err == nil || err == registry.ErrNotExist
}
func autoEnabled() bool {
	k, err := registry.OpenKey(registry.CURRENT_USER, autoKey, registry.QUERY_VALUE)
	if err != nil {
		return false
	}
	defer k.Close()
	_, _, err = k.GetStringValue("Vesper")
	return err == nil
}

type systemInfo struct {
	IdleMS                  uint32
	Memory, Charge          uint32
	CPU                     int
	AC, Fullscreen, Overlay bool
	Monitors                int
	Startup                 bool
	Free, Total             uint64
}

var lastTotal, lastIdle uint64

func status(h uintptr) systemInfo {
	var mem struct {
		Size, Load uint32
		Data       [7]uint64
	}
	mem.Size = 64
	kernel.NewProc("GlobalMemoryStatusEx").Call(uintptr(unsafe.Pointer(&mem)))
	power := [12]byte{255, 0, 255}
	kernel.NewProc("GetSystemPowerStatus").Call(uintptr(unsafe.Pointer(&power)))
	s := systemInfo{Memory: mem.Load, Charge: uint32(power[2]), AC: power[0] != 0, Fullscreen: fullScreen(h), Monitors: len(screens()), Startup: autoEnabled(), Overlay: overlay}
	input := [2]uint32{8, 0}
	if win("GetLastInputInfo", uintptr(unsafe.Pointer(&input))) != 0 {
		now, _, _ := kernel.NewProc("GetTickCount").Call()
		s.IdleMS = uint32(now) - input[1]
	}
	root := wide(filepath.VolumeName(os.Getenv("SystemRoot")) + `\`)
	kernel.NewProc("GetDiskFreeSpaceExW").Call(uintptr(unsafe.Pointer(root)), uintptr(unsafe.Pointer(&s.Free)), uintptr(unsafe.Pointer(&s.Total)), 0)
	var idle, priv, user uint64
	kernel.NewProc("GetSystemTimes").Call(uintptr(unsafe.Pointer(&idle)), uintptr(unsafe.Pointer(&priv)), uintptr(unsafe.Pointer(&user)))
	total := priv + user
	if lastTotal > 0 && total > lastTotal {
		s.CPU = max(0, 100-int((idle-lastIdle)*100/(total-lastTotal)))
	}
	lastTotal, lastIdle = total, idle
	return s
}

type child struct {
	display monitor
	cmd     *exec.Cmd
	done    chan struct{}
}

var children = map[string]child{}

func stopChild(k string) {
	if c, ok := children[k]; ok {
		select {
		case <-c.done:
		default:
			c.cmd.Process.Kill()
		}
		delete(children, k)
	}
}
func layer(k string, index int, on bool) bool {
	if k != "island" && k != "wallpaper" {
		return false
	}
	if !on {
		stopChild(k)
		return true
	}
	ms := screens()
	if index < 0 || index >= len(ms) {
		return false
	}
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	stopChild(k)
	cmd := exec.Command(exe, "--"+k, strconv.Itoa(index), strconv.Itoa(os.Getpid()))
	if cmd.Start() != nil {
		return false
	}
	done := make(chan struct{})
	children[k] = child{cmd: cmd, done: done, display: ms[index]}
	go func() { cmd.Wait(); close(done) }()
	return true
}
func displayPresent(kind string, before monitor, now []monitor) bool {
	for _, m := range now {
		if before.Bounds == m.Bounds && (kind == "wallpaper" || before.Work == m.Work) {
			return true
		}
	}
	return false
}
func layers() map[string]bool {
	active := map[string]bool{}
	for k, c := range children {
		select {
		case <-c.done:
		default:
			active[k] = true
		}
	}
	return active
}
func childMode() (string, monitor) {
	if len(os.Args) == 4 && (os.Args[1] == "--island" || os.Args[1] == "--wallpaper") {
		n, err := strconv.Atoi(os.Args[2])
		p, e := strconv.Atoi(os.Args[3])
		ms := screens()
		if err != nil || e != nil || n < 0 || n >= len(ms) {
			os.Exit(1)
		}
		handle, e := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(p))
		if e != nil {
			os.Exit(1)
		}
		go func() { windows.WaitForSingleObject(handle, windows.INFINITE); windows.CloseHandle(handle); os.Exit(0) }()
		return os.Args[1][2:], ms[n]
	}
	return "editor", monitor{}
}

var overlay bool
var oldStyle, oldEx uintptr

func overlayMode(h uintptr, active bool, index int) bool {
	if active == overlay && !active {
		return true
	}
	if active {
		ms := screens()
		if index < 0 || index >= len(ms) {
			return false
		}
		b := ms[index].Work
		if !b.valid() {
			return false
		}
		// Never expose a full-screen input rectangle during an asynchronous layout.
		mask, _, _ := gdi.NewProc("CreateRectRgn").Call(0, 0, 1, 1)
		if mask == 0 {
			return false
		}
		if win("SetWindowRgn", h, mask, 0) == 0 {
			gdi.NewProc("DeleteObject").Call(mask)
			return false
		}
		if win("IsZoomed", h) != 0 || win("IsIconic", h) != 0 {
			win("ShowWindow", h, 9)
		}
		if !overlay {
			oldStyle = win("GetWindowLongPtrW", h, ^uintptr(15))
			oldEx = win("GetWindowLongPtrW", h, ^uintptr(19))
		}
		win("SetWindowLongPtrW", h, ^uintptr(15), 0x90000000)
		win("SetWindowLongPtrW", h, ^uintptr(19), 0x80)
		if win("SetWindowPos", h, 1, uintptr(b.X), uintptr(b.Y), uintptr(b.R-b.X), uintptr(b.B-b.Y), 0x70) == 0 {
			overlay = true
			overlayMode(h, false, 0)
			return false
		}
	} else {
		win("SetWindowRgn", h, 0, 1)
		win("SetWindowLongPtrW", h, ^uintptr(15), oldStyle)
		win("SetWindowLongPtrW", h, ^uintptr(19), oldEx)
		win("SetWindowPos", h, 0, 0, 0, 0, 0, 0x63)
		win("ShowWindow", h, 3)
	}
	overlay = active
	return true
}
func clipWidgets(h uintptr, boxes [][5]float64) bool {
	if !overlay || len(boxes) == 0 || len(boxes) > 1024 {
		return false
	}
	create := gdi.NewProc("CreateRoundRectRgn")
	combine := gdi.NewProc("CombineRgn")
	remove := gdi.NewProc("DeleteObject")
	region, _, _ := gdi.NewProc("CreateRectRgn").Call(0, 0, 0, 0)
	if region == 0 {
		return false
	}
	used := false
	for _, b := range boxes {
		if b[2] <= b[0] || b[3] <= b[1] {
			continue
		}
		part, _, _ := create.Call(uintptr(int(b[0])), uintptr(int(b[1])), uintptr(int(b[2])+1), uintptr(int(b[3])+1), uintptr(b[4]), uintptr(b[4]))
		if part != 0 {
			ok, _, _ := combine.Call(region, region, part, 2)
			remove.Call(part)
			if ok == 0 {
				remove.Call(region)
				return false
			}
			used = true
		} else {
			remove.Call(region)
			return false
		}
	}
	if !used || win("SetWindowRgn", h, region, 1) == 0 {
		remove.Call(region)
		return false
	}
	return true
}

type notify struct {
	Size               uint32
	Hwnd               uintptr
	ID, Flags, Message uint32
	Icon               uintptr
	Tip                [128]uint16
	State, Mask        uint32
	Info               [256]uint16
	Version            uint32
	Title              [64]uint16
	InfoFlags          uint32
	Guid               windows.GUID
	Balloon            uintptr
}

func shellPID() uint32 {
	var pid uint32
	if shell := win("GetShellWindow"); shell != 0 {
		win("GetWindowThreadProcessId", shell, uintptr(unsafe.Pointer(&pid)))
	}
	return pid
}
func tray(h uintptr, onRestore func()) func() {
	explorer := shellPID()
	var n notify
	n.Size = uint32(unsafe.Sizeof(n))
	n.Hwnd = h
	n.ID = 1
	n.Flags = 7
	n.Message = 0x8201
	n.Icon = win("GetClassLongPtrW", h, ^uintptr(13))
	if n.Icon == 0 {
		n.Icon = win("LoadIconW", 0, 32512)
	}
	copy(n.Tip[:], syscall.StringToUTF16("Vesper • click to restore"))
	call := windows.NewLazySystemDLL("shell32.dll").NewProc("Shell_NotifyIconW")
	var old uintptr
	taskbar := win("RegisterWindowMessageW", uintptr(unsafe.Pointer(wide("TaskbarCreated"))))
	restore := func() { overlayMode(h, false, 0); win("ShowWindow", h, 3); win("SetForegroundWindow", h); onRestore() }
	callback := syscall.NewCallback(func(hwnd, msg, a, b uintptr) uintptr {
		// Return the interactive widget surface to desktop level after a click.
		if overlay && msg == 6 && a&0xffff == 0 {
			win("PostMessageW", h, 0x8000+113, 0, 0)
		}
		if msg == 0x8000+113 {
			if overlay && win("GetForegroundWindow") != h {
				win("SetWindowPos", h, 1, 0, 0, 0, 0, 0x13)
			}
			return 0
		}
		// Exit clipped mode if Windows rearranges the work area or monitors.
		if msg == 0x7e || (msg == 0x1a && a == 0x2f) {
			win("PostMessageW", h, 0x8000+112, 0, 0)
		}
		if msg == 0x8000+112 {
			if overlay {
				if win("IsWindowVisible", h) == 0 || win("IsIconic", h) != 0 {
					overlayMode(h, false, 0)
					win("ShowWindow", h, 0)
				} else {
					restore()
				}
			}
			ms := screens()
			for name, c := range children {
				if !displayPresent(name, c.display, ms) {
					stopChild(name)
				}
			}
			return 0
		}
		if msg == taskbar && taskbar != 0 {
			current := shellPID()
			if explorer != 0 && current != explorer {
				stopChild("wallpaper")
			}
			explorer = current
			ok, _, _ := call.Call(0, uintptr(unsafe.Pointer(&n)))
			if ok == 0 && win("IsWindowVisible", h) == 0 {
				if modified, _, _ := call.Call(1, uintptr(unsafe.Pointer(&n))); modified == 0 {
					restore()
				}
			}
		}
		if msg == uintptr(n.Message) {
			if b == 0x202 {
				restore()
			}
			if b == 0x205 {
				menu := win("CreatePopupMenu")
				defer win("DestroyMenu", menu)
				for i, label := range []string{"Open Vesper", "Hide editor", "Stop wallpaper and island", "Exit Vesper"} {
					win("AppendMenuW", menu, 0, uintptr(i+1), uintptr(unsafe.Pointer(wide(label))))
				}
				var pt [2]int32
				win("GetCursorPos", uintptr(unsafe.Pointer(&pt)))
				win("SetForegroundWindow", h)
				switch win("TrackPopupMenu", menu, 0x102, uintptr(pt[0]), uintptr(pt[1]), 0, h, 0) {
				case 1:
					restore()
				case 2:
					win("ShowWindow", h, 0)
				case 3:
					stopChild("wallpaper")
					stopChild("island")
				case 4:
					win("PostMessageW", h, 16, 0, 0)
				}
			}
			return 0
		}
		return win("CallWindowProcW", old, hwnd, msg, a, b)
	})
	old = win("SetWindowLongPtrW", h, ^uintptr(3), callback)
	if old != 0 {
		call.Call(0, uintptr(unsafe.Pointer(&n)))
	}
	return func() {
		call.Call(2, uintptr(unsafe.Pointer(&n)))
		if old != 0 && win("IsWindow", h) != 0 {
			win("SetWindowLongPtrW", h, ^uintptr(3), old)
		}
	}
}

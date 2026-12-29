package main

import (
	"crypto/sha256"
	"fmt"
	"golang.org/x/sys/windows"
	"os"
	"path/filepath"
	"strings"
	"unsafe"
)

type deskEntry struct {
	Key, Name, Kind string
	path            string
}

func desktopFiles() []deskEntry {
	out := []deskEntry{}
	for _, id := range []*windows.KNOWNFOLDERID{windows.FOLDERID_Desktop, windows.FOLDERID_PublicDesktop} {
		root, err := windows.KnownFolderPath(id, 0)
		if err != nil || !filepath.IsAbs(root) || strings.HasPrefix(root, `\\`) {
			continue
		}
		files, _ := os.ReadDir(root)
		for _, f := range files {
			path := filepath.Join(root, f.Name())
			attrs, err := windows.GetFileAttributes(wide(path))
			if err != nil || attrs&(windows.FILE_ATTRIBUTE_HIDDEN|windows.FILE_ATTRIBUTE_SYSTEM) != 0 || f.Type()&os.ModeSymlink != 0 {
				continue
			}
			name, kind := f.Name(), "File"
			switch strings.ToLower(filepath.Ext(name)) {
			case ".lnk", ".url":
				kind = "Shortcut"
				name = strings.TrimSuffix(name, filepath.Ext(name))
			case ".exe":
				kind = "App"
			}
			if f.IsDir() {
				kind = "Folder"
				name = f.Name()
			}
			out = append(out, deskEntry{fmt.Sprintf("desk-%x", sha256.Sum256([]byte(path))), name, kind, path})
		}
	}
	return out
}
func engineRunning() bool {
	snapshot, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return false
	}
	defer windows.CloseHandle(snapshot)
	var proc windows.ProcessEntry32
	proc.Size = uint32(unsafe.Sizeof(proc))
	for e := windows.Process32First(snapshot, &proc); e == nil; e = windows.Process32Next(snapshot, &proc) {
		switch strings.ToLower(windows.UTF16ToString(proc.ExeFile[:])) {
		case "wallpaper32.exe", "wallpaper64.exe":
			return true
		}
	}
	return false
}
func bindSurface(bind func(string, any), hwnd uintptr) {
	entries := map[string]deskEntry{}
	bind("engineRunning", engineRunning)
	bind("desktopItems", func() []deskEntry {
		items := desktopFiles()
		entries = map[string]deskEntry{}
		for _, item := range items {
			entries[item.Key] = item
		}
		return items
	})
	bind("desktopOpen", func(key string) bool {
		entry, ok := entries[key]
		if !ok {
			return false
		}
		info, err := os.Lstat(entry.path)
		if err != nil || (!info.IsDir() && !info.Mode().IsRegular()) {
			return false
		}
		return windows.ShellExecute(windows.Handle(hwnd), wide("open"), wide(entry.path), nil, nil, 1) == nil
	})
	bind("desktopIcon", func(key string) string {
		entry, ok := entries[key]
		if !ok {
			return ""
		}
		var info struct {
			Icon       uintptr
			Index      int32
			Attributes uint32
			Name       [260]uint16
			Type       [80]uint16
		}
		result, _, _ := shellDock.NewProc("SHGetFileInfoW").Call(uintptr(unsafe.Pointer(wide(entry.path))), 0, uintptr(unsafe.Pointer(&info)), unsafe.Sizeof(info), 0x100)
		if result == 0 || info.Icon == 0 {
			return ""
		}
		return renderNativeIcon(info.Icon)
	})
}

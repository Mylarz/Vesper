package main

import (
	"golang.org/x/sys/windows"
	"os"
	"path/filepath"
	"strings"
)

// Keep paths native. The page only receives indexes into the current menu.
type shortcut struct {
	Name, Group string
	path        string
}

func shortcuts() []shortcut {
	items := []shortcut{}
	for _, folder := range []*windows.KNOWNFOLDERID{windows.FOLDERID_Desktop, windows.FOLDERID_PublicDesktop, windows.FOLDERID_Programs, windows.FOLDERID_CommonPrograms} {
		root, err := windows.KnownFolderPath(folder, 0)
		if err != nil || !filepath.IsAbs(root) || strings.HasPrefix(root, `\\`) {
			continue
		}
		desktop := folder == windows.FOLDERID_Desktop || folder == windows.FOLDERID_PublicDesktop
		filepath.WalkDir(root, func(path string, d os.DirEntry, e error) error {
			if e != nil || path == root {
				return nil
			}
			if len(items) >= 2500 {
				return filepath.SkipAll
			}
			if d.IsDir() {
				if desktop || d.Type()&os.ModeSymlink != 0 {
					return filepath.SkipDir
				}
				return nil
			}
			if !d.Type().IsRegular() || !strings.EqualFold(filepath.Ext(path), ".lnk") {
				return nil
			}
			group := "Start menu"
			if desktop {
				group = "Desktop"
			} else if filepath.Dir(path) != root {
				group = filepath.Base(filepath.Dir(path))
			}
			items = append(items, shortcut{strings.TrimSuffix(d.Name(), filepath.Ext(path)), group, path})
			return nil
		})
	}
	return items
}
func bindLauncher(bind func(string, any), hwnd uintptr) {
	var menu []shortcut
	bind("shortcutMenu", func() []shortcut { menu = shortcuts(); return menu })
	bind("openShortcut", func(i int) bool {
		if i < 0 || i >= len(menu) {
			return false
		}
		path := menu[i].path
		info, err := os.Lstat(path)
		if err != nil || !info.Mode().IsRegular() {
			return false
		}
		return windows.ShellExecute(windows.Handle(hwnd), wide("open"), wide(path), nil, nil, 1) == nil
	})
}

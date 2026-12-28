package main

import "strings"

// The UI supplies only a pin ID and one of three playlist actions.
func engineArgs(file, action string) []string {
	switch strings.ToLower(file) {
	case "wallpaper32.exe", "wallpaper64.exe":
	default:
		return nil
	}
	switch action {
	case "pause", "play", "nextWallpaper":
		return []string{"-control", action}
	}
	return nil
}

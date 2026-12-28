package main

import "testing"

func TestEngineCommands(t *testing.T) {
	for _, name := range []string{"wallpaper32.exe", "Wallpaper64.EXE"} {
		for _, cmd := range []string{"play", "pause", "nextWallpaper"} {
			args := engineArgs(name, cmd)
			if len(args) != 2 || args[0] != "-control" || args[1] != cmd {
				t.Fatal(name, cmd)
			}
		}
	}
	for _, args := range [][2]string{{"other.exe", "play"}, {"wallpaper32.exe", "openWallpaper"}, {"wallpaper64.exe", "play -monitor 1"}, {"wallpaper32.exe", ""}} {
		if engineArgs(args[0], args[1]) != nil {
			t.Fatal(args)
		}
	}
}

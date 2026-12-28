# Vesper
:3

Private Windows 11 desktop customization prototype. This build opens a maximized application window. Close with Alt+F4. It leaves Explorer, the taskbar and the system wallpaper in place.

## Run

Use the portable x64 executable with Microsoft Edge WebView2 Runtime installed. The app stores its layout and WebView2 profile under %LOCALAPPDATA%/Vesper.

- Select the top clock for media controls. Before opening local audio, the transport buttons send Windows media keys.
- Use the music note to choose one or more local tracks. Local playback drives the meter and aurora. Restart to return to system media control.
- Select the face to change expressions. Drag widgets by their backgrounds. Open Vesper in the upper left to hide widgets, switch colors, pause motion or reset positions.
- Native dock shortcuts launch Explorer, Notepad and Calculator.

## Build

Use Go 1.25.5 or newer on Windows x64, then run

```
go build -trimpath -ldflags="-H windowsgui -s -w" -o Vesper.exe .
```

The executable embeds the files in ui. For a browser-only preview run `python preview.py` and open Vesper.html. The browser has local playback and fullscreen in place of Windows controls.

## Scope

The three themes share one procedural landscape. System track metadata, desktop audio capture, weather, extra visualizers and Explorer wallpaper integration remain future work. No online account or remote media required.

## Profiles

Choose Aurora or Midnight in Customize. Each stores widget positions, visibility, color choice and island geometry separately. Midnight uses a deep blue light field with a Roman dial, expanded spectrum and monochrome dock. The waveform shows ambient motion until local audio plays. Shift-drag the island horizontally and Ctrl-scroll over it to resize. Use Reset layout to center it again.

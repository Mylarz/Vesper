# Vesper
:3

Private Windows 11 x64 desktop preview. Built with Go and WebView2. Requires the Microsoft Edge WebView2 Runtime. This is an unsigned development build.

## Start

Use the per-user installer or run Vesper.exe directly. Exit any existing instance first. F2 opens the control center. Use the Vesper menu at the top left or the dock sliders as alternatives.

1. In Workspace select Aurora or Midnight, then select your display.
2. Open Scenes and choose a live scene. Enable Windows output analysis to drive it with playback on the default audio device. This is optional and stores no audio. Use Resume wallpaper in Performance if motion is paused.
3. In Workspace start the wallpaper behind desktop icons. Start the floating island for a separate topmost media window. Both are experimental. A failed wallpaper attachment exits the helper without changing the saved Windows wallpaper.
4. F3 switches between the editor and a clipped desktop widget window. The gaps leave the desktop accessible. The widgets show Vesper's own background. Use the tray icon to restore the editor, hide it, stop helpers or quit. Closing the editor exits both helpers.
5. The music note opens local tracks. The system player option returns to Windows media controls. Windows app metadata, artwork and seeking depend on the active media session. The standalone island controls the Windows session.

## Controls

- Drag a widget to move it. Alt-scroll to resize. Right-click for opacity, layer order, stacking and hiding. Double-click a stack to cycle. Ctrl+Z and Ctrl+Y undo and redo layout changes.
- Shift-drag or Ctrl-scroll the editor island for position and scale. The floating island follows the saved settings.
- Drag dock shortcuts to reorder. The dock has optional running-window shortcuts. Auto-hide reveals the dock at the lower center edge.
- Weather uses Open-Meteo and its geocoding service. Searching sends your city to the service. When visible, the widget refreshes the selected coordinates every 30 minutes. Use Forget location to disconnect. Data sources are https://open-meteo.com/ and https://www.geonames.org/.
- Images, video and playlists loaded by file picker stay in the editor session. Generated scenes are shared with the wallpaper helper.

## Recovery

Exit Vesper, then launch Vesper.exe --safe for a separate layout. The app stores local settings, notes and reminders in %LOCALAPPDATA%/Vesper/layout.json. The previous saved state is layout.json.bak. The Performance panel restores the previous snapshot. Startup is opt-in. The uninstaller offers to remove settings and cache separately.

## Build and verification

Install Go 1.25.5 or newer, Python 3, Node with Playwright, Chromium and NSIS 3. Use a Windows x64 terminal. Run each step after the previous one succeeds.

```powershell
go test ./...
go vet ./...
python preview.py
node smoke.cjs
node bridge.cjs
go build -trimpath -ldflags="-H windowsgui -s -w" -o Vesper.exe .
makensis setup.nsi
```

Set CHROME to a Chromium executable path to override Playwright's browser. The HTML preview omits native controls. The bridge suite uses test data for the native methods and weather service. It does not exercise COM or Win32.

## Remaining work

- Windows hardware validation of installation, removal, DPI changes, Explorer restarts, tray recovery, startup, overlays, audio endpoint changes, media sessions and real fullscreen games. The wallpaper host relies on Explorer's undocumented WorkerW layout.
- Native memory, CPU, GPU and frame pacing benchmarks. Frame limits are settings, not measured performance. The renderer uses Canvas 2D and WebView2. No direct GPU renderer or memory budget guarantee.
- One active display per layer. Independent saved monitor layouts, concurrent per-monitor wallpapers and persistent imported videos remain open. System audio currently expects a float32 mix format.
- Full taskbar replacement, arbitrary pinned programs, grouped folders, window thumbnails, icon packs, notification badges and a widget duplication workflow remain open.
- GPU temperature and network telemetry, Bluetooth, brightness and microphone events, broader wallpaper and companion options, signed builds, automatic crash recovery and a verified local updater remain open. Updates currently use a replacement installer.

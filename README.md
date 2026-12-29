# Vesper
:3

Private Windows 11 x64 desktop beta. Built with Go and WebView2. Requires the Microsoft Edge WebView2 Runtime. This is an unsigned development build.

## First run

For a first test, extract the portable ZIP and run Vesper.exe as your normal user. Leave startup off. The portable and installed versions share local settings. The installer targets %LOCALAPPDATA%/Programs/Vesper and adds Start menu shortcuts. Vesper leaves Explorer, the taskbar and your saved wallpaper in place.

## Start

Use the per-user installer or run Vesper.exe directly. Exit any existing instance first. F2 opens the control center. Use the Vesper menu at the top left or the dock sliders as alternatives.

1. In Workspace select Aurora or Midnight, then select your display.
2. Open Scenes and choose a live scene. Enable Windows output analysis to drive it with playback on the default audio device. This is optional and stores no audio. Use Resume wallpaper in Performance if motion is paused.
3. In Workspace start the wallpaper behind desktop icons. Start the floating island for a separate topmost media window. Both are experimental. A failed wallpaper attachment exits the helper without changing the saved Windows wallpaper.
4. F3 switches between the editor and a clipped desktop widget window. The gaps leave the desktop accessible. The widgets show Vesper's own background. Use the tray icon to restore the editor, hide it, stop helpers or quit. Closing the editor exits both helpers.
5. The music note opens local tracks. The system player option returns to Windows media controls. Windows app metadata, artwork and seeking depend on the active media session. The standalone island controls the Windows session.

## Windows taskbar and Wallpaper Engine

The Windows taskbar and Start menu stay available. The grid icon in Vesper opens the Windows Applications folder. Use F2, Dock & island, Pin app for a local executable on a fixed drive. A pin opens its app or focuses its matching window. Multiple matching windows open a list. Matching uses the executable path, so launchers that start another process sometimes reopen. For Store apps without a selectable EXE, use Start or All Windows apps.

For a personal Windows wallpaper or Wallpaper Engine, choose the wallpaper in its own app first. In Vesper, open F2, Workspace, Use Windows or Wallpaper Engine. This stops Vesper's wallpaper helper for the session, pauses the editor background and clips the editor to the widgets and dock. The desktop shows through the gaps. Widget interiors use a dark backing. The control center temporarily covers the work area when open. Return with F3 while Vesper has focus or click its tray icon. Choose this mode again after restarting.

Optional playlist controls require pinning the genuine wallpaper32.exe or wallpaper64.exe from your Wallpaper Engine installation. Run Wallpaper Engine, select a playlist, then open Workspace, Wallpaper Engine controls. Pause, Resume and Next wallpaper send commands for all displays. The status reports dispatch only. Use Wallpaper Engine itself to browse or select a specific wallpaper. Vesper does not edit Wallpaper Engine settings. See https://help.wallpaperengine.io/en/functionality/cli.html for command details.

## Library

The Windows catalog includes 51 widget types. The browser preview includes 47. Right-click a supported widget to duplicate it. Thirty types support duplication with eight extra instances across the layout. Alarms are visual and require Vesper to stay open. The scene picker includes 36 generated scenes. Windows output analysis expects a float32 mix format.

Use Pin app to choose up to 24 local EXE files. Right-click a dock icon for grouped windows. Enable Window previews to use DWM thumbnails. Save and load widget layouts by display in Workspace. Each desktop layer uses one display at a time.

## Motion and shortcuts

Press Ctrl+K in the editor or use Search in the control center. Type part of a name, use the arrow keys to select a result and press Enter. Search covers settings, workspaces, scenes, widgets and visible dock apps. Try “show clock”, “Prism scene” or “Performance”. Escape dismisses the search panel.

Press F6 for a desk clock over the current wallpaper. F6 or Escape returns to the editor. Choose 12-hour time in Workspace. The clock uses the Vesper window and stays out of the clipped desktop overlay.

Performance offers Quick, Balanced and Relaxed transition speeds. Fade between scenes briefly retains a copy of the previous generated frame. Reduce transitions disables the dock lens, card lift, scene fade and other interface motion. Pause wallpaper separately to stop background motion. The island bars indicate playback, not measured audio levels.

## Atmosphere and frame export

In Scenes, choose Snow, Rain or Fireflies. Adjust density and wind. These effects apply to generated scenes and default to Off. Reduced motion keeps the particles still. Battery saving reduces particle count when eco mode is active.

Press F4 or double-click the wallpaper in the editor for a clean view. Escape returns to the editor. Clean view resets on restart. The dock finish selector offers Color or Frost.

Save frame exports the rendered wallpaper without widgets, at the current rendering resolution. The browser downloads a PNG. Windows saves it under %LOCALAPPDATA%/Vesper/Frames. Exports remain after uninstall. Local images and videos are excluded.

## Controls

- Drag a widget to move it. Alt-scroll to resize. Right-click for opacity, layer order, stacking and hiding. Double-click a stack to cycle. Ctrl+Z and Ctrl+Y undo and redo layout changes.
- Shift-drag or Ctrl-scroll the editor island for position and scale. The floating island follows the saved settings.
- Drag dock shortcuts to reorder. The dock has optional running-window shortcuts. Auto-hide reveals the dock at the lower center edge.
- Weather uses Open-Meteo and its geocoding service. Searching sends your city to the service. When visible, the widget refreshes the selected coordinates every 30 minutes. Use Forget location to disconnect. Data sources are https://open-meteo.com/ and https://www.geonames.org/.
- Images, video and playlists loaded by file picker stay in the editor session. Generated scenes are shared with the wallpaper helper.

## Recovery

Use the tray to return to the editor or quit. Check Performance for emergency shortcut availability. Ctrl+Alt+Shift+F10 requests exit and forces Vesper to close after 2.5 seconds if still running. If registration fails and the tray stops responding, end Vesper in Task Manager.

Start Vesper Safe Mode or run Vesper.exe --safe after quitting. Recovery starts with a clean layout, separate browser data and desktop layers disabled. Two consecutive unclean exits with no more than 180 seconds between launch attempts trigger recovery on the third start. Quit cleanly and restart to retry normal mode.

Layouts, notes and reminders live in %LOCALAPPDATA%/Vesper/layout.json. Performance offers the previous save (.bak), the start of the session (.session) and the layout before the last reset (.before-reset). Restoring or resetting reloads the editor and drops session-only imports. A reset from recovery also resets the normal layout. Dock pins live separately. Diagnostics writes a local text report.

After updating, Vesper Previous starts the retained executable with --safe. Back up your settings before testing older builds. Uninstall through Windows Settings. Removing settings and cache is optional.

## Build and verification

Use Go 1.25.5 or newer, Python 3, Node with Playwright, Chromium and NSIS 3 on Windows x64. Include Go's binary directory on PATH. Set CHROME to override Playwright's browser.

```powershell
go install github.com/akavel/rsrc@v0.10.2
go run ./tools/icon
rsrc -arch amd64 -ico Vesper.ico -o icon_windows_amd64.syso
go test ./...
go vet ./...
python preview.py
foreach ($suite in 'smoke','bridge','widgets','dock','visuals','safety','atmosphere','motion') {
    node "$suite.cjs"
    if ($LASTEXITCODE) { throw "$suite failed" }
}
go build -trimpath -ldflags="-H windowsgui -s -w" -o Vesper.exe .
makensis setup.nsi
```

## Windows acceptance checklist

Browser tests simulate Windows calls and weather. Native Windows tests and benchmarks remain outstanding.

1. Launch the portable build, check the shortcut status, save a note and duplicate a text widget. Restart and check both copies.
2. Test the tray, emergency exit, safe mode, reset and snapshot restore with disposable data.
3. Test wallpaper attachment, Explorer restart, DPI changes, display removal, overlay input and fullscreen games. The wallpaper helper depends on Explorer's undocumented WorkerW layout.
4. Switch audio devices, test media sessions, pin and unpin an app, inspect thumbnails and measure idle CPU, memory, GPU usage and frame pacing.
5. Test installation, startup opt-in and removal, upgrade, previous version and uninstall in a disposable Windows account.

## Open work

Concurrent per-display wallpapers, persistent media imports, taskbar hiding, dock folders, custom icon packs, notification badges, Bluetooth, brightness, microphone events and advanced GPU and network telemetry remain open. The renderer uses Canvas 2D and WebView2. Frame limits are targets. Builds are unsigned. Updates use a replacement NSIS installer. A custom wizard and online updates remain open.

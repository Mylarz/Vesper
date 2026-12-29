# Vesper

Private Windows 11 x64 desktop beta. Built with Go and WebView2. Requires the Microsoft Edge WebView2 Runtime. This is an unsigned development build.

## First run

For a first test, extract the portable ZIP and run Vesper.exe as your normal user. Leave startup off. The portable and installed versions share local settings. The installer targets %LOCALAPPDATA%/Programs/Vesper and adds Start menu shortcuts. Vesper leaves Explorer, the taskbar and your saved wallpaper in place.

## Private validation build

The portable ZIP includes Windows-Check.ps1. Close Vesper first, extract the archive to a local folder and open a regular Windows PowerShell terminal there. Run .\Windows-Check.ps1 if your script policy permits. It starts the adjacent executable with --safe and a temporary local profile. It checks startup, WebView2, the renderer, duplicate-instance protection, the taskbar window, the startup registry value and shutdown. It keeps logs after a failure. The check does not exercise overlays, installation or updates.

Use F2 and Widgets to preview a card by hovering or focusing its name. Choose S, M or L and apply. Direct clicks on names toggle visibility. Ctrl+Z reverses sizing and placement changes.

In Dock & island, give multiple pins the same folder name. Press Enter to save. Clear the field to remove a pin from the folder. The running indicator becomes a dash when all matching windows are minimized. Volume and power alerts have a switch.

Workspace offers automatic Midnight from 20:00 until 07:00 local time. Under Performance, choose a pause after 1, 5 or 15 minutes without input. Both features default to off. Windows supplies elapsed idle time. Vesper does not record keys. Local media playback or an active Windows session in the editor keeps motion running.

## Start

Exit your previous copy through its tray icon. Extract this ZIP into a new folder. Run Vesper.exe as your normal user. Your existing layout is shared. Leave launch at sign-in off for this test.

1. The Vesper dock starts with your own pins. Click + to choose a local EXE. Right-click a pin to unpin or edit. Drag individual pins to reorder. Press F2 and choose Dock & island to manage groups, built-in buttons, glass finish and tint.
2. With the Vesper background, drag icons to arrange them. Double-click to open. Drop an icon on the dock or right-click it and choose Pin to dock. F5 refreshes local Desktop and Public Desktop items. Workspace controls size, color, glass and arrangement. Positions are saved in Vesper only. Windows files and icon positions stay in place.
3. For live wallpapers, run Wallpaper Engine and select your wallpaper there. Vesper checks for wallpaper32.exe and wallpaper64.exe until you choose a background explicitly. To switch manually, press F2 and choose Scenes, then Show Wallpaper Engine. This exposes the Windows wallpaper and standard desktop icons. In Workspace, enable Styled icons over Windows wallpaper for Vesper icons. If both sets appear, right-click your Windows desktop and toggle View, Show desktop icons. Restore the same option to get Windows icons back.
4. To return to a generated scene, use Workspace, Use Vesper desktop or choose a scene under Scenes. Local images and video stay in this session. The top pill expands to show art, track information, seek position when available and controls.
5. Press F2 while Vesper has focus for settings. F3 switches between the editor and desktop. Left-click the tray icon for the editor. Right-click to exit.

## Shell hosting

Normal launch leaves Explorer running. Vesper does not edit Winlogon, terminate Explorer or replace the sign-in shell. The experimental --shell argument is for a separate, already configured custom shell test account. It forces the Vesper background, running apps and launcher on startup. Launching it manually does not stop Explorer. Test this only in a disposable Windows environment before considering shell deployment. Windows apps folder and File Explorer actions explicitly launch Explorer. There is no built-in notification area replacement. Memory savings versus Explorer are unmeasured.

## Windows taskbar and Wallpaper Engine

The Windows taskbar and Start menu stay available. The optional grid opens Vesper's app launcher. Use F2, Dock & island, Pin app for a local executable on a fixed drive. A pin opens its app or focuses its matching window. Multiple matching windows open a list. Matching uses the executable path, so launchers that start another process sometimes reopen. For Store apps without a selectable EXE, use Start or All Windows apps.

Choose Use Windows or Wallpaper Engine under Workspace to switch to clipped widgets and leave the background visible.

Optional playlist controls require pinning the genuine wallpaper32.exe or wallpaper64.exe from your Wallpaper Engine installation. Run Wallpaper Engine, select a playlist, then open Workspace, Wallpaper Engine controls. Pause, Resume and Next wallpaper send commands for all displays. The status reports dispatch only. Use Wallpaper Engine itself to browse or select a specific wallpaper. Vesper does not edit Wallpaper Engine settings. See https://help.wallpaperengine.io/en/functionality/cli.html for command details.

## Library

The Windows catalog includes 51 widget types. The browser preview includes 47. Right-click a supported widget to duplicate it. Thirty types support duplication with eight extra instances across the layout. Alarms are visual and require Vesper to stay open. The scene picker includes 36 generated scenes. Windows output analysis supports float32 and PCM16 mix formats. The audio helper retries after device changes.

Use Pin app to choose up to 24 local EXE files. Right-click a dock icon for grouped windows. Enable Window previews to use DWM thumbnails. Save and load widget layouts by display in Workspace. Each desktop layer uses one display at a time.

## Motion and shortcuts

Press Ctrl+K in the editor or use Search in the control center. Type part of a name, use the arrow keys to select a result and press Enter. Search covers settings, workspaces, scenes, widgets and visible dock apps. Try “show clock”, “Prism scene” or “Performance”. Escape dismisses the search panel.

Press F6 for a desk clock over the current wallpaper. F6 or Escape returns to the editor. Choose 12-hour time in Workspace. The clock uses the Vesper window and stays out of the clipped desktop overlay.

Performance offers Quick, Balanced and Relaxed transition speeds. Fade between scenes briefly retains a copy of the previous generated frame. Reduce transitions disables the dock lens, card lift, scene fade and other interface motion. Pause wallpaper separately to stop background motion. The island bars indicate playback, not measured audio levels.

## Atmosphere and frame export

In Scenes, choose Snow, Rain or Fireflies. Adjust density and wind. These effects apply to generated scenes and default to Off. Reduced motion keeps the particles still. Battery saving reduces particle count when eco mode is active.

Press F4 or double-click the wallpaper in the editor for a clean view. Escape returns to the editor. Clean view resets on restart. The dock finish selector offers Glass, Color or Frost.

Save frame exports the rendered wallpaper without widgets, at the current rendering resolution. The browser downloads a PNG. Windows saves it under %LOCALAPPDATA%/Vesper/Frames. Exports remain after uninstall. Local images and videos are excluded.

## Controls

- Drag a widget to move it. Alt-scroll to resize. Right-click for opacity, layer order, stacking and hiding. Double-click a stack to cycle. Ctrl+Z and Ctrl+Y undo and redo layout changes.
- Shift-drag or Ctrl-scroll the editor island for position and scale. The floating island follows the saved settings.
- Drag dock shortcuts to reorder. The dock has optional running-window shortcuts. Auto-hide reveals the dock at the lower center edge.
- Weather uses Open-Meteo and its geocoding service. Searching sends your city to the service. When visible, the widget refreshes the selected coordinates every 30 minutes. Use Forget location to disconnect. Data sources are https://open-meteo.com/ and https://www.geonames.org/.
- Images, video and playlists loaded by file picker stay in the current session.

## Recovery

Under Performance, Workspace backups offers three local slots. A restore saves the prior configuration under Before restore. Backups include notes, selected weather location, settings, widgets and local app paths in plain JSON inside %LOCALAPPDATA%/Vesper. Keep them private. Startup, exported PNGs and session media are excluded. A restore stops the island and wallpaper helpers. If a pinned drive is missing, reconnect it before restoring. These local copies share the same disk as the app data.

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
$env:VESPER_TEST_HTML = New-Item -ItemType Directory -Force (Join-Path $env:TEMP 'VesperTests') | Select-Object -ExpandProperty FullName
go test -count=1 ./...
go vet ./...
python preview.py
foreach ($suite in 'smoke','bridge','widgets','dock','visuals','safety','atmosphere','motion','gallery','desktop','surface','release') {
    node "$suite.cjs"
    if ($LASTEXITCODE) { throw "$suite failed" }
}
go build -trimpath -ldflags="-H windowsgui -s -w" -o Vesper.exe .
makensis -WX setup.nsi
```

## Windows acceptance checklist

Browser tests simulate Windows calls and weather. Native Windows tests and benchmarks remain outstanding.

1. Launch the portable build, check the shortcut status, save a note and duplicate a text widget. Restart and check both copies.
2. Test the tray, emergency exit, safe mode, reset and snapshot restore with disposable data.
3. Test wallpaper attachment, Explorer restart, DPI changes, display removal, overlay input and fullscreen games. Check the full desktop and clipped modes separately.
4. Switch audio devices, test media sessions, pin and unpin an app, inspect thumbnails and measure idle CPU, memory, GPU usage and frame pacing.
5. Test installation, startup opt-in and removal, upgrade, previous version and uninstall in a disposable Windows account.

## Open work

Concurrent per-display wallpapers, persistent media imports, taskbar hiding, custom icon packs, notification badges, Bluetooth, brightness, microphone events and advanced GPU and network telemetry remain open. The renderer uses Canvas 2D and WebView2. Frame limits are targets. Builds are unsigned. Updates use a replacement NSIS installer. A custom wizard and online updates remain open.

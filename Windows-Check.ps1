#requires -Version 5.1
<#
.SYNOPSIS
Test the Vesper Windows application in a temporary safe-mode profile.
.DESCRIPTION
Quit Vesper first. Run this script as a standard user from the extracted portable
directory. Keep all test windows open until the script closes them. The check
does not install Vesper, start desktop layers or modify startup settings.
A failed check retains its isolated data and local logs for diagnosis.
#>
[CmdletBinding()]
param([ValidateRange(10,180)][int]$StartupTimeout = 45)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT -or
    -not [Environment]::Is64BitOperatingSystem -or -not [Environment]::UserInteractive) {
    throw 'This check requires an interactive Windows x64 desktop.'
}
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
if ([Security.Principal.WindowsPrincipal]::new($identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Run this check as a standard user in a non-elevated terminal.'
}
$exe = Join-Path $PSScriptRoot 'Vesper.exe'
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) {
    $exe = Join-Path $env:LOCALAPPDATA 'Programs\Vesper\Vesper.exe'
}
if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'Vesper.exe was not found.' }
$mutex = $null
if ([Threading.Mutex]::TryOpenExisting('Local\VesperPrivateEditor', [ref]$mutex)) {
    $mutex.Dispose()
    throw 'Quit Vesper and close setup before running this check.'
}
if (-not ('VesperCheck.Shell' -as [type])) {
    Add-Type -Namespace VesperCheck -Name Shell -MemberDefinition @'
[System.Runtime.InteropServices.DllImport("user32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode)]
public static extern System.IntPtr FindWindow(string className, string title);
'@
}
function Get-VesperTaskbar {
    return [VesperCheck.Shell]::FindWindow('Shell_TrayWnd', $null)
}
function Get-VesperStartup {
    return [Microsoft.Win32.Registry]::GetValue('HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Run','Vesper',$null)
}
$taskbar = Get-VesperTaskbar
if ($taskbar -eq [IntPtr]::Zero) { throw 'Windows taskbar unavailable.' }
$before = Get-VesperStartup
$folder = Join-Path ([IO.Path]::GetTempPath()) ('VesperCheck-' + [Guid]::NewGuid().ToString('N'))
$profileDir = Join-Path $folder 'Vesper'
$log = Join-Path $profileDir 'editor.log'
$marker = Join-Path $profileDir 'launch.json'
$null = New-Item -Path $folder -ItemType Directory
$start = [Diagnostics.ProcessStartInfo]::new($exe,'--safe')
$start.UseShellExecute = $false
$start.WorkingDirectory = [IO.Path]::GetDirectoryName($exe)
$start.EnvironmentVariables['LOCALAPPDATA'] = $folder
$proc = $null
$second = $null
$complete = $false
try {
    $proc = [Diagnostics.Process]::Start($start)
    $clock = [Diagnostics.Stopwatch]::StartNew()
    do {
        Start-Sleep -Milliseconds 250
        $proc.Refresh()
        if ($proc.HasExited) { throw "Vesper exited early with code $($proc.ExitCode)." }
        $ready = (Test-Path -LiteralPath $log) -and (Select-String -LiteralPath $log -Pattern 'Renderer ready' -SimpleMatch -Quiet)
        if ($ready -and $proc.MainWindowHandle -ne [IntPtr]::Zero -and $proc.Responding) { break }
    } while ($clock.Elapsed.TotalSeconds -lt $StartupTimeout)
    if (-not $ready -or $proc.MainWindowHandle -eq [IntPtr]::Zero -or -not $proc.Responding) {
        throw 'Vesper did not reach a responsive safe-mode window.'
    }
    Write-Output "PASS  Responsive renderer in $([Math]::Round($clock.Elapsed.TotalSeconds,2)) seconds."
    $children = @(Get-CimInstance Win32_Process -Filter "ParentProcessId = $($proc.Id)")
    if (-not $children.Count -or -not ($children.Name -contains 'msedgewebview2.exe')) { throw 'WebView2 child process was not detected.' }
    if ($children.Name -contains 'Vesper.exe') { throw 'Unexpected desktop helper in safe mode.' }
    if (-not (Test-Path -LiteralPath $marker)) { throw 'The startup guard is missing.' }
    $second = [Diagnostics.Process]::Start($start)
    if (-not $second.WaitForExit(6000) -or $second.ExitCode -ne 0 -or $proc.HasExited) {
        throw 'Duplicate-instance protection failed.'
    }
    Write-Output 'PASS  WebView2, startup guard and single-instance protection.'
    if ((Get-VesperTaskbar) -ne $taskbar) { throw 'The taskbar changed during the check.' }
    if (-not $proc.CloseMainWindow() -or -not $proc.WaitForExit(12000) -or $proc.ExitCode -ne 0) {
        throw 'Vesper did not exit cleanly. Close its test window manually if needed.'
    }
    if (Select-String -LiteralPath $log -SimpleMatch -Pattern 'Renderer error' -Quiet) {
        throw 'Vesper reported a renderer error during the test.'
    }
    foreach ($name in 'launch.json','layout.json','dock-pins.json','Edge') {
        if (Test-Path -LiteralPath (Join-Path $profileDir $name)) { throw "Unexpected safe-mode artifact after exit. Found $name." }
    }
    if ((Get-VesperStartup) -ne $before -or (Get-VesperTaskbar) -ne $taskbar) {
        throw 'The startup entry or shell taskbar changed during the check.'
    }
    Write-Output 'PASS  Clean exit, startup entry and taskbar identity.'
    Write-Output 'Manual checks remain for live overlays, media, Wallpaper Engine, gaming, installer and updates.'
    $complete = $true
}
finally {
    foreach ($item in $proc,$second) {
        if ($null -ne $item) {
            if (-not $item.HasExited) { $null = $item.CloseMainWindow() }
            $item.Dispose()
        }
    }
    if ($complete) {
        for ($i=0; $i -lt 12 -and (Test-Path -LiteralPath $folder); $i++) {
            Start-Sleep -Milliseconds 350
            try { Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction Stop } catch { }
        }
    }
    if (Test-Path -LiteralPath $folder) { Write-Warning "Retained isolated test data in $folder" }
}

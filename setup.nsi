Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Vesper Private Beta"
BrandingText "Vesper  /  Private beta"
!define MUI_ICON "Vesper.ico"
!define MUI_UNICON "Vesper.ico"
OutFile "Vesper-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Vesper"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Vesper for Windows 11"
!define MUI_WELCOMEPAGE_TEXT "Install or repair Vesper for your Windows account. Close Vesper before updating. The previous executable is kept for rollback. Vesper checks for Microsoft Edge WebView2 when it opens."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Vesper.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\VesperPrivate"
Var EditorLock
!macro LockEditor
 ; Reserve the editor mutex throughout the file changes.
 System::Call 'kernel32::CreateMutexW(p 0, i 0, w "Local\VesperPrivateEditor") p.r0 ?e'
 Pop $1
 StrCmp $0 0 busy
 StrCmp $1 183 busy
 StrCpy $EditorLock $0
 Goto locked
 busy:
 MessageBox MB_OK|MB_ICONEXCLAMATION "Quit Vesper from the system tray and close any other setup window before trying again." /SD IDOK
 SetErrorLevel 1
 Abort
 locked:
!macroend
!macro UnlockEditor
 System::Call 'kernel32::CloseHandle(p $EditorLock)'
!macroend
!macro Publish SOURCE TARGET
 ; Stage on the destination volume. Replace each named file in one operation.
 System::Call 'kernel32::MoveFileExW(w "$INSTDIR\${SOURCE}", w "$INSTDIR\${TARGET}", i 9) i.r0'
 StrCmp $0 0 failed
!macroend
Function un.onInit
 StrCmp "$INSTDIR" "$LOCALAPPDATA\Programs\Vesper" rightFolder
 MessageBox MB_OK|MB_ICONSTOP "Run the installed Vesper uninstaller from Windows Settings." /SD IDOK
 Abort
 rightFolder:
FunctionEnd
Function .onInit
 ${IfNot} ${RunningX64}
 MessageBox MB_OK "Vesper requires a 64-bit system." /SD IDOK
 Abort
 ${EndIf}
FunctionEnd
Section
 !insertmacro LockEditor
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Vesper"
 ClearErrors
 SetOutPath "$INSTDIR"
 IfErrors failed
 SetOverwrite on
 File "/oname=Vesper.next.exe" "Vesper.exe"
 File "/oname=Notices.next.txt" "Notices.txt"
 WriteUninstaller "$INSTDIR\Uninstall.next.exe"
 IfErrors failed
 ; A failed update must leave the previous version at its original path.
 IfFileExists "$INSTDIR\Vesper.exe" 0 install
 System::Call 'kernel32::CopyFileW(w "$INSTDIR\Vesper.exe", w "$INSTDIR\Rollback.next.exe", i 0) i.r0'
 StrCmp $0 0 failed
 !insertmacro Publish "Rollback.next.exe" "Vesper.previous.exe"
 install:
 !insertmacro Publish "Notices.next.txt" "Notices.txt"
 !insertmacro Publish "Uninstall.next.exe" "Uninstall.exe"
 !insertmacro Publish "Vesper.next.exe" "Vesper.exe"
 ClearErrors
 CreateShortcut "$SMPROGRAMS\Vesper.lnk" "$INSTDIR\Vesper.exe"
 CreateShortcut "$SMPROGRAMS\Vesper Safe Mode.lnk" "$INSTDIR\Vesper.exe" "--safe"
 IfFileExists "$INSTDIR\Vesper.previous.exe" 0 +2
 CreateShortcut "$SMPROGRAMS\Vesper Previous.lnk" "$INSTDIR\Vesper.previous.exe" "--safe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Vesper Private Beta"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Vesper.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
 !insertmacro UnlockEditor
 IfErrors 0 finished
 MessageBox MB_OK|MB_ICONEXCLAMATION "Vesper was installed, but some shortcuts or registration details failed. Run Setup again to repair them." /SD IDOK
 SetErrorLevel 1
 Goto finished
 failed:
 Delete "$INSTDIR\Vesper.next.exe"
 Delete "$INSTDIR\Notices.next.txt"
 Delete "$INSTDIR\Rollback.next.exe"
 Delete "$INSTDIR\Uninstall.next.exe"
 !insertmacro UnlockEditor
 MessageBox MB_OK|MB_ICONSTOP "Setup could not complete. Check disk space and close Vesper before retrying." /SD IDOK
 SetErrorLevel 1
 Abort
 finished:
SectionEnd
Section "Uninstall"
 !insertmacro LockEditor
 SetOutPath "$TEMP"
 ClearErrors
 Delete "$INSTDIR\Vesper.exe"
 IfErrors 0 remove
 !insertmacro UnlockEditor
 MessageBox MB_OK|MB_ICONSTOP "Exit Vesper before uninstalling." /SD IDOK
 SetErrorLevel 1
 Abort
 remove:
 Delete "$SMPROGRAMS\Vesper.lnk"
 Delete "$SMPROGRAMS\Vesper Safe Mode.lnk"
 Delete "$SMPROGRAMS\Vesper Previous.lnk"
 Delete "$INSTDIR\Vesper.previous.exe"
 Delete "$INSTDIR\Vesper.next.exe"
 Delete "$INSTDIR\Notices.next.txt"
 Delete "$INSTDIR\Rollback.next.exe"
 Delete "$INSTDIR\Uninstall.next.exe"
 DeleteRegKey HKCU "${KEY}"
 ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Vesper"
 StrCmp $0 '"$INSTDIR\Vesper.exe"' 0 +2
 DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Vesper"
 Delete "$INSTDIR\Notices.txt"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 MessageBox MB_YESNO|MB_DEFBUTTON2 "Remove Vesper settings, notes, dock pins, local backups and browser data? Exported frames stay on disk." /SD IDNO IDNO done
 Delete "$LOCALAPPDATA\Vesper\layout.json"
 Delete "$LOCALAPPDATA\Vesper\layout.json.bak"
 Delete "$LOCALAPPDATA\Vesper\safe.json"
 Delete "$LOCALAPPDATA\Vesper\safe.json.bak"
 Delete "$LOCALAPPDATA\Vesper\editor.log"
 Delete "$LOCALAPPDATA\Vesper\wallpaper.log"
 Delete "$LOCALAPPDATA\Vesper\island.log"
 Delete "$LOCALAPPDATA\Vesper\dock-pins.json"
 Delete "$LOCALAPPDATA\Vesper\launch.json"
 Delete "$LOCALAPPDATA\Vesper\Diagnostics.txt"
 Delete "$LOCALAPPDATA\Vesper\layout.json.session"
 Delete "$LOCALAPPDATA\Vesper\layout.json.before-reset"
 Delete "$LOCALAPPDATA\Vesper\workspace.1.json"
 Delete "$LOCALAPPDATA\Vesper\workspace.2.json"
 Delete "$LOCALAPPDATA\Vesper\workspace.3.json"
 Delete "$LOCALAPPDATA\Vesper\workspace.restore.json"
 Delete "$LOCALAPPDATA\Vesper\editor.log.old"
 Delete "$LOCALAPPDATA\Vesper\wallpaper.log.old"
 Delete "$LOCALAPPDATA\Vesper\island.log.old"
 RMDir /r "$LOCALAPPDATA\Vesper\RecoveryEdge"
 RMDir /r "$LOCALAPPDATA\Vesper\Edge"
 RMDir "$LOCALAPPDATA\Vesper"
 done:
 !insertmacro UnlockEditor
SectionEnd

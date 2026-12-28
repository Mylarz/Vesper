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
!macro CheckRunning
 System::Call 'kernel32::OpenMutexW(i 0x100000, i 0, w "Local\VesperPrivateEditor") p.r0'
 StrCmp $0 0 clearToRun
 System::Call 'kernel32::CloseHandle(p r0)'
 MessageBox MB_OK "Quit Vesper from the system tray first."
 Abort
 clearToRun:
!macroend
Function un.onInit
 !insertmacro CheckRunning
FunctionEnd
Function .onInit
 !insertmacro CheckRunning
 ${IfNot} ${RunningX64}
 MessageBox MB_OK "Vesper requires a 64-bit system."
 Abort
 ${EndIf}
FunctionEnd
Section
 SetOutPath "$INSTDIR"
 SetOverwrite on
 File "/oname=Vesper.next.exe" "Vesper.exe"
 File "/oname=Notices.next.txt" "Notices.txt"
 IfFileExists "$INSTDIR\Vesper.exe" 0 install
 ClearErrors
 Delete "$INSTDIR\Vesper.previous.exe"
 ClearErrors
 Rename "$INSTDIR\Vesper.exe" "$INSTDIR\Vesper.previous.exe"
 IfErrors occupied
 install:
 ClearErrors
 Rename "$INSTDIR\Vesper.next.exe" "$INSTDIR\Vesper.exe"
 IfErrors rollback
 Delete "$INSTDIR\Notices.txt"
 Rename "$INSTDIR\Notices.next.txt" "$INSTDIR\Notices.txt"
 Goto success
 rollback:
 Rename "$INSTDIR\Vesper.previous.exe" "$INSTDIR\Vesper.exe"
 occupied:
 Delete "$INSTDIR\Vesper.next.exe"
 Delete "$INSTDIR\Notices.next.txt"
 MessageBox MB_OK "Vesper could not replace the application. Exit Vesper and retry."
 Abort
 success:
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\Vesper.lnk" "$INSTDIR\Vesper.exe"
 CreateShortcut "$SMPROGRAMS\Vesper Safe Mode.lnk" "$INSTDIR\Vesper.exe" "--safe"
 IfFileExists "$INSTDIR\Vesper.previous.exe" 0 +2
 CreateShortcut "$SMPROGRAMS\Vesper Previous.lnk" "$INSTDIR\Vesper.previous.exe" "--safe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Vesper Private Beta"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Vesper.exe"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 ClearErrors
 Delete "$INSTDIR\Vesper.exe"
 IfErrors 0 +3
 MessageBox MB_OK "Exit Vesper before uninstalling."
 Abort
 Delete "$SMPROGRAMS\Vesper.lnk"
 Delete "$SMPROGRAMS\Vesper Safe Mode.lnk"
 Delete "$SMPROGRAMS\Vesper Previous.lnk"
 Delete "$INSTDIR\Vesper.previous.exe"
 Delete "$INSTDIR\Vesper.next.exe"
 Delete "$INSTDIR\Notices.next.txt"
 DeleteRegKey HKCU "${KEY}"
 ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Vesper"
 StrCmp $0 '"$INSTDIR\Vesper.exe"' 0 +2
 DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Vesper"
 Delete "$INSTDIR\Notices.txt"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 MessageBox MB_YESNO|MB_DEFBUTTON2 "Remove saved Vesper layouts, notes and WebView2 profile as well?" IDNO done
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
 RMDir /r "$LOCALAPPDATA\Vesper\RecoveryEdge"
 RMDir /r "$LOCALAPPDATA\Vesper\Edge"
 RMDir "$LOCALAPPDATA\Vesper"
 done:
SectionEnd

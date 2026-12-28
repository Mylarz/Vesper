Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "Vesper Preview"
OutFile "Vesper-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Vesper"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Vesper for Windows"
!define MUI_WELCOMEPAGE_TEXT "Install the private desktop preview for this user. Vesper requires the Microsoft Edge WebView2 Runtime. Exit any running copy before updating."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Vesper.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\VesperPrivate"
Function .onInit
 ${IfNot} ${RunningX64}
 MessageBox MB_OK "Vesper requires a 64-bit system."
 Abort
 ${EndIf}
FunctionEnd
Section
 SetOutPath "$INSTDIR"
 File "Vesper.exe"
 File "Notices.txt"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\Vesper.lnk" "$INSTDIR\Vesper.exe"
 CreateShortcut "$SMPROGRAMS\Vesper Safe Mode.lnk" "$INSTDIR\Vesper.exe" "--safe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Vesper Preview"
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
 RMDir /r "$LOCALAPPDATA\Vesper\Edge"
 RMDir "$LOCALAPPDATA\Vesper"
 done:
SectionEnd

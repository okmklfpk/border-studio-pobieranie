; Instalator Border Launchera. Instaluje tylko dla bieżącego użytkownika, bez uprawnień administratora.
Unicode true
!include "MUI2.nsh"
!include "dist/wersja.nsh"
!define KLUCZ "Software\Microsoft\Windows\CurrentVersion\Uninstall\BorderLauncher"
Name "Border Launcher"
OutFile "Border-Launcher-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Border Launcher"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "Border Studio"
VIProductVersion "${WERSJA}.0"
VIAddVersionKey "ProductName" "Border Launcher"
VIAddVersionKey "CompanyName" "Border Studio"
VIAddVersionKey "FileDescription" "Instalator Border Launchera"
VIAddVersionKey "FileVersion" "${WERSJA}"
VIAddVersionKey "LegalCopyright" "© 2026 Border Studio"
!define MUI_ICON "ikona.ico"
!define MUI_UNICON "ikona.ico"
!define MUI_WELCOMEPAGE_TITLE "Border Launcher ${WERSJA}"
!define MUI_WELCOMEPAGE_TEXT "Zainstaluj launcher gier Border Studio. Demo Naczelnego Dowództwa pobierzesz już w programie.$\r$\n$\r$\nKliknij Zainstaluj, aby rozpocząć."
!define MUI_FINISHPAGE_RUN "$INSTDIR\BorderLauncher.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Uruchom Border Launcher"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Polish"

!macro ZAMKNIJ
  nsExec::Exec 'taskkill /IM BorderLauncher.exe'
  Pop $0
  ${If} $0 == 0
    Sleep 2000
  ${EndIf}
!macroend

Section
  !insertmacro ZAMKNIJ
  SetOutPath "$INSTDIR"
  File /r "dist/BorderLauncher/*"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"
  CreateShortcut "$SMPROGRAMS\Border Launcher.lnk" "$INSTDIR\BorderLauncher.exe"
  CreateShortcut "$DESKTOP\Border Launcher.lnk" "$INSTDIR\BorderLauncher.exe"
  WriteRegStr HKCU "${KLUCZ}" "DisplayName" "Border Launcher"
  WriteRegStr HKCU "${KLUCZ}" "DisplayVersion" "${WERSJA}"
  WriteRegStr HKCU "${KLUCZ}" "Publisher" "Border Studio"
  WriteRegStr HKCU "${KLUCZ}" "DisplayIcon" "$INSTDIR\BorderLauncher.exe"
  WriteRegStr HKCU "${KLUCZ}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKCU "${KLUCZ}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKCU "${KLUCZ}" "NoModify" 1
  WriteRegDWORD HKCU "${KLUCZ}" "NoRepair" 1
SectionEnd

; Usuwa tylko folder launchera. Pobrane gry i zapisy zostają.
Section "Uninstall"
  !insertmacro ZAMKNIJ
  Delete "$SMPROGRAMS\Border Launcher.lnk"
  Delete "$DESKTOP\Border Launcher.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "BorderStudio.Launcher"
  DeleteRegKey HKCU "${KLUCZ}"
  RMDir /r "$LOCALAPPDATA\Programs\Border Launcher"
SectionEnd

; Custom NSIS hooks for 研迹
; - Install start: silently uninstall previous version if present
; - Ensure uninstall.exe exists next to the default uninstaller

!macro customInit
  ; Per-user install (default for electron-builder oneClick=false without perMachine)
  ReadRegStr $R0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
  ReadRegStr $R1 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
  ${If} $R0 != ""
    ${If} $R1 == ""
      StrCpy $R1 "$LOCALAPPDATA\Programs\${PRODUCT_FILENAME}"
    ${EndIf}
    ; Silent uninstall of previous version, keep installer waiting
    ExecWait '"$R0" /S _?=$R1'
    ; Clear leftover directory if uninstaller left files behind
    RMDir /r "$R1"
  ${EndIf}

  ; Per-machine install fallback
  ReadRegStr $R0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "UninstallString"
  ReadRegStr $R1 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
  ${If} $R0 != ""
    ${If} $R1 == ""
      StrCpy $R1 "$PROGRAMFILES64\${PRODUCT_FILENAME}"
    ${EndIf}
    ExecWait '"$R0" /S _?=$R1'
    RMDir /r "$R1"
  ${EndIf}
!macroend

!macro customInstall
  ; electron-builder default uninstaller name: "Uninstall ${PRODUCT_FILENAME}.exe"
  ; Also provide a stable uninstall.exe for convenience
  ${If} ${FileExists} "$INSTDIR\Uninstall ${PRODUCT_FILENAME}.exe"
    CopyFiles /SILENT "$INSTDIR\Uninstall ${PRODUCT_FILENAME}.exe" "$INSTDIR\uninstall.exe"
  ${EndIf}
!macroend

!macro customUnInstall
  Delete "$INSTDIR\uninstall.exe"
!macroend

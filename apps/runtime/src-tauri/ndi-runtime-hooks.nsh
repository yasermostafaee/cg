; Keep the regular NSIS compression behavior used by the other APASAI installers.
SetCompress auto

; CG Control can preview NDI sources directly. The official NDI redistributable is
; bundled as an app resource. Guided setup offers the vendor wizard if the runtime is absent.
!macro NSIS_HOOK_POSTINSTALL
  ReadEnvStr $0 "NDI_RUNTIME_DIR_V6"
  StrCmp $0 "" ndi_runtime_check_v5_env
  IfFileExists "$0\Processing.NDI.Lib.x64.dll" ndi_runtime_done

ndi_runtime_check_v5_env:
  ReadEnvStr $0 "NDI_RUNTIME_DIR_V5"
  StrCmp $0 "" ndi_runtime_check_program_files
  IfFileExists "$0\Processing.NDI.Lib.x64.dll" ndi_runtime_done

ndi_runtime_check_program_files:
  IfFileExists "$PROGRAMFILES64\NDI\NDI 6 Runtime\Processing.NDI.Lib.x64.dll" ndi_runtime_done
  IfFileExists "$PROGRAMFILES64\NDI\NDI 6 Runtime\v6\Processing.NDI.Lib.x64.dll" ndi_runtime_done
  IfFileExists "$PROGRAMFILES64\NDI\NDI 5 Runtime\Processing.NDI.Lib.x64.dll" ndi_runtime_done
  IfFileExists "$PROGRAMFILES64\NDI\NDI 5 Runtime\v5\Processing.NDI.Lib.x64.dll" ndi_runtime_done

  ; The customer-facing wizard also uses /S internally, and explicitly requests
  ; the interactive prerequisite. Unattended installs must not open a second wizard.
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} " $0" " /NDI=" $1
  StrCmp $1 "interactive" ndi_runtime_install
  StrCmp $1 "" 0 ndi_runtime_defer
  IfSilent ndi_runtime_defer
  StrCmp $PassiveMode "1" ndi_runtime_defer

ndi_runtime_install:
  DetailPrint "Installing the NDI Runtime required for direct input preview..."
  ExecWait '"$INSTDIR\resources\NDI 6 Runtime.exe"' $0

  ; Some vendor installers return a restart status even though the runtime is ready.
  IfFileExists "$PROGRAMFILES64\NDI\NDI 6 Runtime\Processing.NDI.Lib.x64.dll" ndi_runtime_done
  IfFileExists "$PROGRAMFILES64\NDI\NDI 6 Runtime\v6\Processing.NDI.Lib.x64.dll" ndi_runtime_done
  MessageBox MB_OK|MB_ICONEXCLAMATION "CG Control was installed, but the NDI Runtime was not confirmed. NDI input previews will remain unavailable until the NDI Runtime is installed. Run the CG Control installer again and complete the NDI setup if needed."
  Goto ndi_runtime_done

ndi_runtime_defer:
  DetailPrint "Direct NDI preview requires the bundled prerequisite: $INSTDIR\resources\NDI 6 Runtime.exe"

ndi_runtime_done:
  ClearErrors
!macroend

; CG Control Setup writes the initial language after the interactive installer succeeds.
; Standard uninstall removes it. An explicit update keeps it.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    Delete "$INSTDIR\cg-control-install-language"
    RMDir "$INSTDIR"
  ${EndIf}
!macroend

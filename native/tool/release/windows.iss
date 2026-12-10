; Inno Setup script for the Mercury Windows installer.
; ISCC /DAppVersion=1.0.0 /DSourceDir=...\Release /DOutputDir=...\dist windows.iss
#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

[Setup]
AppId={{A8E1C5B2-6F4D-4B1E-9C3A-2D7F0E5B8C41}
AppName=Mercury
AppVersion={#AppVersion}
AppPublisher=Mercury
AppPublisherURL=https://secretsgg.vercel.app
DefaultDirName={autopf}\Mercury
DefaultGroupName=Mercury
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir={#OutputDir}
OutputBaseFilename=Mercury-{#AppVersion}-windows-x64-setup
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\mercury.exe
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Mercury"; Filename: "{app}\mercury.exe"; AppUserModelID: "Mercury.Mercury.Desktop"
Name: "{autodesktop}\Mercury"; Filename: "{app}\mercury.exe"; Tasks: desktopicon; AppUserModelID: "Mercury.Mercury.Desktop"

[Registry]
Root: HKCU; Subkey: "Software\Classes\mercury"; ValueType: string; ValueName: ""; ValueData: "URL:Mercury"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\mercury"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKCU; Subkey: "Software\Classes\mercury\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\mercury.exe"" ""%1"""

[Run]
Filename: "{app}\mercury.exe"; Description: "Launch Mercury"; Flags: nowait postinstall skipifsilent

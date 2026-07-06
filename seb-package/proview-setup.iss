; ============================================================
;  Proview Exam Setup  (Skilltimate Technologies)
;  Bundles Safe Exam Browser 3.10.1 + Proview exam config
;  and creates a branded "Proview Exam" launcher.
; ============================================================

#define MyAppName "Proview Exam"
#define MyAppPublisher "Skilltimate Technologies"
#define MyAppVersion "1.0.0"
#define MyAppURL "https://skilltimate.com"
#define SebSetup "SEB_Setup.exe"
#define SebConfig "proview-exam.seb"

[Setup]
AppId={{B7E2B0A1-9C3D-4F62-9A11-A1B2C3D4E5F6}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
DefaultDirName={autopf}\Proview Exam
DefaultGroupName=Proview Exam
DisableProgramGroupPage=yes
DisableDirPage=yes
OutputDir=output
OutputBaseFilename=Proview-Exam-Setup
SetupIconFile=assets\proview.ico
WizardImageFile=assets\wizardimage.bmp
WizardSmallImageFile=assets\wizardsmall.bmp
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
PrivilegesRequired=admin
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\proview.ico
UninstallDisplayName=Proview Exam

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: checkedonce

[Files]
; The official SEB installer (run during setup, not left behind)
Source: "{#SebSetup}"; DestDir: "{tmp}"; Flags: deleteafterinstall
; Proview exam config + icon (kept in install dir)
Source: "{#SebConfig}"; DestDir: "{app}"; Flags: ignoreversion
Source: "assets\proview.ico"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
; Start Menu + Desktop shortcut -> launch SEB with the Proview config
Name: "{group}\Proview Exam"; Filename: "{code:GetSebExe}"; Parameters: """{app}\{#SebConfig}"""; IconFilename: "{app}\proview.ico"; Comment: "Launch the Proview secure exam"
Name: "{group}\Uninstall Proview Exam"; Filename: "{uninstallexe}"
Name: "{autodesktop}\Proview Exam"; Filename: "{code:GetSebExe}"; Parameters: """{app}\{#SebConfig}"""; IconFilename: "{app}\proview.ico"; Comment: "Launch the Proview secure exam"; Tasks: desktopicon

[Run]
; Silently install Safe Exam Browser bundle first
Filename: "{tmp}\{#SebSetup}"; Parameters: "/install /quiet /norestart"; StatusMsg: "Installing secure exam engine..."; Flags: waituntilterminated
; Offer to launch after install
Filename: "{code:GetSebExe}"; Parameters: """{app}\{#SebConfig}"""; Description: "Launch Proview Exam now"; Flags: postinstall nowait skipifsilent

[Code]
{ Remove SEB's own Start Menu shortcuts so students can't reach the
  Configuration Tool / Reset Utility / raw browser. Only "Proview Exam" stays. }
procedure RemoveSebStartMenu();
var
  Folders: array[0..3] of String;
  Files: array[0..5] of String;
  I: Integer;
begin
  { Whole SEB Start Menu program groups (all-users + current-user) }
  Folders[0] := ExpandConstant('{commonprograms}\Safe Exam Browser');
  Folders[1] := ExpandConstant('{userprograms}\Safe Exam Browser');
  Folders[2] := ExpandConstant('{commonprograms}\SafeExamBrowser');
  Folders[3] := ExpandConstant('{userprograms}\SafeExamBrowser');
  for I := 0 to 3 do
    if DirExists(Folders[I]) then
      DelTree(Folders[I], True, True, True);

  { Any loose top-level SEB shortcuts }
  Files[0] := ExpandConstant('{commonprograms}\Safe Exam Browser.lnk');
  Files[1] := ExpandConstant('{userprograms}\Safe Exam Browser.lnk');
  Files[2] := ExpandConstant('{commonprograms}\SEB Configuration Tool.lnk');
  Files[3] := ExpandConstant('{userprograms}\SEB Configuration Tool.lnk');
  Files[4] := ExpandConstant('{commonprograms}\SEB Reset Utility.lnk');
  Files[5] := ExpandConstant('{userprograms}\SEB Reset Utility.lnk');
  for I := 0 to 5 do
    if FileExists(Files[I]) then
      DeleteFile(Files[I]);
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  { After all [Run] entries (SEB installed) strip SEB's Start Menu entries }
  if CurStep = ssPostInstall then
    RemoveSebStartMenu();
end;

{ Locate the installed SEB executable across common install paths / versions }
function GetSebExe(Param: String): String;
var
  Candidates: array[0..3] of String;
  I: Integer;
begin
  Candidates[0] := ExpandConstant('{autopf}\SafeExamBrowser\Application\SafeExamBrowser.exe');
  Candidates[1] := ExpandConstant('{autopf}\SafeExamBrowser\SafeExamBrowser.exe');
  Candidates[2] := ExpandConstant('{commonpf32}\SafeExamBrowser\Application\SafeExamBrowser.exe');
  Candidates[3] := ExpandConstant('{commonpf}\SafeExamBrowser\Application\SafeExamBrowser.exe');
  Result := Candidates[0];
  for I := 0 to 3 do
  begin
    if FileExists(Candidates[I]) then
    begin
      Result := Candidates[I];
      Exit;
    end;
  end;
end;

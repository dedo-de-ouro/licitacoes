; Instalador do Windows. Não rode direto: use "npm run instalador", que prepara a pasta e passa a versão.
[Setup]
AppId={{7C0B0B5E-3B1C-4C52-9E7B-5B8B0A5D4E21}
AppName=Licitações
AppVersion={#Versao}
VersionInfoVersion={#Versao}
DefaultDirName={autopf}\Licitacoes
DefaultGroupName=Licitações
DisableProgramGroupPage=yes
; Instala só para o usuário, sem pedir senha de administrador.
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir={#Saida}
OutputBaseFilename=Licitacoes-{#Versao}-instalador
SetupIconFile=licitacoes.ico
UninstallDisplayIcon={app}\Licitacoes.exe
UninstallDisplayName=Licitações
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
CloseApplications=no

[Languages]
Name: "br"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "atalho"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; Ao atualizar, não deixa arquivo da versão anterior. Os dados do usuário ficam em outra pasta.
Type: filesandordirs; Name: "{app}\app"

[Files]
Source: "{#Pasta}\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\Licitações"; Filename: "{app}\Licitacoes.exe"
Name: "{autodesktop}\Licitações"; Filename: "{app}\Licitacoes.exe"; Tasks: atalho

[Run]
Filename: "{app}\Licitacoes.exe"; Description: "{cm:LaunchProgram,Licitações}"; Flags: nowait postinstall skipifsilent

[Code]
function FecharApp(): Boolean;
var
  Codigo: Integer;
begin
  Result := True;
  if FileExists(ExpandConstant('{app}\Licitacoes.exe')) then
    Result := Exec(ExpandConstant('{app}\Licitacoes.exe'), '--fechar', '', SW_HIDE, ewWaitUntilTerminated, Codigo) and (Codigo = 0);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if not FecharApp() then
    Result := 'O Licitações está aberto e não fechou. Feche pelo ícone ao lado do relógio e tente de novo.';
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Dados: String;
begin
  if CurUninstallStep = usUninstall then
    FecharApp();
  if CurUninstallStep = usPostUninstall then
  begin
    Dados := ExpandConstant('{localappdata}\Licitacoes');
    { Na remoção silenciosa, os dados sempre ficam. }
    if DirExists(Dados) and not UninstallSilent() then
      if MsgBox('Apagar também os seus dados?' + #13#10 + #13#10 +
        'São as contas, as licitações salvas e a chave da IA. Não dá para desfazer.' + #13#10 +
        'Escolha Não para continuar de onde parou se instalar de novo.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
        DelTree(Dados, True, True, True);
  end;
end;

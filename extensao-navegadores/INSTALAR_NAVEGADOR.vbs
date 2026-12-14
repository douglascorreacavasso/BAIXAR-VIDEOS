Option Explicit
Dim sh, fs, folder, p, cmd, result
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
folder = fs.GetParentFolderName(WScript.ScriptFullName)
p = fs.BuildPath(folder, "instalar_navegador.ps1")
If Not fs.FileExists(p) Then
  MsgBox "Arquivo ausente: " & p, 16, "BAIXAR VIDEOS"
  WScript.Quit 1
End If
cmd = "powershell.exe -NoLogo -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File " & Chr(34) & p & Chr(34)
result = sh.Run(cmd, 0, True)
If result <> 0 Then MsgBox "Instalacao nao concluida. Consulte o log ou execute o script .ps1 em um PowerShell confiavel. Codigo: " & result, 48, "BAIXAR VIDEOS"
WScript.Quit result

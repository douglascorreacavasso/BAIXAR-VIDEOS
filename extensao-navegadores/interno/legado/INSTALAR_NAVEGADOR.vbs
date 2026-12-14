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
If WScript.Arguments.Count > 0 Then
  Dim browser
  browser = WScript.Arguments(0)
  Select Case browser
    Case "Chrome", "Opera", "Opera GX", "Firefox", "Edge", "Brave", "Vivaldi"
      cmd = cmd & " -Browser " & Chr(34) & browser & Chr(34)
    Case Else
      WScript.Quit 1
  End Select
End If
result = sh.Run(cmd, 0, True)
If result <> 0 Then MsgBox "Instalacao nao concluida. Consulte o log ou execute o script .ps1 em um PowerShell confiavel. Codigo: " & result, 48, "BAIXAR VIDEOS"
WScript.Quit result

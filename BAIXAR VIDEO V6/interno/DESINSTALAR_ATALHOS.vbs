Option Explicit
Dim fs, sh, dest, p
Set fs=CreateObject("Scripting.FileSystemObject")
Set sh=CreateObject("WScript.Shell")
If MsgBox("Remover apenas os atalhos? Dados, videos, dependencias e codigo serao preservados.",36,"BAIXAR VIDEOS") <> 6 Then WScript.Quit
For Each dest In Array(sh.SpecialFolders("Desktop"),sh.SpecialFolders("Programs"))
  p=fs.BuildPath(dest,"BAIXAR VIDEOS V6.lnk")
  If fs.FileExists(p) Then fs.DeleteFile p,True
Next
MsgBox "Atalhos removidos. Arquivos locais preservados.",64,"BAIXAR VIDEOS"

Option Explicit
Dim sh, fs, folder, exe, app, env, userPath, systemPath
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
folder = fs.GetParentFolderName(fs.GetParentFolderName(WScript.ScriptFullName))
exe = fs.BuildPath(folder, ".venv\Scripts\pythonw.exe")
app = fs.BuildPath(folder, "baixar.py")
If Not fs.FileExists(exe) Or Not fs.FileExists(app) Then
  sh.Run "wscript.exe " & Chr(34) & fs.BuildPath(folder, "interno\INSTALAR_WINDOWS.vbs") & Chr(34), 0, False
  WScript.Quit
End If
On Error Resume Next
userPath = sh.RegRead("HKCU\Environment\Path")
systemPath = sh.RegRead("HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment\Path")
Set env = sh.Environment("PROCESS")
env("PATH") = env("PATH") & ";" & sh.ExpandEnvironmentStrings(systemPath & ";" & userPath)
On Error GoTo 0
sh.CurrentDirectory = folder
sh.Run Chr(34) & exe & Chr(34) & " " & Chr(34) & app & Chr(34), 0, False

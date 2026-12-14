using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
internal static class Launcher{
 static string Root=AppDomain.CurrentDomain.BaseDirectory;
 static string At(string name){return Path.Combine(Root,name);}
 static string Quote(string s){return "\""+s+"\"";}
 static string FreshPath(){return Environment.GetEnvironmentVariable("Path",EnvironmentVariableTarget.Machine)+";"+Environment.GetEnvironmentVariable("Path",EnvironmentVariableTarget.User)+";"+Environment.GetEnvironmentVariable("Path");}
 static bool Check(string exe,string args){
  try{
   var info=new ProcessStartInfo(exe,args){WorkingDirectory=Root,UseShellExecute=false,CreateNoWindow=true};
   info.EnvironmentVariables["PATH"]=FreshPath();
   using(var p=Process.Start(info)){if(!p.WaitForExit(20000)){try{p.Kill();}catch{}return false;}return p.ExitCode==0;}
  }catch{return false;}
 }
 static bool Ready(){
  string py=At(@".venv\Scripts\python.exe");
  if(!File.Exists(py)||!File.Exists(At(@".venv\Scripts\pythonw.exe"))||!File.Exists(At("baixar.py")))return false;
  return Check(py,"-c \"import tkinter; import baixador.app\"")&&Check("ffmpeg.exe","-version");
 }
 static void Start(string executable,string arguments){
  var p=new ProcessStartInfo(executable,arguments){WorkingDirectory=Root,UseShellExecute=false,CreateNoWindow=true};
  p.EnvironmentVariables["PATH"]=FreshPath();
  using(var child=Process.Start(p)){}
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==1&&args[0]=="--self-test")return At("baixar.py").EndsWith("baixar.py")&&Quote("a b")=="\"a b\""?0:1;
  try{
   if(!File.Exists(At("baixar.py"))||!File.Exists(At(@"interno\instalar_windows.ps1")))throw new Exception("Pasta do Desktop V6 incompleta. Atualize o repositorio.");
   if(Ready()){Start(At(@".venv\Scripts\pythonw.exe"),Quote(At("baixar.py")));return 0;}
   string ps=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),@"System32\WindowsPowerShell\v1.0\powershell.exe");
   Start(ps,"-NoLogo -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "+Quote(At(@"interno\instalar_windows.ps1")));
   return 0;
  }catch(Exception e){MessageBox.Show(e.Message,"BAIXAR VIDEOS V6",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
}

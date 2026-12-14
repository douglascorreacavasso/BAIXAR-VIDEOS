using System;
using System.Collections.Generic;
using System.IO;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
internal static class Launcher{
 static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
 static string At(string name){return Path.Combine(Root,name);}
 static string Quote(string s){return "\""+s+"\"";}
 static string FreshPath(){
  return String.Join(";",new[]{Environment.GetEnvironmentVariable("Path",EnvironmentVariableTarget.Machine),Environment.GetEnvironmentVariable("Path",EnvironmentVariableTarget.User),Environment.GetEnvironmentVariable("Path")});
 }
 static string FindExecutable(string name,string search){
  if(Path.GetFileName(name)!=name)return null;
  foreach(string item in (search??"").Split(';')){
   try{
    string dir=Environment.ExpandEnvironmentVariables(item.Trim().Trim('"'));
    if(String.IsNullOrWhiteSpace(dir)||!Path.IsPathRooted(dir))continue;
    string file=Path.Combine(dir,name);
    if(File.Exists(file))return file;
   }catch{}
  }
  return null;
 }
 static string MutexName(string folder){
  using(var sha=SHA256.Create()){
   string normalized=Path.GetFullPath(folder).TrimEnd(Path.DirectorySeparatorChar,Path.AltDirectorySeparatorChar).ToUpperInvariant();
   return @"Local\BAIXAR-VIDEOS-V6-"+BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(normalized))).Replace("-","");
  }
 }
 static ProcessStartInfo Info(string exe,string args){
  var p=new ProcessStartInfo(exe,args){WorkingDirectory=Root,UseShellExecute=false,CreateNoWindow=true};
  p.EnvironmentVariables["PATH"]=FreshPath();
  return p;
 }
 static bool Check(string exe,string args){
  if(String.IsNullOrEmpty(exe))return false;
  try{
   using(var p=Process.Start(Info(exe,args))){
    if(!p.WaitForExit(20000)){try{p.Kill();}catch{}return false;}
    return p.ExitCode==0;
   }
  }catch{return false;}
 }
 static bool Ready(){
  string py=At(@".venv\Scripts\python.exe");
  if(!File.Exists(py)||!File.Exists(At(@".venv\Scripts\pythonw.exe"))||!File.Exists(At("baixar.py")))return false;
  string ff=FindExecutable("ffmpeg.exe",FreshPath());
  return Check(ff,"-version")&&Check(py,"-c \"import tkinter; import baixador.app\"");
 }
 static void OpenApp(){
  using(var child=Process.Start(Info(At(@".venv\Scripts\pythonw.exe"),Quote(At("baixar.py"))))){}
 }
 static int Install(){
  string ps=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),@"System32\WindowsPowerShell\v1.0\powershell.exe");
  using(var child=Process.Start(Info(ps,"-NoLogo -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "+Quote(At(@"interno\instalar_windows.ps1"))+" -ManagedLauncher"))){
   child.WaitForExit();return child.ExitCode;
  }
 }
 static void Log(string message){
  try{Directory.CreateDirectory(At("dados"));File.AppendAllText(At(@"dados\inicializador.log"),DateTime.Now.ToString("o")+" "+message+Environment.NewLine);}catch{}
 }
 static int SelfTest(string report){
  int n=0;Action<bool> ok=x=>{if(!x)throw new Exception("Verificacao "+(n+1)+" falhou");n++;};
  string temp=Path.Combine(Path.GetTempPath(),"bv launcher "+Guid.NewGuid().ToString("N"));
  try{
   Directory.CreateDirectory(temp);
   string first=Path.Combine(temp,"first"),second=Path.Combine(temp,"second space");
   Directory.CreateDirectory(first);Directory.CreateDirectory(second);
   string fake=Path.Combine(second,"ffmpeg.exe");File.WriteAllText(fake,"fixture");
   ok(FindExecutable("ffmpeg.exe",first+";\""+second+"\"")==fake);
   ok(FindExecutable("ffmpeg.exe",first)==null);
   ok(FindExecutable(@"..\ffmpeg.exe",second)==null);
   ok(FindExecutable("ffmpeg.exe",";;relative;")==null);
   ok(MutexName(temp)==MutexName(temp.ToUpperInvariant()+Path.DirectorySeparatorChar));
   ok(MutexName(first)!=MutexName(second));
   ok(Quote("a b")=="\"a b\"");
   string cmd=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"cmd.exe");
   ok(Check(cmd,"/d /c exit 0"));ok(!Check(cmd,"/d /c exit 7"));
   ok(!Check(null,""));
   var info=Info(cmd,"/d /c exit 0");ok(info.WorkingDirectory==Root);ok(!info.UseShellExecute&&info.CreateNoWindow);
   ok(!String.IsNullOrEmpty(info.EnvironmentVariables["PATH"]));
   if(!String.IsNullOrEmpty(report))File.WriteAllText(report,"{\"status\":\"passed\",\"assertions\":"+n+"}");
   return 0;
  }catch(Exception e){if(!String.IsNullOrEmpty(report))File.WriteAllText(report,e.ToString());return 1;}
  finally{if(Directory.Exists(temp))Directory.Delete(temp,true);}
 }
 [STAThread] static int Main(string[] args){
  if(args.Length>=1&&args[0]=="--self-test")return SelfTest(args.Length==2?args[1]:null);
  try{
   if(!File.Exists(At("baixar.py"))||!File.Exists(At(@"interno\instalar_windows.ps1")))throw new Exception("Pasta do Desktop V6 incompleta. Atualize o repositorio.");
   using(var gate=new Mutex(false,MutexName(Root))){
    bool acquired=false;
    try{
     try{acquired=gate.WaitOne(0);}catch(AbandonedMutexException){acquired=true;}
     if(!acquired){MessageBox.Show("A inicializacao ou instalacao ja esta em andamento.","BAIXAR VIDEOS V6");return 0;}
     if(Ready()){Log("Ambiente pronto; abrindo aplicativo.");OpenApp();return 0;}
     Log("Ambiente incompleto; abrindo instalador.");
     int code=Install();
     if(code!=0){Log("Instalador terminou com codigo "+code);return code;}
     if(!Ready()){Log("Instalador fechado sem ambiente valido; nenhuma nova tentativa automatica.");return 0;}
     Log("Instalacao verificada; abrindo aplicativo.");OpenApp();return 0;
    }finally{if(acquired)gate.ReleaseMutex();}
   }
  }catch(Exception e){Log("Falha de inicializacao: "+e.GetType().Name);MessageBox.Show(e.Message,"BAIXAR VIDEOS V6",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
}

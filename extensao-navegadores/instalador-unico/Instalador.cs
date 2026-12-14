using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Installer {
 static readonly string[] Browsers={"Opera GX","Opera","Chrome","Edge","Brave","Vivaldi","Firefox"};
 static readonly string[] Payload={"manifest.json","popup.html","popup.css","popup.js","docx.js","core.js","content.js","background.js","pending.js","history.html","history.css","history.js","verify.html","verify.js","instalado.html","instalado.js","converter.html","converter.js","converter.css","icone.png","icone.ico"};
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
 static readonly string Local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
 static string BaseDir=Path.Combine(Local,"BAIXAR-VIDEOS","extensoes","permanente");
 const string Marker=".bv-owned";
 static string Slug(string n){return n.ToLowerInvariant().Replace(" ","-");}
 static string Destination(string n){return Path.Combine(BaseDir,Slug(n));}
 static string Classify(string p){
  if(String.IsNullOrEmpty(p))return null;
  string leaf=Path.GetFileName(p).ToLowerInvariant(),lower=p.ToLowerInvariant();
  if(leaf=="opera.exe"||leaf=="launcher.exe"){
   if(lower.Contains("opera gx")||lower.Contains("opera-gx")||lower.Contains("operagx"))return "Opera GX";
   if(leaf=="opera.exe"||lower.Contains("opera"))return "Opera";
  }
  switch(leaf){case "chrome.exe":return "Chrome";case "msedge.exe":return "Edge";case "brave.exe":return "Brave";case "vivaldi.exe":return "Vivaldi";case "firefox.exe":return "Firefox";}
  return null;
 }
 static void AddCandidate(Dictionary<string,string> found,string p){
  try{
   if(String.IsNullOrWhiteSpace(p))return;
   p=Environment.ExpandEnvironmentVariables(p.Trim().Trim('"'));
   string n=Classify(p);
   if(n!=null&&File.Exists(p)&&!found.ContainsKey(n))found.Add(n,p);
  }catch{}
 }
 static Dictionary<string,string> Detect(){
  var found=new Dictionary<string,string>();
  foreach(string n in new[]{"opera","chrome","msedge","brave","vivaldi","firefox"}){
   foreach(Process p in Process.GetProcessesByName(n)){using(p){try{AddCandidate(found,p.MainModule.FileName);}catch{}}}
  }
  foreach(RegistryHive hive in new[]{RegistryHive.CurrentUser,RegistryHive.LocalMachine}){
   foreach(RegistryView view in new[]{RegistryView.Registry64,RegistryView.Registry32}){
    try{using(var reg=RegistryKey.OpenBaseKey(hive,view)){
     foreach(string exe in new[]{"opera.exe","launcher.exe","chrome.exe","msedge.exe","brave.exe","vivaldi.exe","firefox.exe"}){
      using(var k=reg.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\"+exe)){
       if(k!=null)AddCandidate(found,k.GetValue("") as string);
      }
     }
    }}catch{}
   }
  }
  string[] roots={Local,Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86)};
  string[] relative={@"Programs\Opera GX\launcher.exe",@"Opera GX\launcher.exe",@"Programs\Opera GX\opera.exe",@"Opera GX\opera.exe",@"Programs\Opera\launcher.exe",@"Opera\launcher.exe",@"Programs\Opera\opera.exe",@"Opera\opera.exe",@"Google\Chrome\Application\chrome.exe",@"Microsoft\Edge\Application\msedge.exe",@"BraveSoftware\Brave-Browser\Application\brave.exe",@"Vivaldi\Application\vivaldi.exe",@"Mozilla Firefox\firefox.exe",@"Programs\Mozilla Firefox\firefox.exe",@"Programs\Vivaldi\Application\vivaldi.exe"};
  foreach(string r in roots)if(!String.IsNullOrEmpty(r))foreach(string rel in relative)AddCandidate(found,Path.Combine(r,rel));
  return found;
 }
 static Dictionary<string,object> Manifest(string folder){return Json.Deserialize<Dictionary<string,object>>(File.ReadAllText(Path.Combine(folder,"manifest.json"),Encoding.UTF8));}
 static Version VersionOf(Dictionary<string,object> m){return new Version(Convert.ToString(m["version"]));}
 static bool Owned(string folder){
  try{
   if((File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0)return false;
   return File.ReadAllText(Path.Combine(folder,Marker))=="BAIXAR-VIDEOS-v1"&&Convert.ToString(Manifest(folder)["name"])=="BAIXAR VIDEOS - Navegador";
  }catch{return false;}
 }
 static bool SameFiles(string a,string b){
  using(var sha=SHA256.Create()){
   foreach(string name in Payload.Concat(new[]{Marker})){
    string x=Path.Combine(a,name),y=Path.Combine(b,name);
    if(!File.Exists(x)||!File.Exists(y))return false;
    using(var first=File.OpenRead(x))using(var second=File.OpenRead(y)){
     if(first.Length!=second.Length||!sha.ComputeHash(first).SequenceEqual(sha.ComputeHash(second)))return false;
    }
   }
  }
  return true;
 }
 static void VerifyOwnedEntries(string folder){
  var allowed=new HashSet<string>(Payload.Concat(new[]{Marker}),StringComparer.OrdinalIgnoreCase);
  foreach(string entry in Directory.GetFileSystemEntries(folder)){
   var attr=File.GetAttributes(entry);
   if(!allowed.Contains(Path.GetFileName(entry))||(attr&(FileAttributes.Directory|FileAttributes.ReparsePoint))!=0)
    throw new InvalidOperationException("Pasta contem itens adicionais ou links. Atualizacao recusada para preservar seus arquivos.");
  }
 }
 static string Prepare(string browser,Action<int,string> progress){
  if(!Browsers.Contains(browser))throw new InvalidOperationException("Navegador invalido.");
  Directory.CreateDirectory(BaseDir);
  if((File.GetAttributes(BaseDir)&FileAttributes.ReparsePoint)!=0)throw new InvalidOperationException("Pasta de instalacao redirecionada.");
  string lockPath=Path.Combine(BaseDir,".install-"+Slug(browser)+".lock");
  if(File.Exists(lockPath)&&(File.GetAttributes(lockPath)&FileAttributes.ReparsePoint)!=0)throw new InvalidOperationException("Arquivo de controle redirecionado.");
  FileStream gate;
  try{gate=new FileStream(lockPath,FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
  catch(IOException){throw new InvalidOperationException("Outra instalacao esta em andamento ou a pasta esta ocupada.");}
  using(gate){return PrepareLocked(browser,progress);}
 }
 static string PrepareLocked(string browser,Action<int,string> progress){
  if(!Browsers.Contains(browser))throw new InvalidOperationException("Navegador invalido.");
  string dest=Destination(browser),parent=BaseDir,stage=Path.Combine(parent,".stage-"+Guid.NewGuid().ToString("N")),backup=Path.Combine(parent,".backup-"+Guid.NewGuid().ToString("N"));
  Directory.CreateDirectory(parent);
  bool update=Directory.Exists(dest);
  if(update&&!Owned(dest))throw new InvalidOperationException("Pasta existente nao pertence ao instalador. Nenhum arquivo foi alterado.");
  if(update)VerifyOwnedEntries(dest);
  if(File.Exists(dest))throw new InvalidOperationException("Destino ocupado por arquivo.");
  Directory.CreateDirectory(stage);
  bool moved=false,committed=false;
  try{
   progress(20,"Conferindo arquivos internos...");
   using(Stream stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("BAIXAR_PAYLOAD"))
   using(ZipArchive archive=new ZipArchive(stream,ZipArchiveMode.Read)){
    if(archive.Entries.Count!=Payload.Length)throw new InvalidDataException("Pacote incompleto.");
    foreach(string n in Payload){
     var entry=archive.GetEntry(n);
     if(entry==null||entry.Length<1||entry.Length>16*1024*1024)throw new InvalidDataException("Arquivo interno invalido: "+n);
     using(Stream input=entry.Open())using(var output=new FileStream(Path.Combine(stage,n),FileMode.CreateNew))input.CopyTo(output);
    }
   }
   var m=Manifest(stage);
   if(Convert.ToInt32(m["manifest_version"])!=3||Convert.ToString(m["name"])!="BAIXAR VIDEOS - Navegador")throw new InvalidDataException("Manifesto invalido.");
   Version v=VersionOf(m);
   if(update&&VersionOf(Manifest(dest))>v)throw new InvalidOperationException("Versao mais recente ja preparada; downgrade recusado.");
   var background=(Dictionary<string,object>)m["background"];
   if(browser=="Firefox"){background.Remove("service_worker");if(!background.ContainsKey("scripts"))throw new InvalidDataException("Manifesto Firefox incompleto.");}
   else{background.Remove("scripts");m.Remove("browser_specific_settings");if(!background.ContainsKey("service_worker"))throw new InvalidDataException("Manifesto Chromium incompleto.");}
   File.WriteAllText(Path.Combine(stage,"manifest.json"),Json.Serialize(m),new UTF8Encoding(false));
   File.WriteAllText(Path.Combine(stage,Marker),"BAIXAR-VIDEOS-v1",new UTF8Encoding(false));
   if(update&&SameFiles(dest,stage)){progress(100,"Versao atual ja instalada.");return "unchanged";}
   progress(65,update?"Atualizando pasta permanente...":"Preparando pasta permanente...");
   if(update){Directory.Move(dest,backup);moved=true;progress(80,"Publicando nova versao...");}
   Directory.Move(stage,dest);committed=true;
   if(moved){try{Directory.Delete(backup,true);}catch{}}
   progress(100,"Arquivos prontos.");
   return update?"updated":"prepared";
  }catch{
   if(moved&&!committed&&!Directory.Exists(dest)&&Directory.Exists(backup))Directory.Move(backup,dest);
   throw;
  }finally{if(Directory.Exists(stage))try{Directory.Delete(stage,true);}catch{}}
 }
 static string Page(string browser){
  switch(browser){case "Opera":case "Opera GX":return "opera://extensions";case "Firefox":return "about:debugging#/runtime/this-firefox";case "Edge":return "edge://extensions";case "Brave":return "brave://extensions";case "Vivaldi":return "vivaldi://extensions";default:return "chrome://extensions";}
 }
 static string Instructions(string browser,bool updated){
  if(browser=="Firefox")return "Abra "+Page(browser)+"; carregue o manifest.json como extensao temporaria ou recarregue a existente. Firefox remove a extensao temporaria ao reiniciar.";
  return "Abra "+Page(browser)+". Se ja aparece, clique em Recarregar. Se nao aparece, ative Modo desenvolvedor e Carregar sem compactacao; selecione a pasta indicada.";
 }
 static void SelfTest(string output){
  BaseDir=Path.Combine(Path.GetTempPath(),"bv-installer-test-"+Guid.NewGuid().ToString("N"));
  int n=0;Action<bool> check=ok=>{if(!ok)throw new Exception("Teste "+(n+1)+" falhou.");n++;};
  try{
   check(Classify(@"C:\Users\Test\AppData\Local\Programs\Opera GX\launcher.exe")=="Opera GX");
   check(Classify(@"C:\Program Files\Opera\opera.exe")=="Opera");
   check(Classify(@"C:\Program Files\Microsoft\Edge\Application\msedge.exe")=="Edge");
   check(Classify(@"C:\other\launcher.exe")==null);
   foreach(string browser in Browsers){
    check(Prepare(browser,(p,s)=>{})=="prepared");
    string dest=Destination(browser);check(Owned(dest));
    var m=Manifest(dest);var bg=(Dictionary<string,object>)m["background"];
    check(browser=="Firefox"?bg.ContainsKey("scripts")&&!bg.ContainsKey("service_worker"):bg.ContainsKey("service_worker")&&!bg.ContainsKey("scripts"));
    check(Payload.All(f=>File.Exists(Path.Combine(dest,f))));
    m["version"]="0.0.1";File.WriteAllText(Path.Combine(dest,"manifest.json"),Json.Serialize(m));
    check(Prepare(browser,(p,s)=>{})=="updated");check(VersionOf(Manifest(dest))>new Version("0.0.1"));
    check(dest==Destination(browser));
    check(Prepare(browser,(p,s)=>{})=="unchanged");
   }
   var v=Manifest(Destination("Chrome"));v["version"]="999.0.0";File.WriteAllText(Path.Combine(Destination("Chrome"),"manifest.json"),Json.Serialize(v));
   bool rejected=false;try{Prepare("Chrome",(p,s)=>{});}catch(InvalidOperationException){rejected=true;}check(rejected);check(VersionOf(Manifest(Destination("Chrome")))==new Version("999.0.0"));
   Directory.Delete(Destination("Edge"),true);Directory.CreateDirectory(Destination("Edge"));File.WriteAllText(Path.Combine(Destination("Edge"),"foreign.txt"),"preserve");
   rejected=false;try{Prepare("Edge",(p,s)=>{});}catch(InvalidOperationException){rejected=true;}check(rejected&&File.ReadAllText(Path.Combine(Destination("Edge"),"foreign.txt"))=="preserve");
   string opera=Destination("Opera GX"),popup=Path.Combine(opera,"popup.js");
   string original=File.ReadAllText(popup);File.WriteAllText(popup,"damaged");
   check(Prepare("Opera GX",(p,s)=>{})=="updated");check(File.ReadAllText(popup)==original);
   File.WriteAllText(popup,"previous-version");
   bool failed=false;try{Prepare("Opera GX",(pct,msg)=>{if(pct==80)throw new IOException("injected failure");});}catch(IOException){failed=true;}
   check(failed);check(File.ReadAllText(popup)=="previous-version");check(Owned(opera));
   check(Prepare("Opera GX",(p,s)=>{})=="updated");
   string extra=Path.Combine(opera,"user-notes.txt");File.WriteAllText(extra,"preserve");
   rejected=false;try{Prepare("Opera GX",(p,s)=>{});}catch(InvalidOperationException){rejected=true;}
   check(rejected&&File.ReadAllText(extra)=="preserve");File.Delete(extra);
   using(var held=new FileStream(Path.Combine(BaseDir,".install-opera-gx.lock"),FileMode.Open,FileAccess.ReadWrite,FileShare.None)){
    rejected=false;try{Prepare("Opera GX",(p,s)=>{});}catch(InvalidOperationException){rejected=true;}check(rejected);
   }
   check(Prepare("Opera GX",(p,s)=>{})=="unchanged");
   check(!Directory.GetDirectories(BaseDir).Any(x=>Path.GetFileName(x).StartsWith(".stage-")||Path.GetFileName(x).StartsWith(".backup-")));
   File.WriteAllText(output,Json.Serialize(new{status="passed",assertions=n,browsers=Browsers.Length}),Encoding.UTF8);
  }finally{if(Directory.Exists(BaseDir))Directory.Delete(BaseDir,true);}
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==2&&args[0]=="--self-test"){try{SelfTest(args[1]);return 0;}catch(Exception e){File.WriteAllText(args[1],e.ToString());return 1;}}
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  var f=new Form{Text="BAIXAR-VIDEOS | Instalador",ClientSize=new Size(590,425),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,BackColor=Color.FromArgb(20,28,40),ForeColor=Color.White,Font=new Font("Segoe UI",10)};
  try{f.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  var title=new Label{Text="Instalar BAIXAR-VIDEOS",Location=new Point(20,15),Size=new Size(550,32),Font=new Font("Segoe UI",17,FontStyle.Bold),ForeColor=Color.FromArgb(66,234,211)};
  var desc=new Label{Text="Escolha um navegador detectado neste computador.",Location=new Point(20,57),Size=new Size(550,30)};
  var box=new ComboBox{Location=new Point(20,92),Size=new Size(420,30),DropDownStyle=ComboBoxStyle.DropDownList};
  var refresh=new Button{Text="Verificar",Location=new Point(450,90),Size=new Size(120,32)};
  var pathBox=new TextBox{Location=new Point(20,135),Size=new Size(550,50),Multiline=true,ReadOnly=true};
  var install=new Button{Text="Instalar",Location=new Point(20,200),Size=new Size(180,36)};
  var close=new Button{Text="Fechar",Location=new Point(450,200),Size=new Size(120,36)};
  var bar=new ProgressBar{Location=new Point(20,250),Size=new Size(550,21)};
  var status=new Label{Location=new Point(20,282),Size=new Size(550,115),Text="Verificando navegadores..."};
  foreach(var button in new[]{refresh,install,close})button.ForeColor=Color.Black;
  f.Controls.AddRange(new Control[]{title,desc,box,refresh,pathBox,install,close,bar,status});
  var timer=new Timer{Interval=1000};int remaining=0;bool busy=false,done=false;
  Dictionary<string,string> found=new Dictionary<string,string>();
  Action updateSelection=()=>{
   if(done){install.Enabled=false;return;}
   string n=box.SelectedItem as string;
   install.Enabled=n!=null&&!busy;
   pathBox.Text=n==null?"":found[n];
   install.Text=n!=null&&Owned(Destination(n))?"Atualizar":"Instalar";
  };
  Action detect=()=>{
   install.Enabled=false;refresh.Enabled=false;box.Items.Clear();status.Text="Verificando navegadores...";f.Update();
   found=Detect();foreach(string n in Browsers)if(found.ContainsKey(n))box.Items.Add(n);
   if(box.Items.Count==1)box.SelectedIndex=0;
   status.Text=box.Items.Count==0?"Nenhum navegador suportado localizado.":"Selecione o navegador e clique em Instalar.";
   refresh.Enabled=true;updateSelection();
  };
  box.SelectedIndexChanged+=(s,e)=>updateSelection();
  refresh.Click+=(s,e)=>detect();close.Click+=(s,e)=>f.Close();
  f.FormClosing+=(s,e)=>{if(busy)e.Cancel=true;};
  timer.Tick+=(s,e)=>{remaining--;if(remaining<=0){timer.Stop();f.Close();return;}desc.Text="Arquivos prontos. Fechamento automatico em "+remaining+" s.";};
  install.Click+=(s,e)=>{
   string n=box.SelectedItem as string;if(n==null||busy||done)return;
   if(!File.Exists(found[n])){detect();return;}
   busy=true;box.Enabled=false;refresh.Enabled=false;install.Enabled=false;close.Enabled=false;
   try{
    string result=Prepare(n,(pct,msg)=>{bar.Value=pct;status.Text=msg;f.Update();});
    string dest=Destination(n);bool updated=result=="updated";
    pathBox.Text=n=="Firefox"?Path.Combine(dest,"manifest.json"):dest;
    try{Clipboard.SetText(pathBox.Text);}catch{}
    title.Text=result=="unchanged"?"Versao ja atualizada":updated?"Arquivos atualizados":"Arquivos instalados";
    status.Text=Instructions(n,updated)+"\r\nSe nao aparecer apos esses passos, avise. Caminho acima (copiado quando disponivel).";
    done=true;remaining=18;desc.Text="Arquivos prontos. Fechamento automatico em "+remaining+" s.";timer.Start();
   }catch(Exception ex){status.Text="Falha: "+ex.Message;bar.Value=0;box.Enabled=true;refresh.Enabled=true;}
   finally{busy=false;close.Enabled=true;updateSelection();}
  };
  f.Shown+=(s,e)=>detect();Application.Run(f);timer.Dispose();f.Dispose();return 0;
 }
}

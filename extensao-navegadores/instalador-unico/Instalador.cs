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
 static Dictionary<string,object> ManifestFromPayload(){
  using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("BAIXAR_PAYLOAD"))
  using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))
  using(var reader=new StreamReader(zip.GetEntry("manifest.json").Open(),Encoding.UTF8))
   return Json.Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
 }
 static readonly Color Bg=Color.FromArgb(13,20,32),Surface=Color.FromArgb(24,37,53),Text=Color.FromArgb(236,245,252),Muted=Color.FromArgb(179,199,218),Accent=Color.FromArgb(66,234,211),Ink=Color.FromArgb(6,38,42);
 static double Lum(Color c){
  Func<int,double> linear=x=>{double n=x/255.0;return n<=0.04045?n/12.92:Math.Pow((n+0.055)/1.055,2.4);};
  return .2126*linear(c.R)+.7152*linear(c.G)+.0722*linear(c.B);
 }
 static double Contrast(Color a,Color b){double x=Lum(a),y=Lum(b);return (Math.Max(x,y)+.05)/(Math.Min(x,y)+.05);}
 sealed class VisibleButton : Button {
  bool hovered,pressed;
  public VisibleButton(){SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer,true);}
  protected override void OnMouseEnter(EventArgs e){base.OnMouseEnter(e);hovered=true;Invalidate();}
  protected override void OnMouseLeave(EventArgs e){base.OnMouseLeave(e);hovered=false;pressed=false;Invalidate();}
  protected override void OnMouseDown(MouseEventArgs e){base.OnMouseDown(e);pressed=true;Invalidate();}
  protected override void OnMouseUp(MouseEventArgs e){base.OnMouseUp(e);pressed=false;Invalidate();}
  protected override void OnEnabledChanged(EventArgs e){base.OnEnabledChanged(e);Invalidate();}
  protected override void OnGotFocus(EventArgs e){base.OnGotFocus(e);Invalidate();}
  protected override void OnLostFocus(EventArgs e){base.OnLostFocus(e);Invalidate();}
  protected override void OnPaint(PaintEventArgs e){
   Color fill=!Enabled?Color.FromArgb(43,57,73):pressed?FlatAppearance.MouseDownBackColor:hovered?FlatAppearance.MouseOverBackColor:BackColor;
   e.Graphics.Clear(fill);
   using(var pen=new Pen(Enabled?FlatAppearance.BorderColor:Color.FromArgb(116,139,159)))e.Graphics.DrawRectangle(pen,0,0,Width-1,Height-1);
   TextRenderer.DrawText(e.Graphics,Text,Font,ClientRectangle,Color.White,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis|TextFormatFlags.NoPrefix);
   if(Focused&&Enabled)ControlPaint.DrawFocusRectangle(e.Graphics,new Rectangle(4,4,Width-8,Height-8),Color.White,fill);
  }
 }
 static void StyleButton(Button btn,bool primary){
  btn.FlatStyle=FlatStyle.Flat;btn.UseVisualStyleBackColor=false;
  btn.BackColor=primary?Color.FromArgb(0,104,101):Surface;btn.ForeColor=Color.White;
  btn.FlatAppearance.BorderColor=primary?Accent:Color.FromArgb(100,129,153);
  btn.FlatAppearance.BorderSize=1;
  btn.FlatAppearance.MouseOverBackColor=primary?Color.FromArgb(0,119,115):Color.FromArgb(44,65,86);
  btn.FlatAppearance.MouseDownBackColor=primary?Color.FromArgb(0,79,77):Color.FromArgb(35,52,71);
  btn.Font=new Font("Segoe UI",10,FontStyle.Bold);btn.Cursor=Cursors.Hand;
 }
 static void SaveVisual(Form f,string directory,Button install,Button refresh,Button close,TextBox pathBox,Label title,Label status){
  Directory.CreateDirectory(directory);
  f.Show();Application.DoEvents();f.Refresh();
  var controls=new[]{install,refresh,close};
  var rows=new List<object>();
  foreach(Button btn in controls){
   double ratio=Contrast(btn.ForeColor,btn.BackColor);
   if(ratio<4.5||Contrast(btn.ForeColor,btn.FlatAppearance.MouseOverBackColor)<4.5||Contrast(btn.ForeColor,btn.FlatAppearance.MouseDownBackColor)<4.5)throw new Exception("Contraste insuficiente: "+btn.Text);
   if(btn.Height<40||!f.ClientRectangle.Contains(btn.Bounds))throw new Exception("Geometria invalida: "+btn.Text);
   rows.Add(new{texto=btn.Text,x=btn.Left,y=btn.Top,w=btn.Width,h=btn.Height,foreground=btn.ForeColor.ToArgb(),background=btn.BackColor.ToArgb(),contrast=ratio});
  }
  if(Contrast(pathBox.ForeColor,pathBox.BackColor)<4.5||Contrast(title.ForeColor,f.BackColor)<4.5||Contrast(status.ForeColor,f.BackColor)<4.5)throw new Exception("Contraste insuficiente em texto");
  foreach(Control ctrl in f.Controls)if(ctrl.Visible&&!f.ClientRectangle.Contains(ctrl.Bounds))throw new Exception("Controle cortado: "+ctrl.Text);
  using(var image=new Bitmap(f.ClientSize.Width,f.ClientSize.Height)){
   using(var g=Graphics.FromImage(image))g.Clear(f.BackColor);
   // Render the actual client controls, without the system title bar.
   foreach(Control ctrl in f.Controls)if(ctrl.Visible)ctrl.DrawToBitmap(image,ctrl.Bounds);
   image.Save(Path.Combine(directory,"installer-ready.png"),System.Drawing.Imaging.ImageFormat.Png);
  }
  install.Enabled=false;f.Refresh();Application.DoEvents();
  using(var image=new Bitmap(f.ClientSize.Width,f.ClientSize.Height)){
   using(var g=Graphics.FromImage(image))g.Clear(f.BackColor);
   foreach(Control ctrl in f.Controls)if(ctrl.Visible)ctrl.DrawToBitmap(image,ctrl.Bounds);
   image.Save(Path.Combine(directory,"installer-disabled.png"),System.Drawing.Imaging.ImageFormat.Png);
  }
  if(Contrast(Color.White,Color.FromArgb(43,57,73))<4.5)throw new Exception("Contraste desabilitado");
  File.WriteAllText(Path.Combine(directory,"controls.json"),Json.Serialize(new{width=f.ClientSize.Width,height=f.ClientSize.Height,buttons=rows}),Encoding.UTF8);
  f.Close();
 }
 [STAThread] static int Main(string[] args){
  if(args.Length==2&&args[0]=="--self-test"){try{SelfTest(args[1]);return 0;}catch(Exception e){File.WriteAllText(args[1],e.ToString());return 1;}}
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  var f=new Form{Text="BAIXAR-VIDEOS | Instalador "+VersionOf(ManifestFromPayload()),ClientSize=new Size(640,468),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,BackColor=Bg,ForeColor=Text,AutoScaleMode=AutoScaleMode.Dpi,Font=new Font("Segoe UI",10)};
  try{f.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
  var title=new Label{Text="Instalar BAIXAR-VIDEOS",Location=new Point(28,22),Size=new Size(584,36),Font=new Font("Segoe UI",21,FontStyle.Bold),ForeColor=Accent};
  var desc=new Label{Text="Escolha um navegador detectado neste computador.",Location=new Point(28,66),Size=new Size(584,36),ForeColor=Muted};
  var box=new ComboBox{Location=new Point(28,134),Size=new Size(410,38),DropDownStyle=ComboBoxStyle.DropDownList,FlatStyle=FlatStyle.Flat,BackColor=Surface,ForeColor=Text};
  var refresh=new VisibleButton{Text="Verificar",Location=new Point(454,128),Size=new Size(158,44)};
  var pathBox=new TextBox{Location=new Point(28,207),Size=new Size(584,52),Multiline=true,ReadOnly=true,BackColor=Surface,ForeColor=Text,BorderStyle=BorderStyle.FixedSingle,ScrollBars=ScrollBars.Vertical};
  var install=new VisibleButton{Text="Instalar",Location=new Point(28,278),Size=new Size(410,46)};
  var close=new VisibleButton{Text="Fechar",Location=new Point(454,278),Size=new Size(158,46)};
  var bar=new ProgressBar{Location=new Point(28,342),Size=new Size(584,12)};
  var status=new Label{Location=new Point(28,370),Size=new Size(584,86),Text="Verificando navegadores...",ForeColor=Text};
  StyleButton(install,true);StyleButton(refresh,false);StyleButton(close,false);
  var chooseLabel=new Label{Text="01  /  NAVEGADOR",Location=new Point(28,105),Size=new Size(410,20),ForeColor=Muted,Font=new Font("Segoe UI",9,FontStyle.Bold)};
  var pathLabel=new Label{Text="02  /  LOCAL DOS ARQUIVOS",Location=new Point(28,183),Size=new Size(584,20),ForeColor=Muted,Font=new Font("Segoe UI",9,FontStyle.Bold)};
  f.Controls.AddRange(new Control[]{title,desc,chooseLabel,box,refresh,pathLabel,pathBox,install,close,bar,status});
  f.AcceptButton=install;
  if(args.Length==2&&args[0]=="--ui-test"){
   try{box.Items.Add("Opera GX");box.SelectedIndex=0;pathBox.Text=@"C:\Example\Opera GX\opera.exe";status.Text="Navegador encontrado. Selecione Instalar para continuar.";SaveVisual(f,args[1],install,refresh,close,pathBox,title,status);return 0;}catch(Exception ex){Directory.CreateDirectory(args[1]);File.WriteAllText(Path.Combine(args[1],"error.txt"),ex.ToString());return 1;}
  }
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
    pathLabel.Text="03  /  PASTA DA EXTENSAO";
    title.Text=result=="unchanged"?"Versao ja atualizada":updated?"Arquivos atualizados":"Arquivos instalados";
    status.Text=Instructions(n,updated)+"\r\nSe nao aparecer apos esses passos, avise. Caminho acima (copiado quando disponivel).";
    done=true;remaining=18;desc.Text="Arquivos prontos. Fechamento automatico em "+remaining+" s.";timer.Start();
   }catch(Exception ex){status.Text="Falha: "+ex.Message;bar.Value=0;box.Enabled=true;refresh.Enabled=true;}
   finally{busy=false;close.Enabled=true;updateSelection();}
  };
  f.Shown+=(s,e)=>detect();Application.Run(f);timer.Dispose();f.Dispose();return 0;
 }
}

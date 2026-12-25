/* Local files only. The checked Blob is also the downloaded Blob. */
const $=id=>document.getElementById(id);
const types={image:["image/png","image/jpeg","image/webp"],video:["video/mp4","video/webm"],audio:["audio/mp4","audio/webm","audio/ogg"]};
const endings={"image/png":"png","image/jpeg":"jpg","image/webp":"webp","video/mp4":"mp4","video/webm":"webm","audio/mp4":"m4a","audio/webm":"webm","audio/ogg":"ogg"};
function baseMime(mime){return String(mime||"").split(";")[0].trim().toLowerCase();}
function candidates(kind,requested,support){const list=(types[kind]||[]).filter(support);return requested==="auto"?list:list.includes(requested)?[requested]:[];}
function outputName(name,mime){const stem=String(name||"arquivo").replace(/\.[^.]+$/,"").replace(/[<>:"/\\|?*\x00-\x1f]/g,"_").slice(0,120)||"arquivo";return stem+"."+endings[baseMime(mime)];}
function validateOutput(blob,expected){if(!blob||!blob.size||baseMime(blob.type)!==expected||!endings[expected])throw Error("Formato de saída inválido ou vazio.");return blob;}
let busy=false,abort=null,outputURL=null,sourceURL=null;
const status=s=>$("status").textContent=s;
function kindOf(file){return String(file?.type||"").split("/")[0];}
function supported(kind,mime){if(kind==="image")return true;return typeof MediaRecorder!=="undefined"&&MediaRecorder.isTypeSupported(mime);}
function clearOutput(){for(const id of ["video","audio"]){const e=$(id);e.pause();e.removeAttribute("src");e.load();e.hidden=true;}const img=$("image");img.removeAttribute("src");img.hidden=true;$("download").hidden=true;$("download").removeAttribute("href");$("details").textContent="";if(outputURL)URL.revokeObjectURL(outputURL);outputURL=null;$("buffer").textContent="Buffer: 0 MiB";}
function setBusy(v){busy=v;$("file").disabled=v;$("format").disabled=v;$("convert").disabled=v||!$("file").files.length;$("retry").disabled=v||!$("file").files.length;$("cancel").disabled=!v;$("frames").disabled=v;$("fps").disabled=v;$("animate").disabled=v;$("clearBuffer").disabled=v;}
function waitEvent(el,event,signal,ms=15000){return new Promise((resolve,reject)=>{let timer;const cleanup=()=>{clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener("error",fail);signal.removeEventListener("abort",cancel);};const ok=()=>{cleanup();resolve();};const fail=()=>{cleanup();reject(Error("Não foi possível decodificar a mídia."));};const cancel=()=>{cleanup();reject(Error("Cancelado."));};if(signal.aborted)return cancel();el.addEventListener(event,ok,{once:true});el.addEventListener("error",fail,{once:true});signal.addEventListener("abort",cancel,{once:true});timer=setTimeout(()=>{cleanup();reject(Error("Tempo limite de leitura."));},ms);});}
async function imageConvert(file,mime,signal){const img=new Image();const ready=waitEvent(img,"load",signal);img.src=sourceURL;await ready;if(img.naturalWidth*img.naturalHeight>20000000)throw Error("Imagem maior que 20 megapixels.");const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas indisponível.");if(mime==="image/jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);}ctx.drawImage(img,0,0);const blob=await new Promise(r=>canvas.toBlob(r,mime,.92));if(signal.aborted)throw Error("Cancelado.");return validateOutput(blob,mime);}
async function mediaConvert(file,kind,mime,signal){
 const el=$("source");el.pause();el.removeAttribute("src");el.load();const ready=waitEvent(el,"loadedmetadata",signal);el.src=sourceURL;await ready;
 if(!Number.isFinite(el.duration)||el.duration<=0||el.duration>300)throw Error("Duração inválida ou acima de cinco minutos.");
 if(kind==="video"&&(!el.videoWidth||!el.videoHeight))throw Error("Arquivo sem faixa de vídeo decodificável.");
 const capture=el.captureStream||el.mozCaptureStream;if(!capture)throw Error("Este navegador não oferece conversão de mídia local.");
 const stream=capture.call(el);let rec=null,interval=null;const chunks=[];let bytes=0;
 try{
  if(!stream.getTracks().length)throw Error("Nenhuma faixa disponível para conversão.");
  if(kind==="video"&&!stream.getVideoTracks().length)throw Error("Faixa de vídeo indisponível.");
  if(kind==="audio"&&!stream.getAudioTracks().length)throw Error("Faixa de áudio indisponível.");
  rec=new MediaRecorder(stream,{mimeType:mime});
  const result=new Promise((resolve,reject)=>{
   let finished=false,deadline;
   const cleanup=()=>{clearTimeout(deadline);signal.removeEventListener("abort",cancel);el.removeEventListener("ended",ended);el.removeEventListener("error",fail);};
   const rejectOnce=e=>{if(finished)return;finished=true;cleanup();if(rec.state!=="inactive")rec.stop();reject(e);};
   const cancel=()=>rejectOnce(Error("Cancelado."));
   const fail=()=>rejectOnce(Error("Falha durante a reprodução ou codificação."));
   const ended=()=>{if(rec.state!=="inactive")rec.stop();};
   rec.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;if(bytes>200*1048576){rejectOnce(Error("Saída maior que 200 MiB."));return;}chunks.push(e.data);}};
   rec.onerror=fail;
   rec.onstop=()=>{if(finished)return;finished=true;cleanup();try{if(!el.ended)throw Error("Conversão interrompida antes do fim.");resolve(validateOutput(new Blob(chunks,{type:rec.mimeType||mime}),mime));}catch(e){reject(e);}};
   el.addEventListener("ended",ended,{once:true});el.addEventListener("error",fail,{once:true});signal.addEventListener("abort",cancel,{once:true});deadline=setTimeout(()=>rejectOnce(Error("Tempo limite de conversão.")),(el.duration+40)*1000);
   try{rec.start(1000);el.play().catch(rejectOnce);}catch(e){rejectOnce(e);}
  });
  interval=setInterval(()=>{$("progress").value=Math.min(94,Math.floor(el.currentTime/el.duration*94));},250);
  return await result;
 }finally{clearInterval(interval);el.pause();if(rec&&rec.state!=="inactive")rec.stop();for(const track of stream.getTracks())track.stop();el.removeAttribute("src");el.load();}
}
async function verifyBlob(blob,kind,signal){const el=$(kind==="image"?"image":kind);const event=kind==="image"?"load":"loadeddata";const ready=waitEvent(el,event,signal);outputURL=URL.createObjectURL(blob);el.src=outputURL;el.hidden=false;await ready;if(kind!=="image"){await el.play();el.pause();el.currentTime=0;}if(signal.aborted)throw Error("Cancelado.");}
async function convert(){
 if(busy)return;const file=$("file").files[0],kind=kindOf(file);if(!file||!types[kind]){status("Selecione um arquivo de mídia reconhecido.");return;}if(file.size>100*1048576){status("Limite de entrada: 100 MiB.");return;}
 clearOutput();setBusy(true);abort=new AbortController();const signal=abort.signal;$("progress").value=0;sourceURL=URL.createObjectURL(file);
 try{
  const formats=candidates(kind,$("format").value,m=>supported(kind,m));if(!formats.length)throw Error("Nenhum formato compatível neste navegador.");
  let last;for(const mime of formats){if(signal.aborted)break;try{status("Convertendo e verificando "+mime+"…");const blob=kind==="image"?await imageConvert(file,mime,signal):await mediaConvert(file,kind,mime,signal);await verifyBlob(blob,kind,signal);$("details").textContent=baseMime(blob.type)+" · "+(blob.size/1048576).toFixed(2)+" MiB";const a=$("download");a.href=outputURL;a.download=outputName(file.name,blob.type);a.hidden=false;$("progress").value=100;status("Prévia aprovada pelo teste de reprodução. Confira e baixe o mesmo arquivo.");return;}catch(e){last=e;clearOutput();$("progress").value=0;}}
  throw last||Error("Cancelado.");
 }catch(e){clearOutput();status(String(e.message||e));}finally{if(sourceURL)URL.revokeObjectURL(sourceURL);sourceURL=null;abort=null;setBusy(false);}
}
$("file").onchange=()=>{clearOutput();const kind=kindOf($("file").files[0]);$("format").replaceChildren(new Option("Automático (compatível)","auto"));for(const mime of (types[kind]||[]).filter(m=>supported(kind,m)))$("format").add(new Option(mime,mime));setBusy(false);status("Arquivo selecionado. Escolha o formato.");};
$("convert").onclick=convert;$("retry").onclick=convert;$("cancel").onclick=()=>abort?.abort();window.addEventListener("pagehide",()=>{abort?.abort();if(outputURL)URL.revokeObjectURL(outputURL);if(sourceURL)URL.revokeObjectURL(sourceURL);});

/* Only user-selected local images, never content from another tab. */
function frameWait(ms,signal){return new Promise((resolve,reject)=>{if(signal.aborted)return reject(Error("Cancelado."));const cancel=()=>{clearTimeout(timer);reject(Error("Cancelado."));};const timer=setTimeout(()=>{signal.removeEventListener("abort",cancel);resolve();},ms);signal.addEventListener("abort",cancel,{once:true});});}
async function encodeFrames(files,plan,mime,signal){
 const canvas=document.createElement("canvas");canvas.width=1280;canvas.height=720;
 const ctx=canvas.getContext("2d");if(!ctx||!canvas.captureStream)throw Error("Canvas captureStream indisponível.");
 let stream,rec,chunks=[],bytes=0,problem=null,deadline,stopped;
 try{
  stream=canvas.captureStream(plan.fps);rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2000000});
  stopped=new Promise(resolve=>{rec.onstop=resolve;});rec.onerror=()=>{problem=Error("Erro de codificação.");if(rec.state!=="inactive")rec.stop();};
  rec.ondataavailable=e=>{if(problem||!e.data?.size)return;const n=bufferDecision(bytes,e.data.size);if(n===null){problem=Error("Limite de buffer atingido; resultado descartado.");chunks=[];bytes=0;if(rec.state!=="inactive")rec.stop();return;}bytes=n;chunks.push(e.data);$("buffer").textContent="Buffer de saída: "+(bytes/1048576).toFixed(2)+" MiB";};
  deadline=setTimeout(()=>{problem=Error("Tempo limite de geração.");abort?.abort();},(plan.duration+45)*1000);
  for(let i=0;i<files.length;i++){
   if(signal.aborted||problem||document.hidden)throw problem||Error("Geração cancelada ou aba oculta.");
   const bitmap=await createImageBitmap(files[i]);try{if(signal.aborted||problem||document.hidden)throw problem||Error("Cancelado.");if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>20000000)throw Error("Imagem excede 20 megapixels.");
    const scale=Math.min(canvas.width/bitmap.width,canvas.height/bitmap.height);ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,(canvas.width-bitmap.width*scale)/2,(canvas.height-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);
   }finally{bitmap.close();}
   if(i===0)rec.start(500);
   await frameWait(plan.ms,signal);$("progress").value=Math.floor((i+1)/files.length*90);
  }
  if(rec.state!=="inactive")rec.stop();
  await Promise.race([stopped,frameWait(5000,signal).then(()=>{throw Error("Finalização excedeu o prazo.");})]);
  if(problem||signal.aborted)throw problem||Error("Cancelado.");
  return validateOutput(new Blob(chunks,{type:rec.mimeType||mime}),mime);
 }finally{clearTimeout(deadline);if(rec&&rec.state!=="inactive")rec.stop();if(rec){rec.ondataavailable=null;rec.onerror=null;}for(const t of stream?.getTracks()||[])t.stop();chunks=[];canvas.width=0;canvas.height=0;$("buffer").textContent="Buffer temporário liberado.";}
}
async function animate(){
 if(busy)return;const files=[...$("frames").files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));const plan=framePlan(files.length,Number($("fps").value),files.reduce((s,f)=>s+f.size,0));
 if(!plan||files.some(f=>!["image/png","image/jpeg","image/webp"].includes(f.type))){status("Seleção inválida: 2–120 imagens PNG/JPEG/WebP, 1–12 fps e até 64 MiB.");return;}
 clearOutput();setBusy(true);abort=new AbortController();const signal=abort.signal;$("progress").value=0;
 try{let last;for(const mime of candidates("video","auto",m=>supported("video",m))){if(signal.aborted)break;try{status("Gerando sequência local em "+mime+"…");const blob=await encodeFrames(files,plan,mime,signal);await verifyBlob(blob,"video",signal);$("details").textContent=baseMime(blob.type)+" · "+(blob.size/1048576).toFixed(2)+" MiB · sem áudio";$("download").href=outputURL;$("download").download=outputName("sequencia-local",blob.type);$("download").hidden=false;$("buffer").textContent="Resultado retido: "+(blob.size/1048576).toFixed(2)+" MiB";$("progress").value=100;status("Teste inicial aprovado. A prévia e o download são o mesmo arquivo.");return;}catch(e){last=e;clearOutput();}}
 throw last||Error("Nenhum formato disponível ou operação cancelada.");
 }catch(e){clearOutput();status(String(e.message||e));}finally{abort=null;setBusy(false);}
}
$("animate").onclick=animate;$("clearBuffer").onclick=()=>{if(busy)return;clearOutput();$("frames").value="";$("file").value="";$("progress").value=0;setBusy(false);status("Resultado e referências locais liberados.");};
document.addEventListener("visibilitychange",()=>{if(document.hidden&&busy)abort?.abort();});

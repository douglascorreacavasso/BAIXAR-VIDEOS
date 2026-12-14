"use strict";
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash,randomUUID}=require("node:crypto");
function parseVod(text){
 if(typeof text!=="string"||text.length>1048576)throw Error("Playlist invalida ou muito grande");
 const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(lines.shift()!=="#EXTM3U")throw Error("Nao e uma playlist HLS");
 const segments=[];let pending=false,ended=false,duration=0;
 for(const line of lines){
  if(ended){if(!line.startsWith("#")||line.startsWith("#EXT"))throw Error("Dados apos ENDLIST");continue;}
  if(line.startsWith("#EXT-X-KEY")||line.startsWith("#EXT-X-SESSION-KEY"))throw Error("Playlist com chave declarada: nao suportada");
  if(line.startsWith("#EXT-X-STREAM-INF")||line.startsWith("#EXT-X-MEDIA:"))throw Error("Playlist master ou faixas separadas: forneca uma playlist VOD de midia autorizada");
  if(line.startsWith("#EXTINF:")){
   const d=Number(line.slice(8).split(",")[0]);
   if(pending||!Number.isFinite(d)||d<=0)throw Error("Duracao de segmento invalida");
   pending=true;duration+=d;continue;
  }
  if(line==="#EXT-X-ENDLIST"){if(pending)throw Error("Segmento ausente");ended=true;continue;}
  if(/^#EXT-X-(VERSION|TARGETDURATION|MEDIA-SEQUENCE):\d+$/.test(line)||line==="#EXT-X-PLAYLIST-TYPE:VOD"||line==="#EXT-X-INDEPENDENT-SEGMENTS")continue;
  if(line.startsWith("#EXT"))throw Error("Recurso HLS nao suportado nesta versao");
  if(line.startsWith("#"))continue;
  if(!pending||!line.endsWith(".ts")||/[?#\\\s]/.test(line)||line.startsWith("//")||line.includes("%"))throw Error("Segmento TS invalido ou nao suportado");
  if(segments.length>=5000)throw Error("Limite de segmentos excedido");
  segments.push(line);pending=false;
 }
 if(!ended||pending||!segments.length)throw Error("Somente VOD finalizado com segmentos TS");
 return {segments,duration};
}
function isTransportStream(bytes){
 if(!bytes||bytes.length<564||bytes.length%188!==0)return false;
 for(let i=0;i<bytes.length;i+=188)if(bytes[i]!==0x47||(bytes[i+3]&0xc0)!==0)return false;
 return true;
}

function validateUrl(value,base){
 const u=new URL(value,base);
 if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)))throw Error("Use HTTPS (HTTP somente localhost)");
 if(u.username||u.password||u.search||u.hash)throw Error("URL com credenciais, parametros ou fragmento nao suportada");
 if(base&&u.origin!==new URL(base).origin)throw Error("Segmento de outra origem nao suportado");
 return u;
}
async function fetchBounded(url,max,fetcher=fetch,signal){
 signal?.throwIfAborted();
 const timeout=AbortSignal.timeout(60000);
 const combined=signal?AbortSignal.any([signal,timeout]):timeout;
 const response=await fetcher(url.href,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:combined});
 if(!response.ok||response.status!==200||!response.body){await response.body?.cancel().catch(()=>{});throw Error("Resposta HTTP invalida");}
 const declared=Number(response.headers.get("content-length"));
 if(declared>max){await response.body.cancel();throw Error("Limite de bytes excedido");}
 const chunks=[];let count=0;
 const reader=response.body.getReader();
 try{
  while(true){combined.throwIfAborted();const {done,value}=await reader.read();combined.throwIfAborted();if(done)break;count+=value.byteLength;if(count>max){await reader.cancel();throw Error("Limite de bytes excedido");}chunks.push(Buffer.from(value));}
 }catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
 return Buffer.concat(chunks,count);
}
async function assemble(url,output,options={}){
 if(options.authorized!==true)throw Error("Confirme que voce possui autorizacao para baixar a midia");
 options.signal?.throwIfAborted();
 const u=validateUrl(url);
 if(!u.pathname.endsWith(".m3u8"))throw Error("Forneca uma URL explicita .m3u8");
 if(path.extname(output).toLowerCase()!==".ts")throw Error("A saida deve terminar em .ts");
 const fetcher=options.fetcher||fetch;
 const playlist=parseVod((await fetchBounded(u,1048576,fetcher,options.signal)).toString("utf8"));
 const urls=playlist.segments.map(s=>validateUrl(s,u.href));
 options.signal?.throwIfAborted();
 const target=path.resolve(output);
 // Refuse an existing target early, and enforce non-overwrite again at publication.
 try{await fs.lstat(target);throw Error("Arquivo de destino ja existe");}catch(e){if(e.code!=="ENOENT")throw e;}
 const partial=path.join(path.dirname(target),".bv-"+randomUUID()+".part");
 const hash=createHash("sha256");
 let handle,created=false,bytes=0;
 try{
  handle=await fs.open(partial,"wx");created=true;
  for(let i=0;i<urls.length;i++){
   options.signal?.throwIfAborted();
   const segment=await fetchBounded(urls[i],Math.min(64*1024*1024,1024*1024*1024-bytes),fetcher,options.signal);
   options.signal?.throwIfAborted();
   if(!isTransportStream(segment))throw Error("Segmento nao e MPEG-TS claro suportado");
   await handle.writeFile(segment);hash.update(segment);bytes+=segment.length;
   options.progress?.({current:i+1,total:urls.length,bytes});
  }
  options.signal?.throwIfAborted();
  await handle.sync();
  await handle.close();handle=null;
  options.signal?.throwIfAborted();
  const sha256=hash.digest("hex");
  // Same-directory hard link publishes a complete file atomically and never replaces an existing target.
  // Filesystems without hard links fail closed rather than silently using an unsafe overwrite.
  await fs.link(partial,target);
  return {segments:urls.length,duration:playlist.duration,bytes,sha256};
 }finally{
  try{if(handle)await handle.close();}finally{if(created)await fs.unlink(partial).catch(()=>{});}
 }
}
module.exports={parseVod,isTransportStream,validateUrl,fetchBounded,assemble};
if(require.main===module){
 const [flag,url,out,...extra]=process.argv.slice(2);
 if(flag!=="--autorizado"||!url||!out||extra.length){console.error("Uso: node hls-vod.cjs --autorizado URL_PUBLICA.m3u8 saida.ts");process.exitCode=2;}
 else {
  const controller=new AbortController();
  const stop=()=>controller.abort();
  process.once("SIGINT",stop);
  const started=Date.now();
  let last={current:0,total:0,bytes:0};
  assemble(url,out,{authorized:true,signal:controller.signal,progress:p=>{last=p;console.log(p.current+"/"+p.total+" segmentos; "+p.bytes+" bytes");}})
   .then(r=>console.log(JSON.stringify({status:"complete",elapsedMs:Date.now()-started,...r})))
   .catch(()=>{console.error(JSON.stringify({status:controller.signal.aborted?"cancelled":"failed",elapsedMs:Date.now()-started,...last}));process.exitCode=controller.signal.aborted?130:1;})
   .finally(()=>process.removeListener("SIGINT",stop));
 }
}

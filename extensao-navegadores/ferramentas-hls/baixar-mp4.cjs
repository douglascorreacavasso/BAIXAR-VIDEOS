"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{spawn}=require("node:child_process");
const {parseVod,validateUrl,fetchBounded,assemble}=require("./hls-vod.cjs");
const {convertLocal}=require("./converter-mp4.cjs");
function parseMaster(text,base){
 if(typeof text!=="string"||text.length>1048576)throw Error("Playlist invalida");
 const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(lines.shift()!=="#EXTM3U")throw Error("Playlist invalida");
 if(!lines.some(s=>s.startsWith("#EXT-X-STREAM-INF:"))){parseVod(text);return null;}
 const variants=[];let pending=null;
 for(const line of lines){
  if(line.startsWith("#EXT-X-STREAM-INF:")){
   if(pending)throw Error("Variante sem endereco");
   const raw=line.slice(18),attrs={};let rest=raw;
   while(rest){
    const m=/^([A-Z0-9-]+)=("[^"\r\n]*"|[^,"]+)(,|$)/.exec(rest);
    if(!m||Object.hasOwn(attrs,m[1])||!["BANDWIDTH","AVERAGE-BANDWIDTH","RESOLUTION","FRAME-RATE","CODECS","VIDEO-RANGE","HDCP-LEVEL"].includes(m[1]))throw Error("Atributo de variante nao suportado");
    attrs[m[1]]=m[2];rest=rest.slice(m[0].length);
   }
   if(attrs["HDCP-LEVEL"]&&attrs["HDCP-LEVEL"]!=="NONE")throw Error("Restricao declarada");
   const size=/^(\d{1,5})x(\d{1,5})$/.exec(attrs.RESOLUTION||"");
   const bandwidth=Number(attrs.BANDWIDTH);
   if(!size||!Number.isSafeInteger(bandwidth)||bandwidth<=0||!+size[1]||!+size[2])throw Error("Variante sem resolucao ou banda valida");
   pending={width:+size[1],height:+size[2],bandwidth};continue;
  }
  if(/^#EXT-X-VERSION:\d+$/.test(line)||line==="#EXT-X-INDEPENDENT-SEGMENTS")continue;
  if(line.startsWith("#EXT"))throw Error("Playlist master com recurso nao suportado");
  if(line.startsWith("#"))continue;
  if(!pending||/[?#\\\s%]/.test(line)||line.startsWith("//"))throw Error("Endereco de variante invalido");
  const url=validateUrl(line,base);
  if(!url.pathname.endsWith(".m3u8")||variants.length>=32)throw Error("Variante invalida ou limite excedido");
  if(variants.some(v=>v.url===url.href))throw Error("Variante repetida");
  variants.push({...pending,url:url.href});pending=null;
 }
 if(pending||!variants.length)throw Error("Playlist master incompleta");
 return variants.sort((a,b)=>b.height-a.height||b.width-a.width||b.bandwidth-a.bandwidth);
}
function chooseVariant(variants,quality="best"){
 if(!variants){if(quality!=="best")throw Error("Playlist direta sem catalogo de resolucoes");return null;}
 if(quality==="best")return variants[0];
 if(!/^\d{1,5}$/.test(String(quality)))throw Error("Qualidade invalida");
 const chosen=variants.find(v=>v.height===Number(quality));
 if(!chosen)throw Error("Qualidade nao disponivel");
 return chosen;
}
async function inspectPlaylist(url,options={}){
 if(options.authorized!==true)throw Error("Autorizacao necessaria");
 const u=validateUrl(url);
 if(!u.pathname.endsWith(".m3u8"))throw Error("Forneca URL explicita M3U8");
 const text=(await fetchBounded(u,1048576,options.fetcher||fetch,options.signal)).toString("utf8");
 return parseMaster(text,u.href);
}
function checkFfmpeg(signal){
 return new Promise((resolve,reject)=>{
  const c=spawn("ffmpeg",["-version"],{shell:false,windowsHide:true,stdio:"ignore",signal});
  c.once("error",reject);c.once("close",n=>n===0?resolve():reject(Error("FFmpeg indisponivel")));
 });
}
async function downloadMp4(url,output,options={}){
 if(options.authorized!==true)throw Error("Autorizacao necessaria");
 if(path.extname(output).toLowerCase()!==".mp4")throw Error("Saida MP4 obrigatoria");
 output=path.resolve(output);
 options.signal?.throwIfAborted();
 try{await fs.lstat(output);throw Error("Destino existente");}catch(e){if(e.code!=="ENOENT")throw e;}
 await (options.preflight||checkFfmpeg)(options.signal);
 const variants=await inspectPlaylist(url,options),selected=chooseVariant(variants,options.quality||"best");
 const ts=output.slice(0,-4)+".ts";
 const source=await assemble(selected?.url||url,ts,options);
 try{
  options.progress?.({phase:"convert"});
  const converted=await convertLocal(ts,output,{signal:options.signal,runner:options.runner});
  let tsRetained=true;
  if(options.keepTs!==true){try{await fs.unlink(ts);tsRetained=false;}catch{}}
  return {status:"complete",format:"mp4",quality:selected?{width:selected.width,height:selected.height,bandwidth:selected.bandwidth}:null,source,converted,tsRetained};
 }catch{return {status:options.signal?.aborted?"cancelled":"conversion-failed",format:null,source,tsRetained:true};}
}
module.exports={parseMaster,chooseVariant,inspectPlaylist,downloadMp4};
if(require.main===module){
 const [flag,url,out,quality="best",...rest]=process.argv.slice(2);
 if(flag!=="--autorizado"||!url||!out||rest.length){console.error("Uso: node baixar-mp4.cjs --autorizado URL_PUBLICA.m3u8 saida.mp4 [best|altura]");process.exitCode=2;}
 else{
  const c=new AbortController();const stop=()=>c.abort();process.once("SIGINT",stop);
  downloadMp4(url,out,{authorized:true,quality,signal:c.signal,progress:p=>console.log(p.phase==="convert"?"Convertendo para MP4...":p.current+"/"+p.total+" segmentos; "+p.bytes+" bytes")})
   .then(r=>{console.log(JSON.stringify(r));if(r.status!=="complete")process.exitCode=r.status==="cancelled"?130:1;})
   .catch(()=>{console.log(JSON.stringify({status:c.signal.aborted?"cancelled":"failed",message:"Confira playlist autorizada, qualidade, FFmpeg e destino."}));process.exitCode=c.signal.aborted?130:1;})
   .finally(()=>process.removeListener("SIGINT",stop));
 }
}

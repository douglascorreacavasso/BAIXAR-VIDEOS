"use strict";
const fs=require("node:fs/promises");
const {validateUrl}=require("./hls-vod.cjs");
const {inspectPlaylist,downloadMp4}=require("./baixar-mp4.cjs");
function parseJob(text){
 if(typeof text!=="string"||text.length>8192)throw Error("Tarefa invalida");
 const job=JSON.parse(text.replace(/^\uFEFF/,""));
 if(!job||Array.isArray(job)||Object.keys(job).sort().join(",")!=="format,quality,schema,url"||job.schema!=="bv-hls-job/1"||job.format!=="mp4"||job.quality!=="best"||typeof job.url!=="string")throw Error("Formato de tarefa invalido");
 const u=validateUrl(job.url);
 if(!u.pathname.endsWith(".m3u8"))throw Error("Playlist M3U8 necessaria");
 return {schema:job.schema,url:u.href,format:"mp4",quality:"best"};
}
async function readJob(file){
 const h=await fs.open(file,"r");
 try{
  const stat=await h.stat();if(!stat.isFile()||stat.size>8192)throw Error("Tarefa invalida");
  const b=Buffer.alloc(8193);const {bytesRead}=await h.read(b,0,b.length,0);
  if(bytesRead>8192)throw Error("Tarefa invalida");
  return parseJob(b.subarray(0,bytesRead).toString("utf8"));
 }finally{await h.close();}
}
async function catalog(job,options={}){
 if(options.authorized!==true)throw Error("Autorizacao necessaria");
 const variants=await inspectPlaylist(job.url,options);
 return {type:variants?"master":"vod",qualities:(variants||[]).map(({width,height,bandwidth})=>({width,height,bandwidth}))};
}
async function executeJob(job,output,options={}){
 if(options.authorized!==true)throw Error("Autorizacao necessaria");
 return downloadMp4(job.url,output,{...options,quality:options.quality||job.quality});
}
module.exports={parseJob,readJob,catalog,executeJob};
if(require.main===module){
 (async()=>{
  const [action,consent,input,...rest]=process.argv.slice(2);
  if(consent!=="--autorizado"||!input||!["--inspect","--inspect-url","--download"].includes(action))throw Error("Argumentos invalidos");
  const job=action==="--inspect-url"?parseJob(JSON.stringify({schema:"bv-hls-job/1",url:input,format:"mp4",quality:"best"})):await readJob(input);
  if(action==="--download"){
   if(rest.length<1||rest.length>2)throw Error("Destino invalido");
   const controller=new AbortController(),stop=()=>controller.abort();process.once("SIGINT",stop);
   let r;
   try{r=await executeJob(job,rest[0],{authorized:true,quality:rest[1]||"best",signal:controller.signal,progress:p=>console.log(p.phase==="convert"?"Convertendo MP4...":p.current+"/"+p.total+" segmentos; "+p.bytes+" bytes")});}
   finally{process.removeListener("SIGINT",stop);}
   console.log(JSON.stringify(r));if(r.status!=="complete")process.exitCode=1;
  }else{if(rest.length)throw Error("Argumentos invalidos");console.log(JSON.stringify(await catalog(job,{authorized:true})));}
 })().catch(()=>{console.error("Tarefa ou playlist nao suportada; confira a origem autorizada e o formato.");process.exitCode=1;});
}

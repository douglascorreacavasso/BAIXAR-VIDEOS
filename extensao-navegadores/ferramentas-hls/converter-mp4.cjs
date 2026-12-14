"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{randomUUID}=require("node:crypto"),{spawn}=require("node:child_process");
const {verifyLocal}=require("./verificar-ts.cjs");
function runTool(command,args,{signal}={}){
 return new Promise((resolve,reject)=>{
  let child;
  try{child=spawn(command,args,{shell:false,windowsHide:true,stdio:["ignore","ignore","ignore"],signal});}catch(e){reject(e);return;}
  child.once("error",reject);
  child.once("close",code=>code===0?resolve():reject(Error("Ferramenta local falhou: "+command)));
 });
}
function conversionArgs(input,temporary){
 return ["-nostdin","-hide_banner","-loglevel","error","-n","-protocol_whitelist","file,pipe","-f","mpegts","-i",input,"-map","0:v:0","-map","0:a:0?","-c","copy","-movflags","+faststart","-f","mp4",temporary];
}
async function convertLocal(input,output,options={}){
 if(path.extname(input).toLowerCase()!==".ts"||path.extname(output).toLowerCase()!==".mp4")throw Error("Informe entrada TS e saida MP4 locais");
 input=path.resolve(input);output=path.resolve(output);
 options.signal?.throwIfAborted();
 const inputStat=await fs.lstat(input);if(!inputStat.isFile()||inputStat.isSymbolicLink())throw Error("Entrada deve ser arquivo regular");
 try{await fs.lstat(output);throw Error("Destino existente");}catch(e){if(e.code!=="ENOENT")throw e;}
 const source=await verifyLocal(input);
 if(source.status!=="ok")throw Error("Estrutura TS invalida");
 options.signal?.throwIfAborted();
 const dir=await fs.mkdtemp(path.join(path.dirname(output),".bv-convert-"));
 const temporary=path.join(dir,randomUUID()+".mp4");
 try{
  await (options.runner||runTool)("ffmpeg",conversionArgs(input,temporary),{signal:options.signal});
  options.signal?.throwIfAborted();
  const result=await fs.lstat(temporary);
  if(!result.isFile()||result.isSymbolicLink()||result.size<12)throw Error("MP4 vazio ou invalido");
  const h=await fs.open(temporary,"r+");
  try{const b=Buffer.alloc(12);const {bytesRead}=await h.read(b,0,12,0);if(bytesRead!==12||b.toString("ascii",4,8)!=="ftyp")throw Error("Cabecalho MP4 invalido");await h.sync();}finally{await h.close();}
  const after=await fs.lstat(input);
  if(inputStat.size!==after.size||inputStat.mtimeMs!==after.mtimeMs||inputStat.ctimeMs!==after.ctimeMs||inputStat.ino!==after.ino)throw Error("Entrada mudou durante a conversao");
  options.signal?.throwIfAborted();
  await fs.link(temporary,output);
  return {status:"complete",mode:"remux",sourceBytes:source.bytes,sourceSha256:source.sha256,outputBytes:result.size};
 }finally{await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});}
}
module.exports={convertLocal,conversionArgs};
if(require.main===module){
 const [input,output,...rest]=process.argv.slice(2);
 if(!input||!output||rest.length){console.error("Uso: node converter-mp4.cjs entrada.ts saida.mp4");process.exitCode=2;}
 else {const c=new AbortController();const stop=()=>c.abort();process.once("SIGINT",stop);
 convertLocal(input,output,{signal:c.signal}).then(r=>console.log(JSON.stringify(r,null,2))).catch(()=>{console.log(JSON.stringify({status:c.signal.aborted?"cancelled":"failed",message:"Confira FFmpeg, arquivo TS, codecs e destino."}));process.exitCode=c.signal.aborted?130:1;}).finally(()=>process.removeListener("SIGINT",stop));}
}

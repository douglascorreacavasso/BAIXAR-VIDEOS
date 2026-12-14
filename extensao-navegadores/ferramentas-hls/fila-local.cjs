"use strict";
const fs=require("node:fs/promises"),path=require("node:path");
const {verifyLocal}=require("./verificar-ts.cjs");
const {convertLocal}=require("./converter-mp4.cjs");
function planLocalQueue(names,mode){
 if(!["verify","convert"].includes(mode))throw Error("Modo invalido");
 if(!Array.isArray(names))throw Error("Lista invalida");
 return names.filter(x=>typeof x==="string"&&path.basename(x)===x&&x.toLowerCase().endsWith(".ts")).sort((a,b)=>a.localeCompare(b)).slice(0,100).map(name=>({name,output:mode==="convert"?name.slice(0,-3)+".mp4":null}));
}
async function runLocalQueue(folder,mode,options={}){
 const dir=await fs.realpath(folder);
 const entries=await fs.readdir(dir,{withFileTypes:true});
 const names=entries.filter(e=>e.isFile()&&!e.isSymbolicLink()).map(e=>e.name);
 const jobs=planLocalQueue(names,mode);
 const results=[];
 for(let i=0;i<jobs.length;i++){
  if(options.signal?.aborted)break;
  const job=jobs[i];let status="failed",detail=null;
  try{
   const input=path.join(dir,job.name);
   const st=await fs.lstat(input);
   if(!st.isFile()||st.isSymbolicLink())throw Error("Entrada invalida");
   if(mode==="verify"){
    detail=await (options.verify||verifyLocal)(input);
    status=detail.status==="ok"?"complete":"invalid";
   }else{
    const output=path.join(dir,job.output);
    let exists=false;
    try{await fs.lstat(output);exists=true;}catch(e){if(e.code!=="ENOENT")throw e;}
    if(exists)status="skipped-existing";
    else{
     detail=await (options.convert||convertLocal)(input,output,{signal:options.signal});
     status=detail.status==="complete"?"complete":"failed";
    }
   }
  }catch{status=options.signal?.aborted?"cancelled":"failed";}
  const result={index:i+1,name:job.name,status,detail};
  results.push(result);options.progress?.({index:i+1,total:jobs.length,status});
 }
 const totals={complete:0,invalid:0,failed:0,"skipped-existing":0,cancelled:0};
 for(const r of results)totals[r.status]++;
 return {status:options.signal?.aborted?"cancelled":totals.failed||totals.invalid?"partial":"complete",mode,total:jobs.length,processed:results.length,pending:jobs.length-results.length,limited:names.filter(n=>n.toLowerCase().endsWith(".ts")).length>100,totals,results};
}
module.exports={planLocalQueue,runLocalQueue};
if(require.main===module){
 const [mode,folder,...rest]=process.argv.slice(2);
 if(!["verify","convert"].includes(mode)||!folder||rest.length){console.error("Uso: node fila-local.cjs verify|convert PASTA");process.exitCode=2;}
 else{
  const controller=new AbortController();const stop=()=>controller.abort();process.once("SIGINT",stop);
  runLocalQueue(folder,mode,{signal:controller.signal,progress:p=>console.error(p.index+"/"+p.total+" "+p.status)})
   .then(r=>{console.log(JSON.stringify(r,null,2));if(r.status!=="complete")process.exitCode=r.status==="cancelled"?130:1;})
   .catch(()=>{console.log(JSON.stringify({status:"failed",message:"Confira a pasta e as dependencias."}));process.exitCode=1;})
   .finally(()=>process.removeListener("SIGINT",stop));
 }
}

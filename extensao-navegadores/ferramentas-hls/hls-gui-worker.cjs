"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{existsSync,appendFileSync}=require("node:fs");
const {readJob,catalog,executeJob}=require("./hls-job.cjs");
async function runGuiJob({mode,input,report,output,quality,authorized},deps={catalog,executeJob}){
 if(authorized!==true||!["catalog","download"].includes(mode)||!input||!report)throw Error("Invalid configuration");
 const controller=new AbortController(),cancel=path.join(report,"cancel.request");
 const poll=()=>{if(existsSync(cancel))controller.abort();};poll();
 const timer=setInterval(poll,200);
 let result;
 try{
  const job=await readJob(input);controller.signal.throwIfAborted();
  if(mode==="catalog"){
   const choices=await deps.catalog(job,{authorized:true,signal:controller.signal});
   controller.signal.throwIfAborted();
   await fs.writeFile(path.join(report,"task.json"),JSON.stringify(job),{flag:"wx"});
   result={status:"complete",...choices};
  }else{
   if(!output||!(quality==="best"||/^\d{1,5}$/.test(quality||"")))throw Error("Invalid output");
   result=await deps.executeJob(job,output,{authorized:true,quality,signal:controller.signal,progress:p=>{
    appendFileSync(path.join(report,"progress.jsonl"),JSON.stringify(p)+"\n",{encoding:"utf8"});poll();
   }});
  }
 }catch{result={status:controller.signal.aborted?"cancelled":"failed",message:"Confira a tarefa autorizada, a playlist, as dependencias e o destino."};}
 finally{clearInterval(timer);}
 await fs.writeFile(path.join(report,"resultado.tmp"),JSON.stringify(result),{flag:"wx"});
 await fs.rename(path.join(report,"resultado.tmp"),path.join(report,"resultado.json"));
 return result;
}
module.exports={runGuiJob};
if(require.main===module){
 runGuiJob({mode:process.env.BV_HLS_MODE,input:process.env.BV_HLS_INPUT,report:process.env.BV_HLS_REPORT,output:process.env.BV_HLS_OUTPUT,quality:process.env.BV_HLS_QUALITY,authorized:process.env.BV_HLS_CONSENT==="yes"}).then(r=>{process.exitCode=r.status==="complete"?0:r.status==="cancelled"?130:1}).catch(()=>{process.exitCode=1});
}

"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),{existsSync,appendFileSync}=require("node:fs");
const {runLocalQueue}=require("./fila-local.cjs");
async function guiWorker(folder,mode,reportDir){
 if(!folder||!reportDir||!["verify","convert"].includes(mode))throw Error("Configuracao invalida");
 const controller=new AbortController();
 const cancel=path.join(reportDir,"cancel.request"),progress=path.join(reportDir,"progress.jsonl"),result=path.join(reportDir,"resultado.json");
 const poll=()=>{if(existsSync(cancel))controller.abort();};
 poll();
 const timer=setInterval(poll,200);
 let report;
 try{
  report=await runLocalQueue(folder,mode,{signal:controller.signal,progress:p=>{
   appendFileSync(progress,JSON.stringify(p)+"\n",{encoding:"utf8"});poll();
  }});
 }catch{report={status:"failed",message:"Confira a pasta, dependencias e permissoes."};}
 finally{clearInterval(timer);}
 await fs.writeFile(result+".tmp",JSON.stringify(report,null,2),{flag:"wx"});
 await fs.rename(result+".tmp",result);
 return report;
}
module.exports={guiWorker};
if(require.main===module){
 guiWorker(process.env.BV_GUI_FOLDER,process.env.BV_GUI_MODE,process.env.BV_GUI_REPORT)
 .then(r=>{process.exitCode=r.status==="complete"?0:r.status==="cancelled"?130:1;})
 .catch(()=>{process.exitCode=1;});
}

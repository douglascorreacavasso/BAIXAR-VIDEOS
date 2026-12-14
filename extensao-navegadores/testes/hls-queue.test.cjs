"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {planLocalQueue,runLocalQueue}=require("../ferramentas-hls/fila-local.cjs");
(async()=>{
 assert.equal(planLocalQueue(["a.ts","b.mp4","../bad.ts"],"verify").length,1);
 assert.equal(planLocalQueue(Array.from({length:101},(_,i)=>i+".ts"),"verify").length,100);
 assert.throws(()=>planLocalQueue([],"unknown"));
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bv-queue-"));
 try{
  for(const name of ["a.ts","b.ts","c.ts","a.mp4"])await fs.writeFile(path.join(dir,name),"fixture");
  const seen=[];
  const r=await runLocalQueue(dir,"convert",{convert:async(input,out)=>{seen.push(path.basename(input));if(input.endsWith("b.ts"))throw Error("simulated");await fs.writeFile(out,"new");return {status:"complete"};}});
  assert.equal(r.status,"partial");assert.equal(r.totals.complete,1);assert.equal(r.totals.failed,1);assert.equal(r.totals["skipped-existing"],1);
  assert.deepEqual(seen,["b.ts","c.ts"]);assert.equal(await fs.readFile(path.join(dir,"a.mp4"),"utf8"),"fixture");
  const c=new AbortController();
  const cancelled=await runLocalQueue(dir,"verify",{signal:c.signal,verify:async()=>{c.abort();return {status:"ok"};}});
  assert.equal(cancelled.status,"cancelled");assert.equal(cancelled.pending,2);
  console.log("Local queue: 11 checks passed");
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

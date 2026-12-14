"use strict";
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),assert=require("node:assert/strict");
const {runGuiJob}=require("../ferramentas-hls/hls-gui-worker.cjs");
(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"bv-hls-gui-"));
 try{
  const input=path.join(root,"job.json"),job={schema:"bv-hls-job/1",url:"https://example.test/master.m3u8",format:"mp4",quality:"best"};
  await fs.writeFile(input,JSON.stringify(job));
  const folder=async n=>{const d=path.join(root,n);await fs.mkdir(d);return d};
  let calls=0;
  const deps={catalog:async(j,o)=>{calls++;assert.deepEqual(j,job);assert.ok(o.authorized);return {type:"master",qualities:[{width:1280,height:720,bandwidth:1}]}},executeJob:async(j,out,o)=>{calls++;assert.deepEqual(j,job);assert.equal(o.quality,"720");o.progress({current:1,total:2,bytes:564});return {status:"complete",format:"mp4"}}};
  const cat=await folder("catalog");
  await assert.rejects(runGuiJob({mode:"catalog",input,report:cat,authorized:false},deps));
  const r=await runGuiJob({mode:"catalog",input,report:cat,authorized:true},deps);
  assert.equal(r.status,"complete");assert.equal(r.qualities[0].height,720);
  const snapshot=path.join(cat,"task.json");assert.deepEqual(JSON.parse(await fs.readFile(snapshot,"utf8")),job);
  await fs.writeFile(input,"invalid");
  const down=await folder("download");
  assert.equal((await runGuiJob({mode:"download",input:snapshot,report:down,output:path.join(root,"x.mp4"),quality:"720",authorized:true},deps)).status,"complete");
  assert.equal(JSON.parse((await fs.readFile(path.join(down,"progress.jsonl"),"utf8")).trim()).current,1);
  const stop=await folder("cancel");await fs.writeFile(path.join(stop,"cancel.request"),"cancel");
  assert.equal((await runGuiJob({mode:"catalog",input:snapshot,report:stop,authorized:true},deps)).status,"cancelled");
  const invalid=await folder("invalid");assert.equal((await runGuiJob({mode:"catalog",input,report:invalid,authorized:true},deps)).status,"failed");assert.equal(calls,2);
  console.log("HLS GUI worker checks passed");
 }finally{await fs.rm(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1});

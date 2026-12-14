"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {guiWorker}=require("../ferramentas-hls/fila-gui.cjs");
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bv-gui-"));
 try{
  const media=path.join(dir,"media"),report=path.join(dir,"report"),cancelled=path.join(dir,"cancelled");
  for(const p of [media,report,cancelled])await fs.mkdir(p);
  const ts=Buffer.alloc(564);ts[0]=ts[188]=ts[376]=0x47;
  await fs.writeFile(path.join(media,"a.ts"),ts);
  await fs.writeFile(path.join(media,"b.ts"),Buffer.alloc(5));
  const r=await guiWorker(media,"verify",report);
  assert.equal(r.status,"partial");assert.equal(r.totals.complete,1);assert.equal(r.totals.invalid,1);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(report,"resultado.json"),"utf8")),r);
  assert.equal((await fs.readFile(path.join(report,"progress.jsonl"),"utf8")).trim().split("\n").length,2);
  assert.deepEqual((await fs.readdir(report)).sort(),["progress.jsonl","resultado.json"]);
  await fs.writeFile(path.join(cancelled,"cancel.request"),"cancel");
  const c=await guiWorker(media,"verify",cancelled);
  assert.equal(c.status,"cancelled");assert.equal(c.processed,0);assert.equal(c.pending,2);
  console.log("GUI worker: 9 assertions passed");
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

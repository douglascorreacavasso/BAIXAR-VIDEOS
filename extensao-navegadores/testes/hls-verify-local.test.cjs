"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),{createHash}=require("node:crypto");
const {verifyLocal,checkPackets}=require("../ferramentas-hls/verificar-ts.cjs");
(async()=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),"bv-verify-"));
 try{
  const file=path.join(folder,"sample.ts");
  const sample=Buffer.alloc(188*2051);for(let i=0;i<sample.length;i+=188)sample[i]=0x47;
  const sha=createHash("sha256").update(sample).digest("hex");
  await fs.writeFile(file,sample);
  const ok=await verifyLocal(file,sha.toUpperCase());
  assert.equal(ok.status,"ok");assert.equal(ok.bytes,sample.length);assert.equal(ok.packets,2051);assert.equal(ok.hashMatch,true);assert.equal(ok.sha256,sha);
  assert.equal((await verifyLocal(file)).hashMatch,null);
  assert.equal((await verifyLocal(file,"0".repeat(64))).status,"invalid");
  await assert.rejects(verifyLocal(file,"not-a-hash"));
  await fs.writeFile(file,sample.subarray(0,sample.length-1));
  assert.equal((await verifyLocal(file)).structureOk,false);
  sample[188*1025+3]=0x80;await fs.writeFile(file,sample);
  assert.equal((await verifyLocal(file)).structureOk,false);
  await fs.writeFile(file,Buffer.alloc(0));assert.equal((await verifyLocal(file)).status,"invalid");
  assert.equal(checkPackets(Buffer.alloc(187),187),false);
  await assert.rejects(verifyLocal(path.join(folder,"sample.mp4")));
  console.log("Local TS integrity: 13 checks passed");
 }finally{await fs.rm(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

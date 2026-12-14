"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {convertLocal,conversionArgs}=require("../ferramentas-hls/converter-mp4.cjs");
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bv-convert-test-"));
 try{
  const input=path.join(dir,"video.ts"),out=path.join(dir,"video.mp4");
  const ts=Buffer.alloc(564);for(let i=0;i<ts.length;i+=188)ts[i]=0x47;
  await fs.writeFile(input,ts);
  const mp4=Buffer.from("00000018667479706d70343200000000","hex");
  let called=0;
  const runner=async(cmd,args)=>{called++;assert.equal(cmd,"ffmpeg");assert.ok(args.includes("file,pipe"));assert.ok(args.includes("copy"));assert.equal(require("node:fs").existsSync(out),false);await fs.writeFile(args.at(-1),mp4);};
  const ok=await convertLocal(input,out,{runner});
  assert.equal(ok.status,"complete");assert.equal(ok.outputBytes,mp4.length);
  assert.deepEqual(await fs.readFile(out),mp4);assert.deepEqual(await fs.readFile(input),ts);
  await assert.rejects(convertLocal(input,out,{runner}));assert.equal(called,1);
  const bad=path.join(dir,"bad.mp4");
  await assert.rejects(convertLocal(input,bad,{runner:async(cmd,args)=>{await fs.writeFile(args.at(-1),Buffer.alloc(20));}}));
  await assert.rejects(fs.stat(bad));
  await assert.rejects(convertLocal(input,bad,{runner:async()=>{throw Error("failure");}}));
  assert.deepEqual((await fs.readdir(dir)).sort(),["video.mp4","video.ts"]);
  assert.equal(conversionArgs(input,bad).at(-1),bad);
  const c=new AbortController();c.abort();
  await assert.rejects(convertLocal(input,bad,{signal:c.signal,runner}));
  console.log("Local MP4 publication and original preservation passed (simulated encoder)");
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

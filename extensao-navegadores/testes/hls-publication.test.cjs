"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),http=require("node:http"),{createHash}=require("node:crypto");
const {assemble}=require("../ferramentas-hls/hls-vod.cjs");
const ts=Buffer.alloc(564);for(let i=0;i<ts.length;i+=188)ts[i]=0x47;
const playlist="#EXTM3U\n#EXTINF:2,\na.ts\n#EXTINF:2,\nb.ts\n#EXT-X-ENDLIST\n";
let requests=0;
const server=http.createServer((req,res)=>{
 requests++;
 if(req.url==="/video.m3u8"){res.end(playlist);return;}
 if(req.url==="/redirect.m3u8"){res.writeHead(302,{Location:"/video.m3u8"});res.end();return;}
 if(req.url==="/a.ts"||req.url==="/b.ts"){res.end(ts);return;}
 res.writeHead(404);res.end();
});
(async()=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),"bv-publication-"));
 try{
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const base="http://127.0.0.1:"+server.address().port;
  const output=path.join(folder,"video.ts");
  const progress=[];
  const result=await assemble(base+"/video.m3u8",output,{authorized:true,progress:p=>{progress.push(p);assert.equal(require("node:fs").existsSync(output),false);}});
  assert.equal(result.sha256,createHash("sha256").update(await fs.readFile(output)).digest("hex"));
  assert.equal(result.bytes,1128);assert.equal(progress.length,2);assert.equal(requests,3);
  assert.deepEqual(await fs.readdir(folder),["video.ts"]);
  const race=path.join(folder,"race.ts");
  await assert.rejects(assemble(base+"/video.m3u8",race,{authorized:true,progress:p=>{if(p.current===p.total)require("node:fs").writeFileSync(race,"preserve");}}));
  assert.equal(await fs.readFile(race,"utf8"),"preserve");
  const cancelled=path.join(folder,"cancelled.ts"),controller=new AbortController();
  await assert.rejects(assemble(base+"/video.m3u8",cancelled,{authorized:true,signal:controller.signal,progress:()=>controller.abort()}));
  await assert.rejects(fs.stat(cancelled));
  const redirected=path.join(folder,"redirect.ts");
  await assert.rejects(assemble(base+"/redirect.m3u8",redirected,{authorized:true}));
  await assert.rejects(fs.stat(redirected));
  assert.deepEqual((await fs.readdir(folder)).sort(),["race.ts","video.ts"]);
  console.log("Local HTTP integration: atomic publication, digest, race, cancellation, redirects and cleanup passed");
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(()=>resolve()));await fs.rm(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

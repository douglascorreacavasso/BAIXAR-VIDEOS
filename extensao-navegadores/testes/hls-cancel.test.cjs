"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {assemble}=require("../ferramentas-hls/hls-vod.cjs");
const playlist="#EXTM3U\n#EXTINF:2,\na.ts\n#EXTINF:2,\nb.ts\n#EXT-X-ENDLIST\n";
const ts=Buffer.alloc(564);for(let i=0;i<ts.length;i+=188)ts[i]=0x47;
(async()=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),"bv-cancel-"));
 try{
  const dest=path.join(folder,"video.ts");let calls=0;
  const fetcher=async(url,opts)=>{calls++;assert.ok(opts.signal);return new Response(url.endsWith(".m3u8")?playlist:ts);};
  const pre=new AbortController();pre.abort();
  await assert.rejects(assemble("https://example.test/a.m3u8",dest,{authorized:true,signal:pre.signal,fetcher}));assert.equal(calls,0);
  const mid=new AbortController();
  await assert.rejects(assemble("https://example.test/a.m3u8",dest,{authorized:true,signal:mid.signal,fetcher,progress:()=>mid.abort()}));
  assert.equal(calls,2);await assert.rejects(fs.stat(dest));
  const result=await assemble("https://example.test/a.m3u8",dest,{authorized:true,fetcher});
  assert.equal(result.bytes,1128);assert.equal((await fs.stat(dest)).size,1128);
  console.log("HLS cancellation and cleanup passed");
 }finally{await fs.rm(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

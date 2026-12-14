"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),os=require("node:os");
const {parseMaster,chooseVariant,downloadMp4}=require("../ferramentas-hls/baixar-mp4.cjs");
const base="https://example.test/master.m3u8";
const master="#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=400000,RESOLUTION=640x360,CODECS=\"avc1.42E01E,mp4a.40.2\"\nlow.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1500000,RESOLUTION=1280x720\nhigh.m3u8\n";
const vod="#EXTM3U\n#EXTINF:2,\na.ts\n#EXT-X-ENDLIST\n";
const ts=Buffer.alloc(564);for(let i=0;i<ts.length;i+=188)ts[i]=0x47;
const mp4=Buffer.from("00000018667479706d70343200000000","hex");
(async()=>{
 const variants=parseMaster(master,base);
 assert.equal(chooseVariant(variants).height,720);
 assert.equal(chooseVariant(variants,"360").height,360);
 assert.throws(()=>chooseVariant(variants,"1080"));
 assert.equal(parseMaster(vod,base),null);
 for(const bad of [master.replace("low.m3u8","https://other.test/low.m3u8"),master.replace("low.m3u8","low.m3u8?token=a"),master.replace("BANDWIDTH=400000","AUDIO=\"audio\",BANDWIDTH=400000"),master+"#EXT-X-SESSION-KEY:METHOD=AES-128\n"])assert.throws(()=>parseMaster(bad,base));
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bv-mp4-pipeline-"));
 try{
  const fetcher=async(url)=>new Response(url===base?master:url.endsWith(".m3u8")?vod:ts);
  const opts={authorized:true,fetcher,preflight:async()=>{},runner:async(cmd,args)=>fs.writeFile(args.at(-1),mp4)};
  const result=await downloadMp4(base,path.join(dir,"ok.mp4"),opts);
  assert.equal(result.status,"complete");assert.equal(result.quality.height,720);assert.equal(result.tsRetained,false);
  assert.deepEqual(await fs.readFile(path.join(dir,"ok.mp4")),mp4);await assert.rejects(fs.stat(path.join(dir,"ok.ts")));
  const failed=await downloadMp4(base,path.join(dir,"failed.mp4"),{...opts,quality:"360",runner:async()=>{throw Error("simulated");}});
  assert.equal(failed.status,"conversion-failed");assert.equal(failed.tsRetained,true);
  assert.deepEqual(await fs.readFile(path.join(dir,"failed.ts")),ts);await assert.rejects(fs.stat(path.join(dir,"failed.mp4")));
  await assert.rejects(downloadMp4(base,path.join(dir,"no.mp4"),{...opts,authorized:false}));
  console.log("HLS to MP4 pipeline and master selection passed (simulated encoder)");
 }finally{await fs.rm(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

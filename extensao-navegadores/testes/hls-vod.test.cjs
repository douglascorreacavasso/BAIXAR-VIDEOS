"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {parseVod,isTransportStream,validateUrl,assemble}=require("../ferramentas-hls/hls-vod.cjs");
const text="#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:5\n#EXTINF:5,\na.ts\n#EXTINF:4,\nb.ts\n#EXT-X-ENDLIST\n";
(async()=>{
 assert.deepEqual(parseVod(text),{segments:["a.ts","b.ts"],duration:9});
 for(const bad of [text.replace("#EXT-X-ENDLIST",""),text.replace("#EXTINF:5,","#EXT-X-KEY:METHOD=AES-128,URI=\"key\"\n#EXTINF:5,"),text.replace("a.ts","a.ts?token=x"),text.replace("a.ts","a.m4s"),text.replace("#EXTINF:5,","#EXT-X-BYTERANGE:10@0\n#EXTINF:5,"),text.replace("#EXTINF:5,","#EXT-X-STREAM-INF:BANDWIDTH=100"),text.replace("a.ts","//other.test/a.ts")])assert.throws(()=>parseVod(bad));
 const ts=Buffer.alloc(564);for(let i=0;i<ts.length;i+=188)ts[i]=0x47;
 assert.equal(isTransportStream(ts),true);assert.equal(isTransportStream(Buffer.alloc(564)),false);assert.equal(isTransportStream(Buffer.alloc(187)),false);
 const encrypted=Buffer.from(ts);encrypted[3]=0x80;assert.equal(isTransportStream(encrypted),false);
 assert.throws(()=>validateUrl("https://example.test/a.ts?x=y"));assert.throws(()=>validateUrl("https://other.test/a.ts","https://example.test/index.m3u8"));
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),"bv-hls-"));
 const output=path.join(folder,"ok.ts"),badout=path.join(folder,"bad.ts");
 const requests=[];
 const fetcher=async(url,opts)=>{requests.push(url);assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");return new Response(url.endsWith(".m3u8")?text:ts);};
 try{
  await assert.rejects(assemble("https://example.test/index.m3u8",output,{fetcher}));assert.equal(requests.length,0);
  const result=await assemble("https://example.test/index.m3u8",output,{authorized:true,fetcher});
  assert.deepEqual(result,{segments:2,duration:9,bytes:1128,sha256:require("node:crypto").createHash("sha256").update(Buffer.concat([ts,ts])).digest("hex")});assert.deepEqual(await fs.readFile(output),Buffer.concat([ts,ts]));
  await assert.rejects(assemble("https://example.test/index.m3u8",output,{authorized:true,fetcher}));assert.equal((await fs.stat(output)).size,1128);
  await assert.rejects(assemble("https://example.test/index.m3u8",badout,{authorized:true,fetcher:async url=>new Response(url.endsWith(".m3u8")?text:Buffer.alloc(564))}));await assert.rejects(fs.stat(badout));
  console.log("HLS VOD: parser, protecao, integridade, montagem e limpeza aprovados");
 }finally{await fs.rm(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

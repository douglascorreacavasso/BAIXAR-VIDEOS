"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),os=require("node:os"),http=require("node:http"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const {downloadMp4}=require("../../ferramentas-hls/baixar-mp4.cjs");
const {readJob,catalog,executeJob}=require("../../ferramentas-hls/hls-job.cjs");
const evidence=path.resolve(process.argv[2]||"hls-real-evidence");
const results=[];
function ff(args){return execFileSync("ffmpeg",["-hide_banner","-loglevel","error","-nostdin",...args],{stdio:["ignore","pipe","pipe"],timeout:120000});}
function generate(folder,name,width,height,audio){
 const target=path.join(folder,name);
 const inputs=["-f","lavfi","-i","testsrc2=size="+width+"x"+height+":rate=24"];
 if(audio)inputs.push("-f","lavfi","-i","sine=frequency=440:sample_rate=44100");
 ff([...inputs,"-t","3","-threads","2","-c:v","libx264","-preset","ultrafast","-pix_fmt","yuv420p","-g","24","-keyint_min","24","-sc_threshold","0",...(audio?["-c:a","aac","-b:a","64k"]:["-an"]),"-f","hls","-hls_time","1","-hls_playlist_type","vod","-hls_flags","independent_segments","-hls_segment_filename",path.join(folder,name+"-%02d.ts"),target+".m3u8"]);
}
function inspect(file,width,height,audio){
 const p=JSON.parse(execFileSync("ffprobe",["-v","error","-show_streams","-show_format","-of","json",file],{encoding:"utf8",timeout:30000}));
 const v=p.streams.find(s=>s.codec_type==="video");
 assert.ok(v);assert.equal(v.width,width);assert.equal(v.height,height);assert.equal(v.codec_name,"h264");
 assert.equal(p.streams.some(s=>s.codec_type==="audio"),audio);
 assert.ok(Number(p.format.duration)>=2.8&&Number(p.format.duration)<=3.5);
 ff(["-xerror","-i",file,"-f","null","-"]);
 return {width:v.width,height:v.height,duration:Number(p.format.duration),audio,bytes:Number(p.format.size),decoded:true};
}
(async()=>{
 await fs.mkdir(evidence,{recursive:true});
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bv-real-")),media=path.join(dir,"media");
 await fs.mkdir(media);
 let server,playerServer;
 try{
  generate(media,"low",426,240,true);generate(media,"mid",640,360,true);generate(media,"high",1280,720,true);generate(media,"full",1920,1080,true);generate(media,"silent",640,360,false);
  const master="#EXTM3U\n#EXT-X-VERSION:3\n"+[[426,240,400000,"low"],[640,360,800000,"mid"],[1280,720,2500000,"high"],[1920,1080,5000000,"full"]].map(([w,h,b,n])=>"#EXT-X-STREAM-INF:BANDWIDTH="+b+",RESOLUTION="+w+"x"+h+"\n"+n+".m3u8\n").join("");
  await fs.writeFile(path.join(media,"master.m3u8"),master);
  const low=await fs.readFile(path.join(media,"low.m3u8"),"utf8");
  const first=low.split(/\r?\n/).find(s=>s.endsWith(".ts")&&!s.startsWith("#"));
  assert.ok(first);
  await fs.writeFile(path.join(media,"live.m3u8"),low.replace("#EXT-X-ENDLIST",""));
  await fs.writeFile(path.join(media,"key.m3u8"),low.replace("#EXTINF:","#EXT-X-KEY:METHOD=AES-128,URI=\"key.bin\"\n#EXTINF:"));
  await fs.writeFile(path.join(media,"missing.m3u8"),low.replace(first,"missing.ts"));
  await fs.writeFile(path.join(media,"corrupt.ts"),Buffer.alloc(564));
  await fs.writeFile(path.join(media,"corrupt.m3u8"),low.replace(first,"corrupt.ts"));
  await fs.writeFile(path.join(media,"query.m3u8"),low.replace(first,first+"?token=x"));
  await fs.writeFile(path.join(media,"cross.m3u8"),low.replace(first,"https://example.invalid/x.ts"));
  await fs.writeFile(path.join(media,"redirect.m3u8"),low.replace(first,"redirect.ts"));
  // Generate an actual fragmented-MP4 HLS playback fixture from our own H264 source.
  ff(["-i",path.join(media,"low.m3u8"),"-map","0:v:0","-c","copy","-f","hls","-hls_time","1","-hls_playlist_type","vod","-hls_segment_type","fmp4","-hls_fmp4_init_filename","fixture-init.mp4","-hls_segment_filename",path.join(media,"fixture-%02d.m4s"),path.join(media,"fixture.m3u8")]);
  playerServer=http.createServer(async(req,res)=>{
   try{
    if(req.url==="/embed.html"){
     res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
     res.end('<!doctype html><html><body style="margin:0;background:#111;color:white"><div id="host"></div><script src="/fixture-player.js"></script></body></html>');return;
    }
    if(req.url==="/fixture-player.js"){
     res.writeHead(200,{"Content-Type":"application/javascript"});
     res.end(await fs.readFile(path.join(__dirname,"fixture-player.js")));return;
    }
    if(!/^\/fixture(?:-[a-z0-9]+)?\.(m3u8|m4s|mp4)$/.test(req.url)){res.writeHead(404);res.end();return;}
    const body=await fs.readFile(path.join(media,req.url.slice(1)));
    res.writeHead(200,{"Content-Type":req.url.endsWith(".m3u8")?"application/vnd.apple.mpegurl":"video/mp4","Content-Length":body.length});res.end(body);
   }catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{playerServer.once("error",reject);playerServer.listen(0,"127.0.0.1",resolve);});
  const playerOrigin="http://127.0.0.1:"+playerServer.address().port;
  server=http.createServer(async(req,res)=>{
   try{
    if(["/embedded-offer.html","/embedded-playback.html"].includes(req.url)){
     res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});
     const offer=req.url==="/embedded-offer.html"?'<a download href="/master.m3u8">Authorized HLS download</a>':'';
     res.end('<!doctype html><html><title>Own embedded fixture</title><main><h1>Embedded HLS test</h1><iframe title="Video player" allow="autoplay; fullscreen" src="'+playerOrigin+'/embed.html" width="640" height="360"></iframe><p>'+offer+'</p><a download hidden href="/low.m3u8">Hidden test link</a><a href="/mid.m3u8">Playback reference</a></main></html>');return;
    }
    if(req.url==="/lesson.html"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end('<!doctype html><html><title>Authorized test lesson</title><main><h1>Own media fixture</h1><a id="offered" download href="/master.m3u8">Download HLS fixture</a><a href="/low.m3u8">Playback reference only</a></main></html>');return;}
    if(req.url==="/redirect.ts"){res.writeHead(302,{Location:"/"+first});res.end();return;}
    if(!/^\/[a-z0-9.-]+\.(m3u8|ts)$/.test(req.url)){res.writeHead(404);res.end();return;}
    const content=await fs.readFile(path.join(media,req.url.slice(1)));
    res.writeHead(200,{"Content-Type":req.url.endsWith(".ts")?"video/mp2t":"application/vnd.apple.mpegurl","Content-Length":content.length});
    res.end(content);
   }catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const base="http://127.0.0.1:"+server.address().port+"/";
  const positive=[["direct-240","low","best",426,240,true],["master-best","master","best",1920,1080,true],["master-720","master","720",1280,720,true],["master-360","master","360",640,360,true],["master-240","master","240",426,240,true],["video-only","silent","best",640,360,false]];
  for(const [name,source,quality,w,h,audio] of positive){
   const output=path.join(dir,name+".mp4");
   const r=await downloadMp4(base+source+".m3u8",output,{authorized:true,quality});
   assert.equal(r.status,"complete",name);assert.equal(r.tsRetained,false);
   const probe=inspect(output,w,h,audio);
   await fs.copyFile(output,path.join(evidence,name+".mp4"));
   results.push({name,expected:"MP4 decodable",status:"passed",...probe});console.log(name+" passed");
  }
  // Import a portable job and resolve the declared quality before invoking the real MP4 engine.
  const taskFile=path.join(dir,"BAIXAR-VIDEOS-HLS.json");
  const core=await fs.readFile(path.join(__dirname,"../../core.js"),"utf8");
  const {hlsExportJob}=new Function(core+"\nreturn {hlsExportJob};")();
  const offered=base+"master.m3u8";
  const task=hlsExportJob({playlists:[{url:offered}]},base+"lesson.html",offered,true);
  assert.ok(task);
  await fs.writeFile(taskFile,JSON.stringify(task));
  const job=await readJob(taskFile);
  const choices=await catalog(job,{authorized:true});
  assert.deepEqual(choices.qualities.map(q=>q.height),[1080,720,360,240]);
  const jobOutput=path.join(dir,"job-720.mp4");
  const jr=await executeJob(job,jobOutput,{authorized:true,quality:"720"});
  assert.equal(jr.status,"complete");
  const jobProbe=inspect(jobOutput,1280,720,true);
  await fs.copyFile(jobOutput,path.join(evidence,"job-720.mp4"));
  results.push({name:"job-720",expected:"import, catalog, MP4 decodable",status:"passed",...jobProbe});
  if(process.env.BV_BROWSER_TEST==="1"){
   const {browserHandoff}=require("./browser-handoff.cjs");
   const proof=await browserHandoff({base,dir,evidence,playerOrigin});
   const {runGuiJob}=require("../../ferramentas-hls/hls-gui-worker.cjs");
   const catDir=path.join(dir,"gui-catalog"),downDir=path.join(dir,"gui-download");
   await fs.mkdir(catDir);await fs.mkdir(downDir);
   const browserChoices=await runGuiJob({mode:"catalog",input:proof,report:catDir,authorized:true});
   assert.equal(browserChoices.status,"complete");
   assert.deepEqual(browserChoices.qualities.map(q=>q.height),[1080,720,360,240]);
   const output=path.join(dir,"browser-720.mp4");
   const result=await runGuiJob({mode:"download",input:path.join(catDir,"task.json"),report:downDir,output,quality:"720",authorized:true});
   const events=(await fs.readFile(path.join(downDir,"progress.jsonl"),"utf8")).trim().split("\n").map(JSON.parse);
   assert.ok(events.some(x=>x.current===x.total&&x.total>0));
   assert.ok(events.some(x=>x.phase==="convert"));
   await fs.copyFile(path.join(downDir,"progress.jsonl"),path.join(evidence,"browser-gui-progress.jsonl"));
   assert.equal(result.status,"complete");
   const verified=inspect(output,1280,720,true);
   await fs.copyFile(output,path.join(evidence,"browser-720.mp4"));
   results.push({name:"browser-720",expected:"real extension UI export, graphical worker catalog and transfer, decoded MP4",status:"passed",...verified});
   console.log("browser-720 passed");
  }
  const negatives=[["live","best"],["key","best"],["missing","best"],["corrupt","best"],["query","best"],["cross","best"],["redirect","best"],["master","999"]];
  for(const [source,quality] of negatives){
   const name="reject-"+source,output=path.join(dir,name+".mp4");
   await assert.rejects(downloadMp4(base+source+".m3u8",output,{authorized:true,quality}));
   await assert.rejects(fs.stat(output));await assert.rejects(fs.stat(output.slice(0,-4)+".ts"));
   results.push({name,expected:"rejected without output",status:"passed"});console.log(name+" passed");
  }
  await assert.rejects(downloadMp4(base+"low.m3u8",path.join(dir,"unauthorized.mp4"),{authorized:false}));
  results.push({name:"no-authorization",expected:"rejected",status:"passed"});
  const abort=new AbortController(),cancel=path.join(dir,"cancel.mp4");
  await assert.rejects(downloadMp4(base+"low.m3u8",cancel,{authorized:true,signal:abort.signal,progress:p=>{if(p.current===1)abort.abort();}}));
  await assert.rejects(fs.stat(cancel));await assert.rejects(fs.stat(cancel.slice(0,-4)+".ts"));
  results.push({name:"cancel",expected:"no partial output",status:"passed"});
  console.log(JSON.stringify({total:results.length,passed:results.length,failed:0}));
 }finally{
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  if(playerServer){playerServer.closeAllConnections();await new Promise(resolve=>playerServer.close(resolve));}
  await fs.writeFile(path.join(evidence,"results.json"),JSON.stringify(results,null,2));
  await fs.rm(dir,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});

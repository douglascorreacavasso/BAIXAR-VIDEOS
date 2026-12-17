/* Test-only, own media: fixed VOD HLS fragmented MP4 fixture. Not shipped in the extension. */
(async()=>{
 const host=document.getElementById("host"),root=host.attachShadow({mode:"open"});
 const video=document.createElement("video");
 video.muted=true;video.controls=true;video.playsInline=true;video.style.width="100%";video.style.maxHeight="340px";root.append(video);
 const source=new MediaSource();video.src=URL.createObjectURL(source);
 await new Promise(resolve=>source.addEventListener("sourceopen",resolve,{once:true}));
 const text=await (await fetch("/fixture.m3u8")).text();
 const init=/#EXT-X-MAP:URI="(fixture-init\.mp4)"/.exec(text)?.[1];
 const segments=text.split(/\r?\n/).filter(s=>/^fixture-\d+\.m4s$/.test(s));
 if(!init||!segments.length)throw Error("Invalid local test fixture");
 // ffmpeg's baseline-compatible H264 fixture. Select a supported codec description.
 const candidates=['video/mp4; codecs="avc1.42c01e"','video/mp4; codecs="avc1.42c015"','video/mp4; codecs="avc1.42e01e"','video/mp4; codecs="avc1.64001f"'];
 const mime=candidates.find(m=>MediaSource.isTypeSupported(m));if(!mime)throw Error("H264 MSE unavailable");
 const buf=source.addSourceBuffer(mime);
 for(const name of [init,...segments]){
  const bytes=await (await fetch("/"+name)).arrayBuffer();
  await new Promise((resolve,reject)=>{buf.addEventListener("updateend",resolve,{once:true});buf.addEventListener("error",reject,{once:true});buf.appendBuffer(bytes);});
 }
 source.endOfStream();video.loop=true;await video.play();document.body.dataset.ready="yes";
})().catch(e=>{document.body.dataset.error=String(e.message||e)});

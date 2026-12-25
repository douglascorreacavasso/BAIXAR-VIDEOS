"use strict";
/* BAIXAR VIDEOS · motor de streams (0.5.0).
   Comportamento estudado no Video Hunter 1.0 pelo RIP (dossiê rip-extension-dossier/1) e reimplementado
   com código próprio: reconhecer manifestos HLS/DASH vistos na rede, ler qualidades e diagnosticar.
   Regras deste projeto mantidas: nada é baixado automaticamente, sem chaves de criptografia, sem DRM.
   Funções puras: usadas no service worker (importScripts), no popup e nos testes (require). */
(function(root){
const MAX_TEXT=1024*1024;
function abs(u,base){try{return new URL(u,base).href;}catch{return null;}}
function manifestKind(url,contentType){
 const ct=String(contentType||"").toLowerCase().split(";")[0].trim();
 if(/mpegurl/.test(ct))return "hls";
 if(ct==="application/dash+xml")return "dash";
 let p="";try{p=new URL(url).pathname.toLowerCase();}catch{return null;}
 if(/\.m3u8$/.test(p))return "hls";
 if(/\.mpd$/.test(p))return "dash";
 return null;
}
function attrs(s){
 const o={};const re=/([A-Z0-9-]+)=("([^"]*)"|[^,]*)/g;let m;
 while((m=re.exec(s)))o[m[1]]=m[3]!==undefined?m[3]:m[2];
 return o;
}
function parseM3U8(text,base){
 const t=String(text||"");
 if(t.length>MAX_TEXT)throw Error("Playlist acima de 1 MiB");
 const lines=t.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(lines[0]!=="#EXTM3U")throw Error("Não é uma playlist HLS (#EXTM3U ausente)");
 const variants=[],audio=[],subs=[];let segments=0,duration=0,endlist=false,encryption="NONE",byterange=false,fmp4=false,pending=null,target=null,live=true,type=null;
 for(let i=1;i<lines.length;i++){
  const l=lines[i];
  if(l.startsWith("#EXT-X-STREAM-INF:")){pending=attrs(l.slice(18));continue;}
  if(l.startsWith("#EXT-X-MEDIA:")){const a=attrs(l.slice(13));const it={type:a.TYPE||"",name:a.NAME||"",language:a.LANGUAGE||"",url:a.URI?abs(a.URI,base):null};if(a.TYPE==="AUDIO")audio.push(it);else if(a.TYPE==="SUBTITLES")subs.push(it);continue;}
  if(l.startsWith("#EXTINF:")){segments++;const d=parseFloat(l.slice(8));if(Number.isFinite(d)&&d>0)duration+=d;continue;}
  if(l.startsWith("#EXT-X-KEY:")){const m=(attrs(l.slice(11)).METHOD||"NONE").toUpperCase();if(m!=="NONE")encryption=m;continue;}
  if(l.startsWith("#EXT-X-BYTERANGE"))byterange=true;
  if(l.startsWith("#EXT-X-MAP"))fmp4=true;
  if(l.startsWith("#EXT-X-TARGETDURATION:"))target=Number(l.slice(22));
  if(l.startsWith("#EXT-X-PLAYLIST-TYPE:")){type=l.slice(21).toUpperCase();if(type==="VOD")live=false;}
  if(l==="#EXT-X-ENDLIST"){endlist=true;live=false;}
  if(!l.startsWith("#")&&pending){
   const res=/^(\d+)x(\d+)$/.exec(pending.RESOLUTION||"");
   variants.push({url:abs(l,base),bandwidth:Number(pending.BANDWIDTH)||0,width:res?Number(res[1]):null,height:res?Number(res[2]):null,codecs:pending.CODECS||"",frameRate:pending["FRAME-RATE"]?Number(pending["FRAME-RATE"]):null,audio:pending.AUDIO||null});
   pending=null;
  }
 }
 if(variants.length){
  variants.sort((a,b)=>(b.height||0)-(a.height||0)||b.bandwidth-a.bandwidth);
  return {kind:"master",variants,audio,subtitles:subs};
 }
 return {kind:"media",segments,duration:Math.round(duration*10)/10,targetDuration:target,endlist,live,playlistType:type,encryption,byterange,fmp4};
}
function parseMPD(text){
 const t=String(text||"");
 if(t.length>MAX_TEXT)throw Error("Manifesto acima de 1 MiB");
 if(!/<MPD[\s>]/.test(t))throw Error("Não é um manifesto DASH (<MPD> ausente)");
 const get=(s,a)=>{const m=new RegExp("\\b"+a+"=\"([^\"]*)\"").exec(s);return m?m[1]:null;};
 const mpd=/<MPD\b[^>]*>/.exec(t)[0];
 const reps=[];
 for(const set of t.matchAll(/<AdaptationSet\b([^>]*)>([\s\S]*?)<\/AdaptationSet>/g)){
  const setMime=get(set[1],"mimeType")||get(set[1],"contentType")||"";
  for(const r of set[2].matchAll(/<Representation\b([^>]*)\/?>/g)){
   reps.push({id:get(r[1],"id"),bandwidth:Number(get(r[1],"bandwidth"))||0,width:Number(get(r[1],"width"))||null,height:Number(get(r[1],"height"))||null,
    mimeType:get(r[1],"mimeType")||setMime,codecs:get(r[1],"codecs")||get(set[1],"codecs")||""});
  }
 }
 reps.sort((a,b)=>(b.height||0)-(a.height||0)||b.bandwidth-a.bandwidth);
 return {kind:"dash",live:get(mpd,"type")==="dynamic",duration:get(mpd,"mediaPresentationDuration"),representations:reps,
  protected:/<ContentProtection\b/.test(t),segmentTemplate:/<SegmentTemplate\b/.test(t)};
}
/* O que a Central HLS local (ferramentas-hls/hls-vod.cjs) aceita hoje: playlist de mídia VOD, sem chave, sem byte-range, TS. */
function verdict(info){
 if(!info)return {ok:false,motivo:"sem dados"};
 if(info.kind==="dash")return info.protected?{ok:false,motivo:"DASH com DRM (ContentProtection): não suportado"}:{ok:false,motivo:"DASH: a Central HLS ainda não converte DASH"};
 if(info.kind==="master")return {ok:false,motivo:"playlist mestre: escolha uma qualidade",escolher:true};
 if(info.encryption!=="NONE")return {ok:false,motivo:"cifrado ("+info.encryption+"): não suportado"};
 if(info.live)return {ok:false,motivo:"ao vivo / sem #EXT-X-ENDLIST: não suportado"};
 if(info.byterange)return {ok:false,motivo:"segmentos por byte-range: não suportado"};
 if(info.fmp4)return {ok:false,motivo:"fMP4 (#EXT-X-MAP): não suportado"};
 if(!info.segments)return {ok:false,motivo:"playlist sem segmentos"};
 return {ok:true,motivo:"VOD claro em TS: a Central HLS aceita"};
}
function qualityLabel(v){
 const h=v.height?v.height+"p":"";const mb=v.bandwidth?(v.bandwidth/1e6).toFixed(v.bandwidth<1e6?2:1)+" Mb/s":"";
 return [h,mb,v.codecs].filter(Boolean).join(" · ")||"qualidade sem descrição";
}
function centralCommand(url){
 if(!/^https?:\/\//i.test(String(url||""))||/["\r\n]/.test(url))throw Error("URL inválida para a Central HLS");
 return 'node extensao-navegadores/ferramentas-hls/hls-vod.cjs --autorizado "'+url+'" video.ts';
}
function remember(list,entry,max){
 const l=Array.isArray(list)?list.filter(x=>x.url!==entry.url):[];
 l.unshift(entry);return l.slice(0,max||50);
}
/* 0.6.0 · modo caçador (estudo Video Hunter × BAIXAR VIDEOS feito pelo RIP).
   classifyResponse: decide pelo Content-Type OU pela extensão; aceita qualquer domínio e quadro (players em iframe/CDN).
   Segmentos (.ts/.m4s/.aac em sequência) não entram: só manifestos e arquivos de mídia inteiros. */
function classifyResponse(url,contentType,type){
 const k=manifestKind(url,contentType);if(k)return k;
 const ct=String(contentType||"").toLowerCase().split(";")[0].trim();
 let p="";try{p=new URL(url).pathname.toLowerCase();}catch{return null;}
 if(/\.(ts|m4s|m4f|aac|cmfv|cmfa|vtt|webvtt|key)$/.test(p)||/video\/mp2t|iso\.segment/.test(ct))return null;
 if(/(^|\/)(seg|segment|chunk|frag)[-_]?\d+/.test(p))return null;
 if(/^(video|audio)\//.test(ct)&&type!=="main_frame")return ct.startsWith("audio/")?"audio":"video";
 if(/\.(mp4|webm|mov|mkv|m4v)$/.test(p))return "video";
 return null;
}
/* Segmentos de uma playlist de mídia, para o baixador (sem chaves: playlist com #EXT-X-KEY é recusada). */
function mediaSegments(text,base){
 const t=String(text||"");if(t.length>MAX_TEXT)throw Error("Playlist acima de 1 MiB");
 const lines=t.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(lines[0]!=="#EXTM3U")throw Error("Não é uma playlist HLS");
 const segs=[];let dur=0,pend=null,map=null,key="NONE",byterange=false;
 for(const l of lines.slice(1)){
  if(l.startsWith("#EXT-X-STREAM-INF"))throw Error("Isto é a playlist mestre: escolha uma qualidade");
  if(l.startsWith("#EXT-X-KEY:")){const m=(attrs(l.slice(11)).METHOD||"NONE").toUpperCase();if(m!=="NONE")key=m;continue;}
  if(l.startsWith("#EXT-X-MAP:")){const a=attrs(l.slice(11));if(a.BYTERANGE)byterange=true;map=a.URI?abs(a.URI,base):null;continue;}
  if(l.startsWith("#EXT-X-BYTERANGE"))byterange=true;
  if(l.startsWith("#EXTINF:")){pend=parseFloat(l.slice(8))||0;continue;}
  if(!l.startsWith("#")&&pend!==null){const u=abs(l,base);if(u)segs.push(u);dur+=pend;pend=null;}
 }
 return {segments:segs,duration:Math.round(dur*10)/10,map,encryption:key,byterange,ext:map?"mp4":"ts"};
}
function estimateBytes(bandwidth,duration){const b=Number(bandwidth),d=Number(duration);return b>0&&d>0?Math.round(b*d/8):null;}
function formatBytes(n){if(!(n>0))return "";return n>=1073741824?(n/1073741824).toFixed(2)+" GB":(n/1048576).toFixed(1)+" MB";}
function safeName(s){return String(s||"video").replace(/[\\/:*?"<>|#%&{}$!'@+`=\u0000-\u001f]/g," ").replace(/\s+/g," ").trim().slice(0,90)||"video";}
const api={manifestKind,parseM3U8,parseMPD,verdict,qualityLabel,centralCommand,remember,MAX_TEXT,classifyResponse,mediaSegments,estimateBytes,formatBytes,safeName};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.BVStreams=api;
})(typeof globalThis!=="undefined"?globalThis:this);

"use strict";
/* 0.6.0 · modo caçador: o caso real que falhou (player Panda em iframe, CDN de outro domínio,
   playlist sem .m3u8 no nome) agora é gravado desde o carregamento; segmentos ficam de fora;
   o painel lista qualidades com tamanho; o baixador junta segmentos e recusa chaves. */
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const S=require(path.join(__dirname,"..","streams.js"));
let n=0,fail=0;const t=async(name,fn)=>{n++;try{if((await fn())!==true)throw Error("falso");}catch(e){fail++;console.log("FAIL "+name+" :: "+e.message);}};
const master=["#EXTM3U","#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1920x1080","1080p/video.m3u8","#EXT-X-STREAM-INF:BANDWIDTH=1200000,RESOLUTION=1280x720","720p/video.m3u8"].join("\n");
const media=q=>["#EXTM3U","#EXT-X-TARGETDURATION:10","#EXT-X-PLAYLIST-TYPE:VOD",...Array.from({length:15},(_,i)=>"#EXTINF:10.0,\nseg"+i+".ts"),"#EXT-X-ENDLIST"].join("\n");
const keyed=["#EXTM3U","#EXT-X-KEY:METHOD=AES-128,URI=\"k\"","#EXTINF:10,","a.ts","#EXT-X-ENDLIST"].join("\n");
(async()=>{
await t("Content-Type HLS sem .m3u8 no nome",async()=>S.classifyResponse("https://b-vz-123.tv.pandavideo.com.br/abc/playlist","application/x-mpegURL","xmlhttprequest")==="hls");
await t("segmento .ts ignorado",async()=>S.classifyResponse("https://cdn/x/seg12.ts","video/mp2t","xmlhttprequest")===null);
await t("segmento fMP4 ignorado",async()=>S.classifyResponse("https://cdn/x/chunk-3.m4s","video/iso.segment","xmlhttprequest")===null);
await t("mp4 inteiro aceito",async()=>S.classifyResponse("https://cdn/aula.mp4","video/mp4","media")==="video");
await t("página html não é mídia",async()=>S.classifyResponse("https://x/","text/html","main_frame")===null);
const ms=S.mediaSegments(media(),"https://cdn/1080p/video.m3u8");
await t("segmentos absolutos",async()=>ms.segments.length===15&&ms.segments[0]==="https://cdn/1080p/seg0.ts"&&ms.duration===150&&ms.ext==="ts");
await t("chave detectada",async()=>S.mediaSegments(keyed,"https://c/").encryption==="AES-128");
await t("fMP4 com MAP vira mp4",async()=>S.mediaSegments("#EXTM3U\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:4,\ns1.m4s\n#EXT-X-ENDLIST","https://c/v/").ext==="mp4");
await t("mestre recusada no baixador",async()=>{try{S.mediaSegments(master,"https://c/");return false;}catch(e){return /mestre/.test(e.message);}});
await t("tamanho estimado 3 Mb/s × 150 s",async()=>S.estimateBytes(3000000,150)===56250000&&S.formatBytes(56250000)==="53.6 MB");
await t("nome seguro",async()=>S.safeName('Aula: n8n/"pro"?')==="Aula n8n pro");
// ---- background: só o trecho do modo caçador, com API falsa
const bg=fs.readFileSync(path.join(__dirname,"..","background.js"),"utf8");
const trecho=bg.slice(bg.indexOf("// 0.6.0 · MODO CAÇADOR"));
function mundo(on){
 const store={},badge=[];const listeners={};
 const area=()=>({get:async k=>({[k]:store[k]}),set:async o=>Object.assign(store,o),remove:async k=>{delete store[k];}});
 const api={storage:{local:{get:async()=>({bvHunter:on}),set:async()=>{}},session:area(),onChanged:{addListener(){}}},
  webRequest:{onHeadersReceived:{hasListener:()=>false,addListener:(fn)=>{listeners.h=fn;}}},
  permissions:{onAdded:{addListener(){}},contains:async()=>true},tabs:{onRemoved:{addListener(){}}},
  action:{setBadgeText:async o=>badge.push(o)},runtime:{onMessage:{addListener(fn){listeners.m=fn;}},id:"x",getURL:p=>"chrome-extension://x/"+(p||"")}};
 vm.runInNewContext(trecho+";this.__chain=()=>huntChain;",Object.assign({api,BVStreams:S,globalThis:{BVStreams:S},Promise,Date,Number,String},{}),{});
 return {store,badge,listeners,api};
}
const H=(url,ct,extra)=>Object.assign({tabId:7,method:"GET",statusCode:200,type:"xmlhttprequest",frameId:3,url,responseHeaders:[{name:"Content-Type",value:ct}]},extra||{});
const espera=()=>new Promise(r=>setTimeout(r,30));
await t("caso Rocketseat: playlist do player em iframe/CDN gravada",async()=>{const w=mundo(true);w.listeners.h(H("https://b-vz-9.tv.pandavideo.com.br/v1/playlist.m3u8?token=1","application/vnd.apple.mpegurl"));w.listeners.h(H("https://b-vz-9.tv.pandavideo.com.br/v1/1080p/seg1.ts","video/mp2t"));await espera();const l=w.store["bvHunt:7"]||[];return l.length===1&&l[0].kind==="hls"&&w.badge.some(b=>b.text==="1");});
await t("modo caçador desligado não grava nada",async()=>{const w=mundo(false);w.listeners.h(H("https://cdn/p.m3u8","application/vnd.apple.mpegurl"));await espera();return !w.store["bvHunt:7"];});
await t("nova página limpa a lista da aba",async()=>{const w=mundo(true);w.listeners.h(H("https://cdn/p.m3u8","application/vnd.apple.mpegurl"));await espera();w.listeners.h(H("https://site/","text/html",{type:"main_frame",frameId:0}));await espera();return !w.store["bvHunt:7"];});
await t("arquivo de mídia pequeno (<300 KB) ignorado",async()=>{const w=mundo(true);w.listeners.h(H("https://cdn/a.mp4","video/mp4",{responseHeaders:[{name:"content-type",value:"video/mp4"},{name:"content-length",value:"1000"}]}));await espera();return !w.store["bvHunt:7"];});
await t("mensagem só de página da extensão",async()=>{const w=mundo(true);let r=null;const ok=w.listeners.m({type:"bvHuntList",tabId:7},{id:"x",url:"https://mal.com/"},v=>r=v);return ok===false&&r===null;});
// ---- popup: painel lista qualidades com tamanho
let JSDOM;try{({JSDOM}=require("jsdom"));}catch{}
if(JSDOM){
 await t("painel mostra 1080p e 720p com MB e botão Baixar",async()=>{
  const dom=new JSDOM('<section id="deskHeader"></section><div id="list"></div><p id="status"></p>',{runScripts:"outside-only"});const w=dom.window;
  const files={"https://cdn/master.m3u8":master,"https://cdn/1080p/video.m3u8":media(),"https://cdn/720p/video.m3u8":media()};
  w.fetch=async u=>({ok:!!files[u],status:files[u]?200:404,headers:{get:()=>null},text:async()=>files[u]});
  w.chrome={runtime:{sendMessage:async()=>({on:true,perm:true,items:[{url:"https://cdn/master.m3u8",kind:"hls"}]}),getURL:p=>"chrome-extension://x/"+p},tabs:{query:async()=>[{id:7,title:"Infraestrutura n8n profissional | Rocketseat",url:"https://ftr.rocketseat.com.br/aula"}],create(){}},permissions:{},storage:{local:{}},downloads:{}};
  w.BVStreams=S;w.eval(fs.readFileSync(path.join(__dirname,"..","hunter-ui.js"),"utf8"));
  await new Promise(r=>setTimeout(r,120));
  const txt=w.document.getElementById("hunterPanel").textContent;
  return /1080p · 53\.6 MB/.test(txt)&&/720p · 21\.5 MB/.test(txt)&&w.document.querySelectorAll(".hunterRow button").length===2&&/Infraestrutura n8n profissional/.test(txt);
 });
 await t("painel desligado oferece ativar",async()=>{
  const dom=new JSDOM('<section id="deskHeader"></section><div id="list"></div>',{runScripts:"outside-only"});const w=dom.window;
  w.chrome={runtime:{sendMessage:async()=>({on:false,perm:false,items:[]})},tabs:{query:async()=>[{id:1,url:"https://x/"}]}};w.BVStreams=S;
  w.eval(fs.readFileSync(path.join(__dirname,"..","hunter-ui.js"),"utf8"));await new Promise(r=>setTimeout(r,40));
  return /Ativar modo caçador/.test(w.document.getElementById("hunterPanel").textContent);
 });
}else console.log("(jsdom ausente: testes de tela pulados)");
console.log((n-fail)+"/"+n+" testes do modo caçador");process.exit(fail?1:0);
})();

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
// ---- background 0.6.1: trecho do modo caçador com API falsa; a playlist é lida NO SERVICE WORKER
const bg=fs.readFileSync(path.join(__dirname,"..","background.js"),"utf8");
const trecho=bg.slice(bg.indexOf("// 0.6.1 · MODO CAÇADOR"));
const files={"https://vz-1.b-cdn.net/abc/playlist.m3u8":master.replace("1080p/video.m3u8","1080p/video.m3u8"),"https://vz-1.b-cdn.net/abc/1080p/video.m3u8":media(),"https://vz-1.b-cdn.net/abc/720p/video.m3u8":media()};
function mundo(on,fetchFn){
 const store={},badge=[];const listeners={};
 const area=()=>({get:async k=>({[k]:store[k]}),set:async o=>Object.assign(store,JSON.parse(JSON.stringify(o))),remove:async k=>{delete store[k];}});
 const api={storage:{local:{get:async()=>(on===undefined?{}:{bvHunter:on}),set:async()=>{}},session:area(),onChanged:{addListener(){}}},
  webRequest:{onHeadersReceived:{hasListener:()=>false,addListener:(fn)=>{listeners.h=fn;}}},
  permissions:{onAdded:{addListener(){}},contains:async()=>true},tabs:{onRemoved:{addListener(){}}},
  action:{setBadgeText:async o=>badge.push(o)},runtime:{onMessage:{addListener(fn){listeners.m=fn;}},id:"x",getURL:p=>"chrome-extension://x/"+(p||"")}};
 const fetchPadrao=async u=>({ok:!!files[u],status:files[u]?200:404,headers:{get:()=>null},text:async()=>files[u]||""});
 vm.runInNewContext(trecho,{api,BVStreams:S,globalThis:{BVStreams:S},Promise,Date,Number,String,JSON,Object,Error,AbortController,fetch:fetchFn||fetchPadrao,setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,30)),clearTimeout},{});
 return {store,badge,listeners};
}
const H=(url,extra)=>Object.assign({tabId:7,method:"GET",statusCode:200,type:"other",frameId:274,initiator:"https://player-vz-1.tv.pandavideo.com.br",url,responseHeaders:[{name:"Content-Type",value:"application/vnd.apple.mpegurl"}]},extra||{});
const espera=(ms)=>new Promise(r=>setTimeout(r,ms||120));
await t("caso Rocketseat: já vem ligado (sem ativar nada) e lê as qualidades sozinho",async()=>{const w=mundo(undefined);w.listeners.h(H("https://vz-1.b-cdn.net/abc/playlist.m3u8"));w.listeners.h(H("https://vz-1.b-cdn.net/abc/720p/video.m3u8"));await espera();const l=w.store["bvHunt:7"]||[];const m=l.find(x=>x.url.endsWith("playlist.m3u8"));return m&&m.estado==="ok"&&m.qualidades.length===2&&m.qualidades[0].label==="1080p"&&m.qualidades[0].bytes===56250000&&l.find(x=>x.url.endsWith("720p/video.m3u8")).dentroDe===m.url&&w.badge.some(b=>b.text==="1");});
await t("segmento .ts não entra na lista",async()=>{const w=mundo(true);w.listeners.h(H("https://vz-1.b-cdn.net/abc/1080p/video1.ts",{responseHeaders:[{name:"content-type",value:"video/mp2t"}]}));await espera(40);return !w.store["bvHunt:7"];});
await t("servidor que não responde: vira erro com motivo, nunca fica 'lendo' para sempre",async()=>{const w=mundo(true,()=>new Promise(()=>{}));w.listeners.h(H("https://vz-1.b-cdn.net/abc/playlist.m3u8"));await espera(200);const e=(w.store["bvHunt:7"]||[])[0];return e&&e.estado==="erro"&&/sem resposta/.test(e.erro);});
await t("servidor recusa (403): erro aparece com o código",async()=>{const w=mundo(true,async()=>({ok:false,status:403,headers:{get:()=>null},text:async()=>""}));w.listeners.h(H("https://vz-1.b-cdn.net/abc/playlist.m3u8"));await espera();return /403/.test((w.store["bvHunt:7"]||[])[0].erro);});
await t("desligado de propósito não grava",async()=>{const w=mundo(false);w.listeners.h(H("https://vz-1.b-cdn.net/abc/playlist.m3u8"));await espera(40);return !w.store["bvHunt:7"];});
await t("nova página limpa a lista da aba",async()=>{const w=mundo(true);w.listeners.h(H("https://vz-1.b-cdn.net/abc/playlist.m3u8"));await espera();w.listeners.h(H("https://site/",{type:"main_frame",frameId:0,responseHeaders:[{name:"content-type",value:"text/html"}]}));await espera(40);return !w.store["bvHunt:7"];});
await t("mensagem só de página da extensão",async()=>{const w=mundo(true);let r=null;const ok=w.listeners.m({type:"bvHuntList",tabId:7},{id:"x",url:"https://mal.com/"},v=>r=v);return ok===false&&r===null;});
await t("manifest: rede e todos os sites desde a instalação (como o Video Hunter)",async()=>{const m=JSON.parse(fs.readFileSync(path.join(__dirname,"..","manifest.json"),"utf8").replace(/^\uFEFF/,""));return m.permissions.includes("webRequest")&&(m.host_permissions||[]).includes("<all_urls>");});
// ---- popup: só mostra o que o service worker leu
let JSDOM;try{({JSDOM}=require("jsdom"));}catch{}
const popup=async(items)=>{const dom=new JSDOM('<section id="deskHeader"></section><div id="list"></div><p id="status"></p>',{runScripts:"outside-only"});const w=dom.window;let pediu=false;
 w.fetch=async()=>{pediu=true;throw Error("popup não deve buscar");};
 w.chrome={runtime:{sendMessage:async()=>({on:true,perm:true,items}),getURL:p=>"chrome-extension://x/"+p},tabs:{query:async()=>[{id:7,title:"Infraestrutura n8n profissional | Rocketseat",url:"https://ftr.rocketseat.com.br/aula"}],create(){}},permissions:{},storage:{local:{}},downloads:{}};
 w.BVStreams=S;w.eval(fs.readFileSync(path.join(__dirname,"..","hunter-ui.js"),"utf8"));await new Promise(r=>setTimeout(r,60));return {txt:w.document.getElementById("hunterPanel").textContent,w,pediu};};
if(JSDOM){
 await t("painel mostra 1080p/720p com MB e Baixar, sem buscar nada no popup",async()=>{const r=await popup([{url:"https://vz-1.b-cdn.net/abc/playlist.m3u8",kind:"hls",estado:"ok",qualidades:[{label:"1080p",url:"u1",bytes:56250000,duration:150,ext:"ts"},{label:"720p",url:"u2",bytes:22500000,duration:150,ext:"ts"}]}]);return /1080p · 53\.6 MB/.test(r.txt)&&/720p · 21\.5 MB/.test(r.txt)&&r.w.document.querySelectorAll(".hunterRow button").length===2&&!r.pediu&&!/lendo/.test(r.txt);});
 await t("erro aparece com motivo e botão Tentar de novo",async()=>{const r=await popup([{url:"https://vz-1.b-cdn.net/abc/playlist.m3u8",kind:"hls",estado:"erro",erro:"servidor respondeu 403"}]);return /403/.test(r.txt)&&/Tentar de novo/.test(r.txt);});
 await t("cifrado mostra cadeado e não oferece Baixar",async()=>{const r=await popup([{url:"x",kind:"hls",estado:"ok",qualidades:[{label:"720p",url:"u",duration:100,cifrado:"AES-128"}]}]);return /🔒/.test(r.txt)&&!r.w.document.querySelector(".hunterRow button");});
}else console.log("(jsdom ausente: testes de tela pulados)");
console.log((n-fail)+"/"+n+" testes do modo caçador");process.exit(fail?1:0);
})();

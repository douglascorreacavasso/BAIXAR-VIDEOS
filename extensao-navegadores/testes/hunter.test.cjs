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
 // 0.6.2 · ações do Video Hunter em cada item + contador
 const comAcoes=async(items,extraHtml)=>{const dom=new JSDOM('<section id="deskHeader"></section><nav id="categories"><button data-kind="video">Vídeos 0</button></nav><div id="list">'+(extraHtml||"")+'</div><p id="status"></p>',{runScripts:"outside-only",url:"https://x/"});const w=dom.window;let renders=0;
  w.render=()=>{renders++;};w.HTMLMediaElement.prototype.play=function(){return Promise.resolve();};w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.canPlayType=()=>"";
  let copiado=null,abertos=[];Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async t=>{copiado=t;}}});
  w.chrome={runtime:{sendMessage:async()=>({on:true,perm:true,items}),getURL:p=>"chrome-extension://x/"+p},tabs:{query:async()=>[{id:7,title:"Aula X | Rocketseat",url:"https://ftr.rocketseat.com.br/aula"}],create:o=>abertos.push(o.url)},permissions:{},storage:{local:{}},downloads:{}};
  w.BVStreams=S;for(const f of ["vendor/qrcode.js","acoes.js","hunter-ui.js"])w.eval(fs.readFileSync(path.join(__dirname,"..",f),"utf8"));
  await new Promise(r=>setTimeout(r,80));return {w,get copiado(){return copiado;},abertos,get renders(){return renders;}};};
 const itens=[{url:"https://vz-1.b-cdn.net/abc/playlist.m3u8",kind:"hls",estado:"ok",qualidades:[{label:"1080p",url:"https://vz-1.b-cdn.net/abc/1080p/video.m3u8",bytes:58217772,duration:435,ext:"ts"},{label:"720p",url:"https://vz-1.b-cdn.net/abc/720p/video.m3u8",bytes:40963508,duration:435,ext:"ts"}]}];
 await t("contador de vídeos sobe com o que a rede achou (antes ficava 0)",async()=>{const r=await comAcoes(itens);return r.w.BVHuntVideos===1&&r.renders>=1;});
 await t("cada qualidade tem Reproduzir, Link de cópia, Mostrar QR, Abrir, TV e Baixar",async()=>{const r=await comAcoes(itens);const linha=r.w.document.querySelector(".hunterRow");const t2=[...linha.querySelectorAll("button")].map(b=>b.title||b.textContent);return ["Reproduzir","Link de cópia","Mostrar QR","Abrir","Reproduzir na sua TV"].every(x=>t2.includes(x))&&t2.some(x=>/Baixar/.test(x));});
 await t("Link de cópia copia o endereço e avisa",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Link de cópia"]').click();await new Promise(x=>setTimeout(x,20));return r.copiado==="https://vz-1.b-cdn.net/abc/1080p/video.m3u8"&&/Link copiado/.test(r.w.document.getElementById("bvToast").textContent);});
 await t("Mostrar QR desenha um código QR de verdade",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Mostrar QR"]').click();const svg=r.w.document.querySelector("#bvModal svg path");return !!svg&&svg.getAttribute("d").length>500&&/Código QR/.test(r.w.document.getElementById("bvModal").textContent);});
 await t("Reproduzir abre o reprodutor 1/2 e o ⏩ vai para 2/2",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Reproduzir"]').click();const m=r.w.document.getElementById("bvModal");const a=/Reprodutor: 1\/2/.test(m.textContent)&&/1080p · 55\.5 MB/.test(m.textContent);m.querySelector('[title="Avançar"]').click();return a&&/Reprodutor: 2\/2/.test(m.textContent)&&/720p/.test(m.textContent)&&!!m.querySelector("video");});
 await t("Abrir de HLS abre o reprodutor em aba própria",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Abrir"]').click();return r.abertos.some(u=>u.startsWith("chrome-extension://x/player.html?u="));});
 await t("TV sem suporte avisa com honestidade (não finge)",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Reproduzir na sua TV"]').click();await new Promise(x=>setTimeout(x,30));return /TV: /.test(r.w.document.getElementById("bvToast").textContent);});
 await t("equivalente nos outros itens da lista (imagens/docs): mesma barra de ações",async()=>{const r=await comAcoes([],'<article class="card"><input data-item-key="https://site/foto.jpg"><div><strong>foto.jpg</strong></div></article>');const b=r.w.document.querySelector("article.card .bvAcoes");return !!b&&[...b.querySelectorAll("button")].some(x=>x.title==="Mostrar QR")&&!b.querySelector('[title="Reproduzir na sua TV"]');});
 // 0.6.3 · controles do reprodutor achados pela visão do RIP no Video Hunter
 await t("reprodutor tem Tocar/Pausar, Mudo, Volume, tempo, barra de progresso, velocidade e tela cheia (sem controles nativos)",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Reproduzir"]').click();const m=r.w.document.getElementById("bvModal");const tit=[...m.querySelectorAll("[title]")].map(b=>b.title);const v=m.querySelector("video");
  return ["Mudo","Volume","Barra de progresso","Velocidade","Tela cheia","Voltar 10 segundos","Pular 10 segundos"].every(x=>tit.includes(x))&&tit.some(x=>x==="Tocar"||x==="Pausar")&&/\d+:\d\d \/ \d+:\d\d/.test(m.querySelector(".bvCtlTempo").textContent)&&v.controls===false;});
 await t("botão pausar pausa e vira Tocar; mudo liga o mudo; volume desliga o mudo",async()=>{const r=await comAcoes(itens);r.w.document.querySelector('[title="Reproduzir"]').click();const m=r.w.document.getElementById("bvModal"),v=m.querySelector("video");let pausado=false;
  Object.defineProperty(v,"paused",{get:()=>pausado,configurable:true});v.play=()=>{pausado=false;v.dispatchEvent(new r.w.Event("play"));return Promise.resolve();};v.pause=()=>{pausado=true;v.dispatchEvent(new r.w.Event("pause"));};
  m.querySelector(".bvCtlTocar").click();const a=pausado===true&&m.querySelector(".bvCtlTocar").title==="Tocar";m.querySelector('[aria-label="Mudo"]').click();const b=v.muted===true;const vol=m.querySelector(".bvCtlVol");vol.value="0.5";vol.dispatchEvent(new r.w.Event("input"));return a&&b&&v.muted===false&&Math.abs(v.volume-0.5)<1e-6;});
 await t("tempo formatado como no Video Hunter (0:02, 1:05:09)",async()=>{const r=await comAcoes(itens);return r.w.BVAcoes.fmt(2.9)==="0:02"&&r.w.BVAcoes.fmt(3909)==="1:05:09";});
}else console.log("(jsdom ausente: testes de tela pulados)");
console.log((n-fail)+"/"+n+" testes do modo caçador");process.exit(fail?1:0);
})();

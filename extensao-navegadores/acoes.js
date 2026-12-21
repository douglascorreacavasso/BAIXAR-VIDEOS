"use strict";
/* BAIXAR VIDEOS 0.6.2 · ações de cada item (as mesmas do Video Hunter, mimetizadas pelo RIP):
   ▶ Reproduzir (reprodutor com anterior/próximo, HLS via hls.js) · 🔗 Copiar link · ▦ Mostrar QR · ↗ Abrir · 📺 Reproduzir na TV · ↓ Baixar.
   Vale para os vídeos achados na rede e para todos os outros itens da lista (imagens, áudios, docs). */
(function(root){
const api=root.browser||root.chrome;
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
function aviso(t){let a=document.getElementById("bvToast");if(!a){a=el("div",undefined,"bvToast");a.id="bvToast";document.body.append(a);}a.textContent=t;a.classList.add("on");clearTimeout(a._t);a._t=setTimeout(()=>a.classList.remove("on"),1800);}
async function copiar(url){try{await navigator.clipboard.writeText(url);aviso("Link copiado");}catch{aviso("Não deu para copiar: "+url);}}
function abrir(url){if(api?.tabs?.create)api.tabs.create({url});else window.open(url,"_blank","noopener");}
function modal(titulo){
 fecharModal();const fundo=el("div",undefined,"bvModal");fundo.id="bvModal";const caixa=el("div",undefined,"bvModalCaixa");
 const topo=el("div",undefined,"bvModalTopo"),h=el("strong",titulo),x=el("button","✕","icon");x.title="Fechar";x.onclick=fecharModal;topo.append(h,x);
 caixa.append(topo);fundo.append(caixa);fundo.onclick=e=>{if(e.target===fundo)fecharModal();};document.body.append(fundo);return {caixa,h};
}
function fecharModal(){const m=document.getElementById("bvModal");if(m){m.querySelectorAll("video").forEach(v=>{try{v.pause();}catch{}if(v._hls)v._hls.destroy();});m.remove();}}
function svgQR(texto){
 if(typeof root.qrcode!=="function")throw Error("gerador de QR ausente");
 const q=root.qrcode(0,"M");q.addData(texto);q.make();const n=q.getModuleCount(),t=6,m=4,tam=(n+m*2)*t;
 const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 "+tam+" "+tam);svg.setAttribute("width","220");svg.setAttribute("height","220");
 const bg=document.createElementNS(ns,"rect");bg.setAttribute("width",tam);bg.setAttribute("height",tam);bg.setAttribute("fill","#fff");svg.append(bg);
 let d="";for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))d+="M"+((c+m)*t)+" "+((r+m)*t)+"h"+t+"v"+t+"h-"+t+"z";
 const p=document.createElementNS(ns,"path");p.setAttribute("d",d);p.setAttribute("fill","#000");svg.append(p);return svg;
}
function qr(url,titulo){
 const {caixa}=modal("Código QR");
 try{caixa.append(svgQR(url));}catch(e){caixa.append(el("p","QR indisponível: "+e.message));}
 caixa.append(el("p","Aponte a câmera do celular para abrir "+(titulo?"\""+titulo+"\"":"este link")+" no telefone.","bvModalTexto"));
 const c=el("button","Copiar link");c.onclick=()=>copiar(url);caixa.append(c);
}
/* 📺 TV: Remote Playback API (Chromecast/AirPlay quando o navegador tem). O Opera não traz Chromecast: avisa com honestidade. */
async function tv(url){
 const v=document.createElement("video");v.src=url;v.muted=true;v.style.display="none";document.body.append(v);
 try{
  if(!v.remote||typeof v.remote.prompt!=="function")throw Error("este navegador não transmite para TV (sem Chromecast/AirPlay). Use o QR code para abrir no celular ou na TV.");
  await v.remote.prompt();aviso("Transmitindo para a TV");
 }catch(e){aviso("TV: "+String(e.message||e).replace(/^NotFoundError: /,"nenhum dispositivo encontrado. "));}
 finally{setTimeout(()=>v.remove(),60000);}
}
/* ▶ reprodutor: lista [{titulo,url,rotulo,info,ehHls,baixar()}], começa em i */
function tocar(video,item){
 if(video._hls){video._hls.destroy();video._hls=null;}
 const hls=item.ehHls||/\.m3u8(\?|$)/i.test(item.url);
 if(hls&&!video.canPlayType("application/vnd.apple.mpegurl")&&root.Hls&&root.Hls.isSupported()){const h=new root.Hls({enableWorker:false});h.loadSource(item.url);h.attachMedia(video);video._hls=h;h.on(root.Hls.Events.ERROR,(_,d)=>{if(d.fatal)aviso("Reprodutor: "+d.details);});}
 else video.src=item.url;
 video.play().catch(()=>{});
}
function reproduzir(lista,i){
 if(!lista.length)return;let atual=Math.max(0,Math.min(i||0,lista.length-1));
 const {caixa,h}=modal("Reprodutor: 1/"+lista.length);caixa.classList.add("bvPlayer");
 const video=el("video");video.controls=true;video.playsInline=true;
 const nav=el("div",undefined,"bvPlayerNav"),ant=el("button","⏪","icon"),prox=el("button","⏩","icon"),meio=el("div",undefined,"bvPlayerMeio"),tit=el("strong"),inf=el("small");
 ant.title="Anterior";prox.title="Avançar";meio.append(tit,inf);nav.append(ant,meio,prox);
 const acoes=el("div",undefined,"row bvPlayerAcoes"),ab=el("button","Abrir"),bx=el("button","↓ Baixar","primary");acoes.append(ab,bx);
 caixa.append(video,nav,acoes);
 const mostra=()=>{const it=lista[atual];h.textContent="Reprodutor: "+(atual+1)+"/"+lista.length;tit.textContent=it.titulo;tit.title=it.titulo;inf.textContent=it.info||"";bx.hidden=!it.baixar;tocar(video,it);};
 ant.onclick=()=>{atual=(atual-1+lista.length)%lista.length;mostra();};prox.onclick=()=>{atual=(atual+1)%lista.length;mostra();};
 ab.onclick=()=>{const it=lista[atual];abrir(it.ehHls?api.runtime.getURL("player.html")+"?u="+encodeURIComponent(it.url)+"&t="+encodeURIComponent(it.titulo):it.url);};
 bx.onclick=()=>{const it=lista[atual];if(it.baixar)it.baixar();};
 mostra();
}
/* barra de ações pronta para uma linha */
function barra(item,opcoes={}){
 const b=el("div",undefined,"bvAcoes");
 const bt=(txt,titulo,fn)=>{const x=el("button",txt,"bvAcao");x.title=titulo;x.setAttribute("aria-label",titulo);x.onclick=e=>{e.stopPropagation();fn();};b.append(x);return x;};
 if(opcoes.reproduzir)bt("▶","Reproduzir",opcoes.reproduzir);
 bt("🔗","Link de cópia",()=>copiar(item.url));
 bt("▦","Mostrar QR",()=>qr(item.url,item.titulo));
 bt("↗","Abrir",()=>opcoes.abrir?opcoes.abrir():abrir(item.url));
 if(opcoes.tv!==false)bt("📺","Reproduzir na sua TV",()=>tv(item.url));
 return b;
}
root.BVAcoes={copiar,abrir,qr,tv,reproduzir,barra,aviso,fecharModal,svgQR};
/* Equivalente nas OUTRAS listas do popup (imagens, áudios, docs, vídeos diretos): cada cartão ganha a mesma barra. */
function enfeitar(){
 const lista=document.getElementById("list");if(!lista)return;
 for(const a of lista.querySelectorAll("article.card")){
  if(a.querySelector(".bvAcoes"))continue;
  const k=a.querySelector("[data-item-key]");const url=k&&k.dataset.itemKey;if(!url||!/^https?:/i.test(url))continue;
  const nome=(a.querySelector("strong")||{}).textContent||"";
  const prev=a.querySelector("button.preview");
  const barraEl=barra({url,titulo:nome},{reproduzir:prev?()=>prev.click():null,tv:/\.(mp4|webm|m3u8|mp3|m4a|ogg)(\?|$)/i.test(url)});
  (a.querySelector("div")||a).append(barraEl);
 }
}
if(typeof document!=="undefined"&&document.getElementById("list")){new MutationObserver(enfeitar).observe(document.getElementById("list"),{childList:true});enfeitar();}
})(globalThis);

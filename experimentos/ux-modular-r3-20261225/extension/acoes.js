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
/* controles do reprodutor (achados pela visão do RIP no Video Hunter: tocar/pausar, mudo, volume, tempo, barra de progresso)
   + velocidade, tela cheia, janela flutuante, voltar/avançar 10 s e atalhos de teclado */
function fmt(t){if(!isFinite(t)||t<0)t=0;t=Math.floor(t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s).padStart(2,"0");}
function controles(video){
 video.controls=false;
 const c=el("div",undefined,"bvCtl"),b=(txt,titulo,fn,cls)=>{const x=el("button",txt,"icon "+(cls||""));x.title=titulo;x.setAttribute("aria-label",titulo);x.onclick=fn;return x;};
 const tocarB=b("▶","Tocar",()=>video.paused?video.play().catch(()=>{}):video.pause(),"bvCtlTocar");
 const volta=b("⟲","Voltar 10 segundos",()=>{video.currentTime=Math.max(0,video.currentTime-10);});
 const frente=b("⟳","Pular 10 segundos",()=>{video.currentTime=Math.min(video.duration||1e9,video.currentTime+10);});
 const tempo=el("span","0:00 / 0:00","bvCtlTempo");
 const barra=el("input");barra.type="range";barra.min=0;barra.max=1000;barra.value=0;barra.className="bvCtlBarra";barra.title="Barra de progresso";barra.setAttribute("aria-label","Barra de progresso");
 const carregado=el("span","","bvCtlCarregado");
 let arrastando=false;barra.oninput=()=>{arrastando=true;if(isFinite(video.duration))tempo.textContent=fmt(barra.value/1000*video.duration)+" / "+fmt(video.duration);};
 barra.onchange=()=>{if(isFinite(video.duration))video.currentTime=barra.value/1000*video.duration;arrastando=false;};
 const mudo=b("🔊","Mudo",()=>{video.muted=!video.muted;});
 const vol=el("input");vol.type="range";vol.min=0;vol.max=1;vol.step=0.05;vol.value=video.volume;vol.className="bvCtlVol";vol.title="Volume";vol.setAttribute("aria-label","Volume");
 vol.oninput=()=>{video.volume=+vol.value;video.muted=+vol.value===0;};
 const velo=el("select");velo.className="bvCtlVel";velo.title="Velocidade";velo.setAttribute("aria-label","Velocidade");for(const v of [0.5,0.75,1,1.25,1.5,2])velo.append(Object.assign(el("option",v+"×"),{value:v}));velo.value=1;velo.onchange=()=>{video.playbackRate=+velo.value;};
 const pip=b("⧉","Janela flutuante",async()=>{try{if(document.pictureInPictureElement)await document.exitPictureInPicture();else await video.requestPictureInPicture();}catch(e){aviso("Janela flutuante indisponível: "+e.message);}});
 if(!document.pictureInPictureEnabled)pip.hidden=true;
 const cheia=b("⛶","Tela cheia",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await (video.parentElement.requestFullscreen?video.parentElement:video).requestFullscreen();}catch(e){aviso("Tela cheia indisponível: "+e.message);}});
 const atualiza=()=>{const d=video.duration;tocarB.textContent=video.paused?"▶":"⏸";const t=video.paused?"Tocar":"Pausar";tocarB.title=t;tocarB.setAttribute("aria-label",t);
  if(!arrastando){tempo.textContent=fmt(video.currentTime)+" / "+fmt(d);if(isFinite(d)&&d>0)barra.value=Math.round(video.currentTime/d*1000);}
  mudo.textContent=video.muted||video.volume===0?"🔇":"🔊";mudo.title=video.muted?"Mudo (ligado) — clique para ouvir":"Mudo";mudo.setAttribute("aria-label","Mudo");mudo.setAttribute("aria-pressed",String(video.muted));if(document.activeElement!==vol)vol.value=video.muted?0:video.volume;
  try{const bf=video.buffered;if(bf.length&&isFinite(d)&&d>0){const p=bf.end(bf.length-1)/d*100;carregado.textContent="Carregado: "+p.toFixed(0)+"%";barra.style.setProperty("--bv-carregado",p+"%");}}catch{}};
 for(const ev of ["play","pause","timeupdate","durationchange","volumechange","progress","loadedmetadata","ratechange"])video.addEventListener(ev,atualiza);
 video.addEventListener("click",()=>video.paused?video.play().catch(()=>{}):video.pause());
 c.tabIndex=0;c.addEventListener("keydown",e=>{if(e.target.tagName==="INPUT"||e.target.tagName==="SELECT")return;const k=e.key.toLowerCase();
  if(k===" "||k==="k"){e.preventDefault();tocarB.click();}else if(k==="arrowleft"||k==="j"){volta.click();}else if(k==="arrowright"||k==="l"){frente.click();}else if(k==="m"){mudo.click();}else if(k==="f"){cheia.click();}});
 const linha1=el("div",undefined,"bvCtlLinha"),linha2=el("div",undefined,"bvCtlLinha");
 linha1.append(barra);linha2.append(tocarB,volta,frente,tempo,carregado,el("span",undefined,"bvCtlEsp"),mudo,vol,velo,pip,cheia);c.append(linha1,linha2);
 atualiza();return c;
}
function reproduzir(lista,i){
 if(!lista.length)return;let atual=Math.max(0,Math.min(i||0,lista.length-1));
 const {caixa,h}=modal("Reprodutor: 1/"+lista.length);caixa.classList.add("bvPlayer");
 const video=el("video");video.playsInline=true;video.autoplay=true;
 const nav=el("div",undefined,"bvPlayerNav"),ant=el("button","⏪","icon"),prox=el("button","⏩","icon"),meio=el("div",undefined,"bvPlayerMeio"),tit=el("strong"),inf=el("small");
 ant.title="Anterior";prox.title="Avançar";meio.append(tit,inf);nav.append(ant,meio,prox);
 const acoes=el("div",undefined,"row bvPlayerAcoes"),ab=el("button","Abrir"),bx=el("button","↓ Baixar","primary");acoes.append(ab,bx);
 const tela=el("div",undefined,"bvTela");tela.append(video);caixa.append(tela,controles(video),nav,acoes);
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
root.BVAcoes={copiar,abrir,qr,tv,reproduzir,barra,aviso,fecharModal,svgQR,controles,fmt};
/* Equivalente nas OUTRAS listas do popup (imagens, áudios, docs, vídeos diretos): cada cartão ganha a mesma barra. */
function enfeitar(){
 const lista=document.getElementById("list");if(!lista)return;
 for(const a of lista.querySelectorAll("article.card")){
  if(a.querySelector(".bvAcoes"))continue;
  const k=a.querySelector("[data-item-key]");const url=k&&k.dataset.itemKey;if(!url||!/^https?:/i.test(url))continue;
  const nome=(a.querySelector("strong")||{}).textContent||"";
  const prev=a.querySelector("button.preview");
  const barraEl=barra({url,titulo:nome},{reproduzir:prev&&!/[▤◈]/.test(prev.textContent)?()=>prev.click():null,tv:/\.(mp4|webm|m3u8|mp3|m4a|ogg)(\?|$)/i.test(url)});
  (a.querySelector("div")||a).append(barraEl);
 }
}
if(typeof document!=="undefined"&&document.getElementById("list")){new MutationObserver(enfeitar).observe(document.getElementById("list"),{childList:true});enfeitar();}
})(globalThis);

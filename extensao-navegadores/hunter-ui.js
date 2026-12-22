"use strict";
/* BAIXAR VIDEOS 0.6.1 · painel "Vídeos achados na rede" (modo caçador).
   Só MOSTRA o que o service worker já leu (qualidades, duração, tamanho, erro). Não busca nada aqui,
   então não fica preso em "lendo". Já vem ligado; "Baixar" abre o baixador da extensão. */
(function(){
const api=globalThis.browser||globalThis.chrome;const S=globalThis.BVStreams;
if(!api||!S||!document.getElementById("list"))return;
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
const say=t=>{const s=document.getElementById("status");if(s)s.textContent=t;};
const box=el("section",undefined,"panel hunter");box.id="hunterPanel";
const after=document.getElementById("deskHeader");
if(after&&after.parentNode)after.parentNode.insertBefore(box,after.nextSibling);else document.body.prepend(box);
let tab=null,last="";
function titulo(){return S.safeName(String(tab?.title||"video").replace(/\s*[|–-]\s*[^|–-]*$/,"")||tab?.title||"video");}
let tocaveis=[];
function itemTocavel(q,entry){return {titulo:titulo(),url:q.url,rotulo:q.label,ehHls:entry.kind==="hls",info:[q.label,q.bytes?S.formatBytes(q.bytes):"",entry.kind==="hls"?"M3U8":(q.ext||"").toUpperCase()].filter(Boolean).join(" · "),baixar:q.bloqueado||q.cifrado||q.byterange?null:()=>baixar(q,entry)};}
function baixar(q,entry){
 if(entry.kind==="video"||entry.kind==="audio"){api.downloads.download({url:q.url,filename:"BAIXAR VIDEOS/"+titulo()+"."+(q.ext||"mp4"),saveAs:false}).then(()=>say("Download iniciado."),e=>say(String(e.message||e)));return;}
 api.tabs.create({url:api.runtime.getURL("baixador.html")+"?u="+encodeURIComponent(q.url)+"&t="+encodeURIComponent(S.safeName(titulo()+" "+q.label))+"&r="+encodeURIComponent(entry.initiator||"")});
}
function row(q,entry){
 const r=el("div",undefined,"hunterRow"),left=el("div");
 const fmt=q.ext==="mp4"?"HLS fMP4":entry.kind==="video"||entry.kind==="audio"?(q.ext||"").toUpperCase():"M3U8";
 left.append(el("strong",titulo()),el("small",[q.label,q.bytes?S.formatBytes(q.bytes):"",q.duration?Math.round(q.duration/60)+" min":"",fmt].filter(Boolean).join(" · ")));
 const nota=q.cifrado?"🔒 cifrado ("+q.cifrado+"): o projeto não usa chaves":q.byterange?"byte-range: ainda não suportado":q.nota||"";
 if(nota)left.append(el("small",nota,"hunterNote"));
 r.append(left);
 if(!q.bloqueado&&!q.cifrado&&!q.byterange&&q.url){const b=el("button","↓ Baixar","primary");b.onclick=()=>{
  baixar(q,entry);
 };r.append(b);}
 if(q.url&&globalThis.BVAcoes){const it=itemTocavel(q,entry);tocaveis.push(it);const idx=tocaveis.length-1;left.append(BVAcoes.barra({url:q.url,titulo:titulo()},{reproduzir:()=>BVAcoes.reproduzir(tocaveis,idx),abrir:entry.kind==="hls"?()=>BVAcoes.abrir(api.runtime.getURL("player.html")+"?u="+encodeURIComponent(q.url)+"&t="+encodeURIComponent(titulo())):null}));}
 return r;
}
function contar(st){
 const vis=(st.items||[]).filter(x=>!x.dentroDe&&(x.kind==="hls"||x.kind==="dash"||x.kind==="video")&&x.estado!=="erro").length;
 if(globalThis.BVHuntVideos!==vis){globalThis.BVHuntVideos=vis;try{if(typeof render==="function")render();}catch{}}
}
function draw(st){
 tocaveis=[];contar(st);
 box.replaceChildren();
 const head=el("div",undefined,"row");head.append(el("strong","Vídeos achados na rede"));box.append(head);
 if(!st.perm){
  box.append(el("small","Falta a permissão de rede desta extensão (versão carregada antiga?). Recarregue a extensão ou libere abaixo."));
  const b=el("button","Liberar acesso","primary");b.onclick=async()=>{const ok=await api.permissions.request({permissions:["webRequest"],origins:["<all_urls>"]}).catch(()=>false);if(ok){await api.storage.local.set({bvHunter:true});say("Liberado. Recarregue a página do vídeo (F5).");}refresh(true);};
  box.append(b);return;
 }
 if(!st.on){const b=el("button","Ligar modo caçador","primary");b.onclick=async()=>{await api.storage.local.set({bvHunter:true});refresh(true);};box.append(el("small","Modo caçador desligado."),b);return;}
 const off=el("button","Desligar");off.onclick=async()=>{await api.storage.local.set({bvHunter:false});refresh(true);};
 const reload=el("button","Recarregar página");reload.onclick=()=>api.tabs.reload(tab.id);
 head.append(reload,off);
 const items=(st.items||[]).filter(x=>!x.dentroDe&&(x.kind!=="audio"||!(st.items||[]).some(y=>y.kind==="hls")));
 if(!items.length){box.append(el("small","Nada ainda nesta aba. Dê play no vídeo; se a página já estava aberta antes de ligar, recarregue (F5)."));return;}
 for(const e of items){
  if(e.kind==="video"||e.kind==="audio"){box.append(row({label:e.kind==="audio"?"áudio":"arquivo",bytes:e.bytes,url:e.url,ext:(e.url.split("?")[0].split(".").pop()||"mp4").slice(0,5)},e));continue;}
  if(e.estado==="erro"){
   const r=el("div",undefined,"hunterRow"),left=el("div");left.append(el("strong",e.kind.toUpperCase()+" · "+(()=>{try{return new URL(e.url).hostname;}catch{return "";}})()),el("small","Não consegui ler a playlist: "+e.erro,"hunterNote"));
   const t=el("button","Tentar de novo");t.onclick=()=>api.runtime.sendMessage({type:"bvHuntRetry",tabId:tab.id,url:e.url}).then(()=>refresh(true));
   r.append(left,t);box.append(r);continue;
  }
  const qs=e.qualidades||[];
  if(!qs.length){box.append(el("small","lendo playlist de "+(()=>{try{return new URL(e.url).hostname;}catch{return "?";}})()+"…"));continue;}
  for(const q of qs){if(q.duration==null&&!q.nota&&e.estado==="lendo"){box.append(el("small",q.label+" · lendo…"));continue;}box.append(row(q,e));}
 }
}
async function refresh(force){
 try{
  [tab]=await api.tabs.query({active:true,currentWindow:true});if(!tab?.id)return;
  const st=await api.runtime.sendMessage({type:"bvHuntList",tabId:tab.id});if(!st||st.error)return;
  const sig=JSON.stringify([st.on,st.perm,st.items]);
  if(!force&&sig===last)return;last=sig;draw(st);
 }catch{}
}
refresh(true);setInterval(refresh,1000);
})();

/* 0.6.3: fechar o popup pelo X do topo (como no Video Hunter) */
(function(){const x=document.getElementById("closePopup");if(x)x.onclick=()=>{try{window.close();}catch{}};})();

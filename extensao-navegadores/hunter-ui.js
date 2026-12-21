"use strict";
/* BAIXAR VIDEOS 0.6.0 · painel "Vídeos achados na rede" (modo caçador).
   Lista, no topo do popup, as playlists HLS/DASH e vídeos que o modo caçador gravou para esta aba,
   com cada qualidade, duração e tamanho estimado. "Baixar" abre o baixador da extensão. */
(function(){
const api=globalThis.browser||globalThis.chrome;const S=globalThis.BVStreams;
if(!api||!S||!document.getElementById("list"))return;
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
const say=t=>{const s=document.getElementById("status");if(s)s.textContent=t;};
const box=el("section",undefined,"panel hunter");box.id="hunterPanel";
const after=document.getElementById("deskHeader");
if(after&&after.parentNode)after.parentNode.insertBefore(box,after.nextSibling);else document.body.prepend(box);
const cache=new Map();let tab=null,last="";
async function getText(url){
 if(cache.has(url))return cache.get(url);
 if(tab?.url&&globalThis.BVReferer)await BVReferer.useReferer(url,tab.url);
 const p=fetch(url,{credentials:"omit",cache:"no-store"}).then(async r=>{if(!r.ok)throw Error(r.status===401||r.status===403?"servidor recusou ("+r.status+"): exige Referer do site — confirme a permissão de cabeçalhos do modo caçador":"servidor respondeu "+r.status);const n=Number(r.headers.get("content-length")||0);if(n>S.MAX_TEXT)throw Error("playlist grande demais");return r.text();});
 cache.set(url,p);p.catch(()=>cache.delete(url));return p;
}
async function qualities(entry){
 if(entry.kind==="video"||entry.kind==="audio")return [{label:entry.kind==="audio"?"áudio":"arquivo",bytes:entry.bytes,url:entry.url,direct:true,ext:(entry.url.split("?")[0].split(".").pop()||"mp4").slice(0,5)}];
 if(entry.kind==="dash"){const d=S.parseMPD(await getText(entry.url));return [{label:d.protected?"DASH com DRM":"DASH",note:d.protected?"protegido (DRM): não baixa":"DASH ainda não baixa por aqui",bytes:null,url:entry.url,blocked:true}];}
 const info=S.parseM3U8(await getText(entry.url),entry.url);
 const vars=info.kind==="master"?info.variants:[{url:entry.url,bandwidth:0,height:null}];
 const out=[];
 for(const v of vars.slice(0,8)){
  let m=null;try{m=S.mediaSegments(await getText(v.url),v.url);}catch(e){out.push({label:v.height?v.height+"p":"qualidade",note:String(e.message||e),blocked:true});continue;}
  const bytes=S.estimateBytes(v.bandwidth,m.duration);
  const blocked=m.encryption!=="NONE"||m.byterange;
  out.push({label:v.height?v.height+"p":"única",bytes,duration:m.duration,url:v.url,ext:m.ext,blocked,
   note:m.encryption!=="NONE"?"🔒 cifrado ("+m.encryption+"): o projeto não usa chaves":m.byterange?"byte-range: ainda não suportado":""});
 }
 return out;
}
function row(q,title){
 const r=el("div",undefined,"hunterRow");
 const left=el("div");left.append(el("strong",title),el("small",[q.label,q.bytes?S.formatBytes(q.bytes):"",q.duration?Math.round(q.duration/60)+" min":"",q.direct?"":(q.ext||"").toUpperCase()==="MP4"?"HLS fMP4":"M3U8"].filter(Boolean).join(" · ")));
 if(q.note)left.append(el("small",q.note,"hunterNote"));
 r.append(left);
 if(!q.blocked){const b=el("button","↓ Baixar","primary");b.onclick=()=>{
  if(q.direct){api.downloads.download({url:q.url,filename:"BAIXAR VIDEOS/"+S.safeName(title)+"."+q.ext,saveAs:false}).then(()=>say("Download iniciado."),e=>say(String(e.message||e)));return;}
  const u=api.runtime.getURL("baixador.html")+"?u="+encodeURIComponent(q.url)+"&t="+encodeURIComponent(S.safeName(title+" "+q.label))+"&r="+encodeURIComponent(tab.url||"");
  api.tabs.create({url:u});
 };r.append(b);}
 return r;
}
async function draw(st){
 box.replaceChildren();
 const head=el("div",undefined,"row");head.append(el("strong","Vídeos achados na rede"));
 if(!st.on||!st.perm){
  box.append(head,el("small","Modo caçador desligado. Liga para achar vídeos de players de outros domínios (iframe/CDN), como o Video Hunter. Pede acesso a todos os sites; grava só endereço, tipo e tamanho, por aba."));
  const b=el("button","Ativar modo caçador","primary");
  b.onclick=async()=>{let ok=false;try{ok=await api.permissions.request({permissions:["webRequest","declarativeNetRequestWithHostAccess"],origins:["https://*/*","http://*/*"]});}catch{ok=await api.permissions.request({permissions:["webRequest"],origins:["https://*/*","http://*/*"]});}if(!ok){say("Permissão negada.");return;}await api.storage.local.set({bvHunter:true});say("Modo caçador ligado. Recarregue a página do vídeo (F5).");refresh(true);};
  box.append(b);return;
 }
 const off=el("button","Desligar");off.onclick=async()=>{await api.storage.local.set({bvHunter:false});refresh(true);};
 const reload=el("button","Recarregar página");reload.onclick=()=>api.tabs.reload(tab.id);
 head.append(reload,off);box.append(head);
 const items=(st.items||[]).filter(x=>x.kind!=="audio"||!(st.items||[]).some(y=>y.kind==="hls"));
 if(!items.length){box.append(el("small","Nada ainda nesta aba. Dê play no vídeo ou recarregue a página (o player pede a playlist ao carregar)."));return;}
 const title=(tab.title||"video").replace(/\s*[|–-]\s*[^|–-]*$/,"")||tab.title;
 const masters=items.filter(x=>x.kind==="hls");
 const shown=new Set();
 for(const e of items){
  if(shown.has(e.url))continue;shown.add(e.url);
  const holder=el("div");holder.append(el("small","lendo "+(e.kind==="hls"?"playlist":e.kind)+"…"));box.append(holder);
  qualities(e).then(qs=>{
   holder.replaceChildren();
   for(const q of qs){if(q.url&&q.url!==e.url&&masters.some(m=>m.url===q.url))shown.add(q.url);holder.append(row(q,title));}
  },err=>{holder.replaceChildren(el("small",e.kind.toUpperCase()+" · "+String(err.message||err),"hunterNote"));});
 }
}
async function refresh(force){
 try{
  [tab]=await api.tabs.query({active:true,currentWindow:true});if(!tab?.id)return;
  const st=await api.runtime.sendMessage({type:"bvHuntList",tabId:tab.id});if(!st||st.error)return;
  const sig=JSON.stringify([st.on,st.perm,(st.items||[]).map(x=>x.url)]);
  if(!force&&sig===last)return;last=sig;await draw(st);
 }catch{}
}
refresh(true);setInterval(refresh,1500);
})();

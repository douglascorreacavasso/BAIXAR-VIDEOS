/* Additive UI; no webRequest hooks, no viewer interception. */
(function(){
"use strict";
const A=globalThis.browser||globalThis.chrome, M=globalThis.BV3D;
const panel=document.getElementById("bv3dPanel"), toggle=document.getElementById("bv3dTab");if(!panel||!toggle||!M)return;
const el=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;},button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){result.textContent="Não concluído: "+String(e.message||e).slice(0,350);}finally{b.disabled=false;}};return b;};
const title=el("strong","Mesa 3D · Arquivo original autorizado");const note=el("p","Importação direta, nunca reconstrução ou extração do viewer. Somente arquivos oferecidos e autorizados.");
const cards=el("div"),result=el("pre");result.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font:12px system-ui";
const pick=el("input");pick.type="file";pick.accept=".glb,.gltf,.obj,.usdz,.zip";pick.setAttribute("aria-label","Importar arquivo 3D baixado por via oficial");
let snapshot=null, seq=0;
async function active(){const v=new URLSearchParams(location.search).get("sourceTab");if(v!==null){if(!/^\d{1,10}$/.test(v))throw Error("Aba inválida");return A.tabs.get(Number(v));}return (await A.tabs.query({active:true,currentWindow:true}))[0];}
function inspectPage(){
 const links=[];for(const a of document.querySelectorAll("a[download][href]")){
  if(links.length>=40)break;const style=getComputedStyle(a),visible=!!a.getClientRects().length&&style.display!=="none"&&style.visibility!=="hidden"&&!a.hidden;
  // Explicit publisher-visible link; no script, resource logs, hidden files or canvas.
  if(!visible)continue;
  links.push({url:a.href,title:a.textContent.trim().slice(0,160),visible,download:true,offered:true,owned:a.dataset.bv3dOwner==="explicit-local",license:a.dataset.bv3dLicense||"",creator:a.dataset.bv3dCreator||""});
 }
 return {page:location.href,links};
}
function safeFilename(name,ext){
 const b=String(name||"modelo").replace(/[^\w.-]+/g,"_").slice(0,80);
 return b.toLowerCase().endsWith("."+ext)?b:b+"."+ext;
}
function save(bytes,mime,name){const link=el("a");const url=URL.createObjectURL(new Blob([bytes],{type:mime||"application/octet-stream"}));link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function readBounded(response){
 const n=Number(response.headers.get("content-length"));if(Number.isFinite(n)&&n>M.MAX)throw Error("Limite de 32 MiB");if(!response.body)throw Error("Resposta sem fluxo");
 const rd=response.body.getReader();const pieces=[];let total=0;try{while(true){const {done,value}=await rd.read();if(done)break;total+=value.length;if(total>M.MAX){await rd.cancel();throw Error("Arquivo excede limite");}pieces.push(value);}if(!total)throw Error("Arquivo vazio");const b=new Uint8Array(total);let i=0;for(const p of pieces){b.set(p,i);i+=p.length;}return b;}finally{rd.releaseLock();}
}
async function scan(askMeta=false){
 const id=++seq;result.textContent="";cards.replaceChildren();const t=await active();
 if(!t?.id||t.incognito||!M.web(t.url))throw Error("Abra uma página HTTP(S) não privada.");
 const u=M.web(t.url),skid=M.sketchID(u);let meta=null,links=[];
 if(skid&&askMeta){
  // Public Data API only. No /download request, cookies, credentials or access token.
  try{
   const url="https://api.sketchfab.com/v3/models/"+skid;
   const r=await fetch(url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)});
   if(r.ok){const bytes=await readBounded(r);if(bytes.length>1024*1024)throw Error("Metadados grandes");const d=JSON.parse(new TextDecoder().decode(bytes));if(d.uid===skid&&typeof d.isDownloadable==="boolean")meta={uid:d.uid,isDownloadable:d.isDownloadable,name:d.name,creator:d.user?.username,license:d.license?.label||d.license?.slug,source:"sketchfab-public-data"};}
  }catch{result.textContent="Metadados públicos indisponíveis. Não presumir download.";}
 }
 if(!skid&&u.hostname!=="sketchfab.com"&&u.hostname!=="www.sketchfab.com"){
  const res=await A.scripting.executeScript({target:{tabId:t.id,frameIds:[0]},func:inspectPage});
  const s=res?.[0]?.result;if(!s||s.page!==t.url)throw Error("Aba mudou.");links=s.links;
 }
 if(id!==seq||(await A.tabs.get(t.id)).url!==t.url)return;
 const list=M.index(t.url,links,meta);snapshot={t,list,id};const h=el("p",list.provider.provider+" · "+list.provider.state+" · "+list.provider.note);cards.append(h);
 if(skid){cards.append(button("Consultar disponibilidade pública (Data API)",()=>scan(true)),button("Abrir Sketchfab oficial",()=>A.tabs.create({url:u.origin+u.pathname}))); }
 for(const o of list.offers){const card=el("article");card.className="panel";card.append(el("strong",o.title),el("p",o.state+" · "+o.kind.toUpperCase()+" · "+o.creator+" · "+o.license),el("small",o.note));
  if(o.state==="authorized-original")card.append(button("Verificar e guardar original",async()=>{
    if(!confirm("Confirma que este arquivo é seu ou autorizado para download? A licença informada é "+o.license+"."))return;
    if(snapshot?.id!==id||(await A.tabs.get(t.id)).url!==t.url)throw Error("Aba mudou.");
    const r=await A.scripting.executeScript({target:{tabId:t.id,frameIds:[0]},func:inspectPage});const p=r?.[0]?.result;
    if(!p||p.page!==t.url||!M.index(t.url,p.links).offers.some(x=>x.url===o.url&&x.state===o.state&&x.license===o.license&&x.creator===o.creator))throw Error("Oferta mudou.");
    const response=await fetch(o.url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});
    if(!response.ok||response.url!==o.url)throw Error("Servidor não confirmou o arquivo direto.");
    const b=await readBounded(response);const info=await M.inspect("original."+o.kind,b,response.headers.get("content-type")||"");
    const report={schema:"bv3d-receipt/1",source:"explicit-local-offer",creator:o.creator,license:o.license,original:info,engine:"verificador estrutural; sem renderer capture"};
    if(info.state!=="verified-import"){result.textContent=JSON.stringify(report,null,2);return;}
    if(snapshot?.id!==id||(await A.tabs.get(t.id)).url!==t.url)throw Error("Aba mudou.");
    save(b,response.headers.get("content-type"),safeFilename(o.title,o.kind));result.textContent=JSON.stringify(report,null,2);
  }));
  else card.append(button("Abrir exportação no site (sem captura)",()=>A.tabs.create({url:o.url})));
  cards.append(card);
 }
 if(!list.offers.length)cards.append(el("p","Nenhum arquivo 3D direto autorizado encontrado. Imagem/rotação/zoom não contam como arquivo."));
}
pick.onchange=async()=>{try{const f=pick.files[0];if(!f||f.size>M.MAX)throw Error("Arquivo não selecionado ou >32 MiB");const info=await M.inspect(f.name,new Uint8Array(await f.arrayBuffer()),f.type);result.textContent=JSON.stringify({source:"arquivo local selecionado",license:"não verificada pelo programa",...info},null,2);}catch(e){result.textContent="Recusado: "+String(e.message||e).slice(0,350);}finally{pick.value="";}};
panel.append(title,note,button("Buscar fontes 3D declaradas",()=>scan()),cards,el("p","Verificar arquivo local (já obtido por via autorizada):"),pick,result);
toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute("aria-expanded",String(!panel.hidden));if(!panel.hidden)scan().catch(e=>{result.textContent="Não concluído: "+String(e.message||e);});};
const filter=document.getElementById("filter"); const syncDesk=()=>{const show=filter?.value==="model";toggle.hidden=!show;if(!show){panel.hidden=true;toggle.setAttribute("aria-expanded","false");seq++;snapshot=null;}}; filter?.addEventListener("change",syncDesk); new MutationObserver(syncDesk).observe(document.getElementById("deskHeader"),{childList:true,subtree:true,characterData:true}); syncDesk();})();
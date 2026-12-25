/* Additive UI; no webRequest hooks, no viewer interception. */
(function(){
"use strict";
const A=globalThis.browser||globalThis.chrome, M=globalThis.BV3D;
const panel=document.getElementById("bv3dPanel"), toggle=document.getElementById("bv3dTab");if(!panel||!toggle||!M)return;
const el=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;},button=(label,fn)=>{const b=el("button",label);b.type="button";b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){result.textContent="Não concluído: "+String(e.message||e).slice(0,350);}finally{b.disabled=false;}};return b;};
const title=el("strong","Mesa 3D · Arquivo original autorizado");const note=el("p","Importação direta, nunca reconstrução ou extração do viewer. Somente arquivos oferecidos e autorizados.");
const cards=el("div"),result=el("pre"),viewer=el("section");viewer.hidden=true;viewer.className="panel";viewer.setAttribute("aria-label","Prévia de geometria OBJ");
function viewOBJ(bytes){
 const text=new TextDecoder().decode(bytes),vs=[],edges=[];
 for(const line of text.split(/\r?\n/)){
  const parts=line.trim().split(/\s+/);if(parts[0]==="v"&&parts.length>=4){const v=parts.slice(1,4).map(Number);if(v.every(Number.isFinite))vs.push(v);}
  else if(parts[0]==="f"&&parts.length>=4){const ix=parts.slice(1).map(q=>parseInt(q.split("/")[0],10)).map(n=>n<0?vs.length+n:n-1);if(ix.every(Number.isInteger))for(let i=0;i<ix.length;i++)edges.push([ix[i],ix[(i+1)%ix.length]]);}
  if(vs.length>50000||edges.length>120000)throw Error("Geometria acima do limite de prévia.");
 }
 if(vs.length<3||!edges.length)throw Error("Geometria OBJ não disponível.");
 const lows=[Infinity,Infinity,Infinity],highs=[-Infinity,-Infinity,-Infinity];
 for(const v of vs)for(let i=0;i<3;i++){lows[i]=Math.min(lows[i],v[i]);highs[i]=Math.max(highs[i],v[i]);}
 const center=lows.map((v,i)=>(v+highs[i])/2),span=Math.max(...highs.map((v,i)=>v-lows[i]));if(!span)throw Error("Geometria sem dimensões.");
 const vtx=vs.map(v=>v.map((x,i)=>(x-center[i])/span));
 viewer.replaceChildren();viewer.setAttribute("aria-label","Prévia de geometria OBJ");viewer.hidden=false;
 const canvas=el("canvas");canvas.width=640;canvas.height=360;canvas.style.cssText="width:100%;max-height:260px;touch-action:none;border-radius:8px;background:#141426;cursor:grab";canvas.setAttribute("aria-label","Prévia tridimensional aramada; arraste para girar");
 const hint=el("small","OBJ: prévia aramada da geometria original; sem reconstrução, materiais ou texturas. Arraste para girar, ou use os botões.");
 let yaw=.65,pitch=.35,drag=null;const ctx=canvas.getContext("2d");
 function draw(){ctx.clearRect(0,0,640,360);ctx.strokeStyle="#b4a8ff";ctx.lineWidth=1.2;ctx.beginPath();
 const projected=vtx.map(([x,y,z])=>{const a=x*Math.cos(yaw)+z*Math.sin(yaw),b=-x*Math.sin(yaw)+z*Math.cos(yaw),c=y*Math.cos(pitch)-b*Math.sin(pitch);return[320+a*255,180-c*255];});
 for(const [a,b]of edges){if(!projected[a]||!projected[b])continue;ctx.moveTo(...projected[a]);ctx.lineTo(...projected[b]);}ctx.stroke();}
 canvas.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener("pointermove",e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.015;pitch+=(e.clientY-drag[1])*.015;drag=[e.clientX,e.clientY];draw();});
 canvas.addEventListener("pointerup",()=>drag=null);canvas.addEventListener("pointercancel",()=>drag=null);
 const row=el("div");row.className="row";
 row.append(button("Girar ←",async()=>{yaw-=.3;draw();}),button("Girar →",async()=>{yaw+=.3;draw();}),button("Fechar",async()=>{viewer.hidden=true;viewer.replaceChildren();}));
 viewer.append(canvas,hint,row);draw();
}
result.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere;font:12px system-ui";
function viewGLB(bytes){
 if(!globalThis.BV3DPreview)throw Error("Motor da prévia indisponível");
 const model=globalThis.BV3DPreview.parse(bytes);
 const canvas=el("canvas");canvas.width=640;canvas.height=360;canvas.tabIndex=0;canvas.style.cssText="width:100%;max-width:462px;height:auto;display:block;margin:0 auto;touch-action:none;border-radius:8px;background:#141426;cursor:grab";canvas.setAttribute("aria-label","Prévia GLB estática; arraste ou use setas");
 const hint=el("small","GLB: triângulos estáticos, cor base opaca e iluminação aproximada; UV lido, não aplicado. Sem textura, PBR completo, rig ou animação. Não certifica licença nem fidelidade total.");
 const info=globalThis.BV3DPreview.mount(canvas,model);
 const row=el("div");row.className="row";
 row.append(button("Girar ←",async()=>info.move(-.3)),button("Girar →",async()=>info.move(.3)),button("Repor vista",async()=>info.reset()),button("Fechar",async()=>{viewer.hidden=true;viewer.replaceChildren();}));
 viewer.replaceChildren(canvas,hint,row);viewer.setAttribute("aria-label","Prévia GLB estática");viewer.hidden=false;canvas.scrollIntoView({block:"center",behavior:"instant"});
 return model.receipt;
}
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
    if(o.kind==="obj")viewOBJ(b);save(b,response.headers.get("content-type"),safeFilename(o.title,o.kind));result.textContent=JSON.stringify(report,null,2);
  }));
  else card.append(button("Abrir exportação no site (sem captura)",()=>A.tabs.create({url:o.url})));
  cards.append(card);
 }
 if(!list.offers.length)cards.append(el("p","Nenhum arquivo 3D direto autorizado encontrado. Imagem/rotação/zoom não contam como arquivo."));
}
let localRead=0;
pick.onchange=async()=>{
 const id=++localRead;viewer.hidden=true;viewer.replaceChildren();result.textContent="";
 try{
  const f=pick.files[0];if(!f||f.size>M.MAX)throw Error("Arquivo não selecionado ou >32 MiB");
  const bytes=new Uint8Array(await f.arrayBuffer()),info=await M.inspect(f.name,bytes,f.type);if(id!==localRead)return;
  let preview;
  if(info.state==="verified-import"&&/\.obj$/i.test(f.name))viewOBJ(bytes);
  if(info.state==="verified-import"&&/\.glb$/i.test(f.name)){
   try{preview={state:"rendered-preview",...viewGLB(bytes)};}
   catch(e){preview={state:"not-previewed",reason:String(e.message||e).slice(0,250)};}
  }
  result.textContent=JSON.stringify({source:"arquivo local selecionado",license:"não verificada pelo programa",...info,...(preview?{preview}:{})},null,2);
 }catch(e){if(id===localRead)result.textContent="Recusado: "+String(e.message||e).slice(0,350);}
 finally{if(id===localRead)pick.value="";}
};
panel.append(title,note,button("Buscar fontes 3D declaradas",()=>scan()),cards,el("p","Verificar arquivo local (já obtido por via autorizada):"),pick,viewer,result);
toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute("aria-expanded",String(!panel.hidden));if(!panel.hidden)scan().catch(e=>{result.textContent="Não concluído: "+String(e.message||e);});};
const filter=document.getElementById("filter"); const syncDesk=()=>{const show=filter?.value==="model";toggle.hidden=!show;if(!show){panel.hidden=true;toggle.setAttribute("aria-expanded","false");seq++;snapshot=null;localRead++;viewer.hidden=true;viewer.replaceChildren();}}; filter?.addEventListener("change",syncDesk); new MutationObserver(syncDesk).observe(document.getElementById("deskHeader"),{childList:true,subtree:true,characterData:true}); syncDesk();})();
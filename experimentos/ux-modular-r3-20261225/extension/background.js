if(typeof importScripts==="function")importScripts("core.js","streams.js");
const api=globalThis.browser||globalThis.chrome;
let queue=Promise.resolve();
async function hash(s){const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,"0")).join("");}
async function process(m,s){
 const origin=urlOf(s.url)?.origin;if(!origin||s.id!==api.runtime.id||s.frameId!==0||!s.tab||typeof m.documentToken!=="string"||m.documentToken.length>120||m.item?.protected||kind(m.item?.url)!=="video")return {ignored:true};
 const key="site:"+origin,c=(await api.storage.local.get(key))[key];if(!c?.enabled)return {ignored:true};
 const live=await api.tabs.get(s.tab.id);if(live.url!==s.url||live.incognito)return {ignored:true};
 const validate=async()=>{
   const now=await api.tabs.get(s.tab.id);if(now.url!==live.url||now.incognito)return null;
   if(!(await api.storage.local.get(key))[key]?.enabled)return null;
   const proof=await api.tabs.sendMessage(s.tab.id,{type:"bvAutoOffer",url:m.item.url,documentToken:m.documentToken},{frameId:0});
   if(!proof||proof.documentToken!==m.documentToken||!proof.item||proof.item.kind!=="video"||proof.item.url!==m.item.url||!bvSourceGate(now.url,proof.item))return null;
   return proof;
 };
 const proof=await validate();if(!proof)return {ignored:true};
 // Canonical page identity is sender pathname, not a caller-supplied title/page string.
 const page=urlOf(live.url),id="done:v2:"+await hash(origin+"\n"+page.pathname+"\n"+proof.item.url);
 const legacy="done:"+await hash(origin+"\n"+page.pathname+"|"+proof.title+"\n"+proof.item.url);
 const cache=await api.storage.local.get([id,legacy]);
 for(const k of [id,legacy]){const old=cache[k];if(old){const d=await api.downloads.search({id:old});if(d.some(x=>!canRetryAuto(x))){if(k===legacy&&!cache[id])await api.storage.local.set({[id]:old});return {duplicate:true};}}}
 if(!await freeSlots())return {busy:true};
 const still=await validate();if(!still)return {ignored:true};
 try{
  const n=await trackedDownload(api,{url:still.item.url,filename:pathFor(c.root,c.area||still.area,still.item.title,"video",still.item.url),conflictAction:"uniquify",saveAs:false},bvOriginProof(live.url,still.item));
  await api.storage.local.set({[id]:n});return {id:n};
 }catch(e){return {terminal:true,error:String(e.message||e)};}
}
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==="queueStatus"){pendingMessage(m,s).then(reply,e=>reply({error:String(e.message||e)}));return true;}if(!["auto","batch","enqueue","queueList","queueCancel","queueClear","queueRetry"].includes(m?.type))return false;const w=queue.then(()=>m.type==="batch"?processBatch(m,s):m.type==="auto"?process(m,s):pendingMessage(m,s));queue=w.catch(()=>{});w.then(reply,e=>reply({error:String(e.message||e)}));return true;});

const menu=(globalThis.chrome||api).contextMenus;
api.runtime.onInstalled.addListener(()=>{menu.removeAll(()=>{if((globalThis.chrome||api).runtime.lastError)return;menu.create({id:"bv-direct",title:"BAIXAR VIDEOS — Baixar arquivo / Download file",contexts:["link","image"]},()=>{void (globalThis.chrome||api).runtime.lastError;});});});
menu.onClicked.addListener((info,tab)=>{if(info.menuItemId!=="bv-direct"||!tab?.id)return;const url=info.linkUrl||info.srcUrl;if(!urlOf(url))return;(async()=>{
 const page=tab.url,origin=urlOf(page)?.origin;if(!origin||tab.incognito||(info.frameId??0)!==0||info.pageUrl!==page)return;const key="site:"+origin,c=(await api.storage.local.get(key))[key]||{};
 let d=null;try{await api.scripting.executeScript({target:{tabId:tab.id},files:["core.js","content.js"]});d=await api.tabs.sendMessage(tab.id,{type:"scan"});}catch{}
 const item=d?.items?.find(v=>v.url===url);const k=item?.kind;if(!item||!bvSourceGate(page,item)||(await api.tabs.get(tab.id)).url!==page)return;
 if(k==="video"||k==="audio")return; // media playback goes through the normal protected-media checks
 await trackedDownload(api,{url,filename:pathFor(c.root,c.area||d?.area||urlOf(origin).hostname,item?.title||fileTitle(url,"",info.selectionText),k,url,item?.hint),saveAs:false,conflictAction:"uniquify"},bvOriginProof(page,item));
 })().catch(async()=>{try{await api.action.setBadgeText({tabId:tab.id,text:"!"});}catch{}});});

async function freeSlots(){const active=await api.downloads.search({state:"in_progress"});return batchSlots(active.filter(d=>d.byExtensionId===api.runtime.id).length);}
async function freshCandidates(tabId,page,documentToken){
 const before=await api.tabs.get(tabId);
 if(before.url!==page)throw Error("Page changed");
 const result=await api.tabs.sendMessage(tabId,{type:"scan"},{frameId:0});
 const after=await api.tabs.get(tabId);
 if(after.url!==page||!Array.isArray(result?.items)||typeof documentToken!=="string"||result.documentToken!==documentToken)throw Error("Page changed or scan unavailable");
 return result.items;
}
async function freshVisualCandidates(tabId,sourcePage,documentToken){
 const before=await api.tabs.get(tabId),p=urlOf(sourcePage),live=urlOf(before.url);
 if(before.incognito||!p||!live||p.origin!==live.origin)throw Error("Aba mudou de origem; reabra a pagina.");
 const result=await api.tabs.sendMessage(tabId,{type:"scan",visualProof:true},{frameId:0});
 const after=await api.tabs.get(tabId);
 if(after.incognito||urlOf(after.url)?.origin!==p.origin||!Array.isArray(result?.items)||result.documentToken!==documentToken||result.queueProtocol!==BV_QUEUE_PROTOCOL)throw Error("Documento mudou ou extensao antiga; atualize a pagina e reabra o painel.");
 return {page:after.url,items:result.items.filter(v=>v.kind==="image")};
}
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type!=="bvQueueProtocol"||s.id!==api.runtime.id)return false;reply({protocol:BV_QUEUE_PROTOCOL,build:BV_QUEUE_BUILD,manifest:api.runtime.getManifest().version});return true;});
async function processBatch(m,s){
 if(!deskSender(s,api.runtime.id,api.runtime.getURL("popup.html"),m.tabId)||!Array.isArray(m.items)||m.items.length>1000)return {error:"Invalid batch sender"};
 const live=await api.tabs.get(m.tabId);if(live.url!==m.page)return {error:"Page changed"};
 const plan=admitScanned(m.items,await freshCandidates(m.tabId,m.page,m.documentToken),m.page);
 const started=[],failed=plan.rejected,deferred=[],details=plan.rejected.length?["Arquivo fora da busca atual, cache expirado ou origem nao autorizada. Atualize e selecione novamente."]:[];let slots=await freeSlots();
 for(const v of plan.accepted){
  if((await api.tabs.get(m.tabId)).url!==m.page){failed.push(v.index);continue;}
  if(!urlOf(v.url)||!validRelativePath(v.filename)){failed.push(v.index);continue;}
  if(slots<=0){deferred.push(v.index);continue;}
  try{const fresh=await freshCandidates(m.tabId,m.page,m.documentToken);const item=fresh.find(x=>x.url===v.url);const format=imageConversionFor(item,m.format);const id=await trackedDownload(api,{url:v.url,filename:v.filename,conflictAction:"uniquify",saveAs:false,...(format?{imageFormat:format}:{})},bvOriginProof(m.page,item));started.push({index:v.index,id});slots--;}catch(e){failed.push(v.index);details.push(String(e?.message||e).slice(0,160));}
 }
 return {started,failed,deferred,details};
}

if(typeof importScripts==="function")importScripts("pending.js");

api.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading'||change.url)api.action.setBadgeText({tabId:id,text:''}).catch(()=>{});});

// Local confirmation only; no extra permission or network request.
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type!=="bvHealth"||s.id!==api.runtime.id||s.url!==api.runtime.getURL("instalado.html"))return false;reply({ok:true,version:api.runtime.getManifest().version});return false;});
// R3: no automatic tab on installation/update; diagnostic remains available on demand.

// Optional, per-tab diagnostics. No request headers, body, cookies, keys or hidden URLs are stored.
const networkSessions=new Map();const NET_TTL=10*60*1000;
function networkSession(id){const s=networkSessions.get(id);if(s&&s.expires>Date.now())return s;if(s)networkSessions.delete(id);return null;}
function networkObserve(d){
 const s=networkSession(d.tabId);if(!s)return;
 // 0.5.0: manifestos HLS/DASH de qualquer servidor desta aba entram numa lista separada (só memória, nunca baixa sozinho).
 if(d.method==="GET"&&(d.statusCode===200||d.statusCode===206)&&globalThis.BVStreams){const ct=(d.responseHeaders||[]).find(h=>String(h.name).toLowerCase()==="content-type")?.value;const k=BVStreams.manifestKind(d.url,ct);if(k&&urlOf(d.url))s.streams=BVStreams.remember(s.streams,{url:d.url,kind:k,at:Date.now()},50);}
 if(d.frameId!==0||d.method!=="GET"||urlOf(d.url)?.origin!==s.origin||d.initiator!==s.origin)return;
 const info=responseMediaInfo(d.responseHeaders,d.statusCode);if(!info)return;
 s.counts[info.category]=Math.min(100000,s.counts[info.category]+1);
 // Only enrich a file already admitted by the ordinary DOM scan. Never create a download candidate from network traffic.
 if(info.bytes!==null&&s.known.has(d.url)&&info.category!=="stream")s.sizes.set(d.url,info.bytes);
}
function attachNetwork(){try{if(api.webRequest?.onHeadersReceived&&!api.webRequest.onHeadersReceived.hasListener(networkObserve))api.webRequest.onHeadersReceived.addListener(networkObserve,{urls:["http://*/*","https://*/*"]},["responseHeaders"]);}catch{}}
attachNetwork();
api.permissions.onAdded.addListener(attachNetwork);
api.permissions.onRemoved.addListener(()=>networkSessions.clear());
api.tabs.onRemoved.addListener(id=>networkSessions.delete(id));
api.tabs.onUpdated.addListener((id,change)=>{if(change.url||change.status==="loading")networkSessions.delete(id);});
api.runtime.onMessage.addListener((m,s,reply)=>{
 if(!["bvNetStart","bvNetStatus","bvNetStop"].includes(m?.type))return false;
 if(!deskSender(s,api.runtime.id,api.runtime.getURL("popup.html"),m.tabId))return false;
 (async()=>{
  if(m.type==="bvNetStop"){networkSessions.delete(m.tabId);return {active:false};}
  const tab=await api.tabs.get(m.tabId),u=urlOf(tab.url);
  if(tab.incognito||!u||tab.url!==m.page)return {active:false};
  const pattern=u.protocol+"//"+u.hostname+"/*";
  if(!await api.permissions.contains({permissions:["webRequest"],origins:[pattern]}))return {active:false};
  let n=networkSession(m.tabId);
  if(m.type==="bvNetStart"){
   attachNetwork();if(!api.webRequest?.onHeadersReceived?.hasListener(networkObserve))return {active:false,error:"webRequest indisponível"};
   n={origin:u.origin,page:tab.url,expires:Date.now()+NET_TTL,counts:{media:0,document:0,stream:0},known:new Set(),sizes:new Map(),streams:[]};networkSessions.set(m.tabId,n);
  }
  if(!n||n.page!==tab.url)return {active:false};
  const scan=await api.tabs.sendMessage(m.tabId,{type:"scan"},{frameId:0});
  if(!Array.isArray(scan?.items)||scan.documentToken!==m.documentToken||(await api.tabs.get(m.tabId)).url!==m.page){networkSessions.delete(m.tabId);return {active:false};}
  n.known=new Set(scan.items.filter(v=>!v.protected&&urlOf(v.url)?.origin===n.origin).map(v=>v.url));
  for(const u of n.sizes.keys())if(!n.known.has(u))n.sizes.delete(u);
  return {active:true,counts:{...n.counts},sizes:[...n.sizes].map(([url,bytes])=>({url,bytes}))};
 })().then(reply,e=>reply({active:false,error:String(e.message||e)}));return true;
});

// Only counts from authorized top-level documents; never starts downloads.
api.runtime.onMessage.addListener((m,s,reply)=>{
 if(m?.type!=="bvBadge"||s.id!==api.runtime.id||s.frameId!==0||!s.tab||s.tab.incognito)return false;
 if(typeof m.count!=="string"||!/^(?:[1-9][0-9]?|99\+)?$/.test(m.count))return false;
 (async()=>{const u=urlOf(s.url),tab=await api.tabs.get(s.tab.id);if(!u||tab.url!==s.url)return {ok:false};const k="bvScan:"+u.origin,p=await api.storage.local.get([k,"bvScanAll"]);if(p[k]!==true&&p.bvScanAll!==true)return {ok:false};if(!await api.permissions.contains({origins:[u.protocol+"//"+u.hostname+"/*"]}))return {ok:false};await api.action.setBadgeText({tabId:tab.id,text:m.count});return {ok:true};})().then(reply,()=>reply({ok:false}));return true;
});

// 0.5.0: lista de streams vistos na rede para o painel do popup (sem cookies, cabeçalhos ou chaves).
api.runtime.onMessage.addListener((m,s,reply)=>{
 if(m?.type!=="bvNetStreams")return false;
 if(!deskSender(s,api.runtime.id,api.runtime.getURL("popup.html"),m.tabId))return false;
 const n=networkSession(m.tabId);
 reply(n&&n.page===m.page?{active:true,streams:(n.streams||[]).map(x=>({url:x.url,kind:x.kind}))}:{active:false});return false;
});

// 0.6.1 · MODO CAÇADOR — refeito depois do teste real na Rocketseat (21/12/2026, 20:22) em que o 0.6.0 ficou
// em "lendo playlist…". O que o Video Hunter faz e o 0.6.0 não fazia (achado pelo RIP lendo o que o próprio
// Video Hunter gravou nessa página: frameId 274, type "other", CDN vz-….b-cdn.net, duração e tamanho por qualidade):
//  1. permissão de rede e acesso a todos os sites desde a instalação → já vem LIGADO, sem botão e sem pedir nada;
//  2. a playlist é lida no SERVICE WORKER (não no popup), assim que passa pela rede, com fila e prazo;
//  3. NÃO força Referer da página (o player está num iframe de outro domínio; Referer errado é recusado);
//  4. o resultado (qualidades, duração, tamanho, cifrado ou erro) fica guardado na lista da aba;
//     o popup só mostra, nunca fica esperando.
// Guarda só endereço, tipo, tamanho e o resultado da leitura; sem cookies nem cabeçalhos.
const HUNT="bvHunter";let hunterOn=true;
const hunterReady=api.storage.local.get(HUNT).then(v=>{hunterOn=v[HUNT]!==false;}).catch(()=>{});
api.storage.onChanged.addListener((c,area)=>{if(area==="local"&&c[HUNT])hunterOn=c[HUNT].newValue!==false;});
const huntKey=id=>"bvHunt:"+id;
const huntStore=api.storage.session||api.storage.local;
let huntChain=Promise.resolve();
const huntSerial=fn=>{const p=huntChain.then(fn);huntChain=p.catch(()=>{});return p;};
async function huntGet(tabId){const k=huntKey(tabId);return (await huntStore.get(k))[k]||[];}
async function huntSet(tabId,list){await huntStore.set({[huntKey(tabId)]:list});}
function huntBadge(tabId,list){const n=list.filter(x=>(x.kind==="hls"||x.kind==="dash"||x.kind==="video")&&!x.dentroDe).length;api.action.setBadgeText({tabId,text:n?(n>99?"99+":String(n)):""}).catch(()=>{});}
async function huntUpdate(tabId,url,patch){return huntSerial(async()=>{const list=await huntGet(tabId);const i=list.findIndex(x=>x.url===url);if(i<0)return;list[i]=Object.assign({},list[i],patch);await huntSet(tabId,list);huntBadge(tabId,list);});}
/* leitura com prazo: nunca fica pendurada */
async function huntFetchText(url,ms){
 const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),ms||15000);
 try{
  const prazo=new Promise((_,no)=>ctl.signal.addEventListener("abort",()=>no(Object.assign(Error("prazo"),{name:"AbortError"}))));
  const r=await Promise.race([fetch(url,{cache:"no-store",signal:ctl.signal}),prazo]);
  if(!r.ok)throw Error("servidor respondeu "+r.status);
  const txt=await Promise.race([r.text(),prazo]);if(txt.length>BVStreams.MAX_TEXT)throw Error("playlist grande demais");return txt;
 }catch(e){throw Error(e.name==="AbortError"?"sem resposta em "+Math.round((ms||15000)/1000)+" s":String(e.message||e));}
 finally{clearTimeout(t);}
}
function huntLabel(v,url){if(v&&v.height)return v.height+"p";const m=/(\d{3,4})p\b/i.exec(url||"");return m?m[1]+"p":"única";}
async function huntMedia(url,bandwidth){
 const m=BVStreams.mediaSegments(await huntFetchText(url),url);
 return {duration:m.duration,segments:m.segments.length,ext:m.ext,cifrado:m.encryption!=="NONE"?m.encryption:"",byterange:m.byterange,
  bytes:BVStreams.estimateBytes(bandwidth,m.duration)};
}
async function huntAnalyze(tabId,entry){
 try{
  if(entry.kind==="dash"){const d=BVStreams.parseMPD(await huntFetchText(entry.url));return huntUpdate(tabId,entry.url,{estado:"ok",qualidades:[{label:d.protected?"DASH com DRM":"DASH",url:entry.url,bloqueado:true,nota:d.protected?"protegido (DRM): não baixa":"DASH ainda não baixa por aqui"}]});}
  const info=BVStreams.parseM3U8(await huntFetchText(entry.url),entry.url);
  if(info.kind==="master"){
   const qs=info.variants.slice(0,10).map(v=>({label:huntLabel(v,v.url),url:v.url,bandwidth:v.bandwidth,width:v.width,height:v.height}));
   await huntUpdate(tabId,entry.url,{estado:"lendo",tipo:"mestre",qualidades:qs});
   // as playlists de cada qualidade que também passarem pela rede ficam escondidas (pertencem a esta)
   await huntSerial(async()=>{const list=await huntGet(tabId);for(const x of list)if(qs.some(q=>q.url===x.url))x.dentroDe=entry.url;await huntSet(tabId,list);huntBadge(tabId,list);});
   const out=[];
   for(const q of qs){try{out.push(Object.assign({},q,await huntMedia(q.url,q.bandwidth)));}catch(e){out.push(Object.assign({},q,{bloqueado:true,nota:String(e.message||e)}));}}
   return huntUpdate(tabId,entry.url,{estado:"ok",qualidades:out});
  }
  const m=await huntMedia(entry.url,0);
  if(!m.bytes&&m.segments){try{const r=await fetch(BVStreams.mediaSegments(await huntFetchText(entry.url),entry.url).segments[0],{method:"HEAD",cache:"no-store"});const n=Number(r.headers.get("content-length"));if(n>0)m.bytes=n*m.segments;}catch{}}
  return huntUpdate(tabId,entry.url,{estado:"ok",tipo:"qualidade",qualidades:[Object.assign({label:huntLabel(null,entry.url),url:entry.url},m)]});
 }catch(e){return huntUpdate(tabId,entry.url,{estado:"erro",erro:String(e.message||e)});}
}
function hunterRecord(d){
 if(d.tabId<0||d.method!=="GET"||!(d.statusCode===200||d.statusCode===206)||!globalThis.BVStreams)return;
 if(d.type==="main_frame"){huntSerial(()=>huntStore.remove(huntKey(d.tabId)));api.action.setBadgeText({tabId:d.tabId,text:""}).catch(()=>{});return;}
 const hs=d.responseHeaders||[],h=n=>hs.find(x=>String(x.name).toLowerCase()===n)?.value;
 const kind=BVStreams.classifyResponse(d.url,h("content-type"),d.type);if(!kind)return;
 const len=Number(h("content-length"));if(kind!=="hls"&&kind!=="dash"&&len>0&&len<300*1024)return;
 const entry={url:d.url,kind,bytes:len>0?len:null,frame:d.frameId,initiator:typeof d.initiator==="string"?d.initiator:"",at:Date.now(),estado:kind==="hls"||kind==="dash"?"observado":"ok"};
 huntSerial(async()=>{
  const list=await huntGet(d.tabId);if(list.some(x=>x.url===d.url))return false;
  const mestre=list.find(x=>(x.qualidades||[]).some(q=>q.url===d.url));if(mestre)entry.dentroDe=mestre.url;
  const novo=BVStreams.remember(list,entry,80);await huntSet(d.tabId,novo);huntBadge(d.tabId,novo);return !mestre;
 }).catch(()=>{});
}
function hunterListener(d){hunterReady.then(()=>{if(hunterOn)hunterRecord(d);});}
function attachHunter(){try{if(api.webRequest?.onHeadersReceived&&!api.webRequest.onHeadersReceived.hasListener(hunterListener))api.webRequest.onHeadersReceived.addListener(hunterListener,{urls:["<all_urls>"]},["responseHeaders"]);}catch{}}
attachHunter();
api.permissions.onAdded.addListener(attachHunter);
api.tabs.onRemoved.addListener(id=>{huntStore.remove(huntKey(id)).catch(()=>{});});
api.runtime.onMessage.addListener((m,s,reply)=>{
 if(!["bvHuntList","bvHuntClear","bvHuntStatus","bvHuntRetry"].includes(m?.type)||s.id!==api.runtime.id)return false;
 if(!String(s.url||"").startsWith(api.runtime.getURL("")))return false;
 (async()=>{
  await hunterReady;
  const perm=!!api.webRequest?.onHeadersReceived&&await api.permissions.contains({permissions:["webRequest"],origins:["<all_urls>"]}).catch(()=>false);
  if(m.type==="bvHuntStatus")return {on:hunterOn,perm};
  if(!Number.isSafeInteger(m.tabId))return {on:hunterOn,perm,items:[]};
  if(m.type==="bvHuntClear"){await huntStore.remove(huntKey(m.tabId));return {on:hunterOn,perm,items:[]};}
  if(m.type==="bvHuntRetry")return {error:"Observacao de rede nao autoriza acesso; use a pagina oficial."};
  return {on:hunterOn,perm,items:await huntGet(m.tabId)};
 })().then(reply,e=>reply({error:String(e.message||e)}));return true;
});

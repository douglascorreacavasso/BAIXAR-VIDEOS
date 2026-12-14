if(typeof importScripts==="function")importScripts("core.js");
const api=globalThis.browser||globalThis.chrome;
let queue=Promise.resolve();
async function hash(s){const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,"0")).join("");}
async function process(m,s){const origin=urlOf(s.url)?.origin;if(!origin||s.frameId!==0||!s.tab)return {ignored:true};const key="site:"+origin,c=(await api.storage.local.get(key))[key];if(!c?.enabled||m.item?.protected||kind(m.item?.url)!=="video")return {ignored:true};const v=m.item,id="done:"+await hash(origin+"\n"+m.page+"\n"+v.url);const old=(await api.storage.local.get(id))[id];if(old){const d=await api.downloads.search({id:old});if(d.some(x=>!canRetryAuto(x)))return {duplicate:true};}if(!await freeSlots())return {busy:true};const n=await trackedDownload(api,{url:v.url,filename:pathFor(c.root,c.area||m.area,v.title,"video",v.url),conflictAction:"uniquify",saveAs:false});await api.storage.local.set({[id]:n});return {id:n};}
api.runtime.onMessage.addListener((m,s,reply)=>{if(!["auto","batch","enqueue","queueList","queueCancel","queueClear","queueRetry"].includes(m?.type))return false;const w=queue.then(()=>m.type==="batch"?processBatch(m,s):m.type==="auto"?process(m,s):pendingMessage(m,s));queue=w.catch(()=>{});w.then(reply,e=>reply({error:String(e.message||e)}));return true;});

const menu=(globalThis.chrome||api).contextMenus;
api.runtime.onInstalled.addListener(()=>{menu.removeAll(()=>{if((globalThis.chrome||api).runtime.lastError)return;menu.create({id:"bv-direct",title:"BAIXAR VIDEOS — Baixar arquivo / Download file",contexts:["link","image"]},()=>{void (globalThis.chrome||api).runtime.lastError;});});});
menu.onClicked.addListener((info,tab)=>{if(info.menuItemId!=="bv-direct"||!tab?.id)return;const url=info.linkUrl||info.srcUrl;if(!urlOf(url))return;(async()=>{
 const origin=urlOf(info.pageUrl||tab.url)?.origin;if(!origin)return;const key="site:"+origin,c=(await api.storage.local.get(key))[key]||{};
 let d=null;try{await api.scripting.executeScript({target:{tabId:tab.id},files:["core.js","content.js"]});d=await api.tabs.sendMessage(tab.id,{type:"scan"});}catch{}
 const item=d?.items?.find(v=>v.url===url);const k=item?.kind||kind(url);if(!k||(!item&&!ext(url))){await trackedDownload(api,{url,saveAs:true,conflictAction:"uniquify"});return;}
 if(k==="video"||k==="audio")return; // media playback goes through the normal protected-media checks
 await trackedDownload(api,{url,filename:pathFor(c.root,c.area||d?.area||urlOf(origin).hostname,item?.title||fileTitle(url,"",info.selectionText),k,url,item?.hint),saveAs:false,conflictAction:"uniquify"});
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
async function processBatch(m,s){
 if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html")||s.tab||!Array.isArray(m.items)||m.items.length>1000)return {error:"Invalid batch sender"};
 const live=await api.tabs.get(m.tabId);if(live.url!==m.page)return {error:"Page changed"};
 const plan=admitScanned(m.items,await freshCandidates(m.tabId,m.page,m.documentToken));
 const started=[],failed=plan.rejected,deferred=[];let slots=await freeSlots();
 for(const v of plan.accepted){
  if((await api.tabs.get(m.tabId)).url!==m.page){failed.push(v.index);continue;}
  if(!urlOf(v.url)||!validRelativePath(v.filename)){failed.push(v.index);continue;}
  if(slots<=0){deferred.push(v.index);continue;}
  try{const id=await trackedDownload(api,{url:v.url,filename:v.filename,conflictAction:"uniquify",saveAs:false});started.push({index:v.index,id});slots--;}catch{failed.push(v.index);}
 }
 return {started,failed,deferred};
}

if(typeof importScripts==="function")importScripts("pending.js");

api.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading'||change.url)api.action.setBadgeText({tabId:id,text:''}).catch(()=>{});});

// Local confirmation only; no extra permission or network request.
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type!=="bvHealth"||s.id!==api.runtime.id||s.url!==api.runtime.getURL("instalado.html"))return false;reply({ok:true,version:api.runtime.getManifest().version});return false;});
api.runtime.onInstalled.addListener(details=>{if(details.reason==="install"||details.reason==="update")api.tabs.create({url:api.runtime.getURL("instalado.html")}).catch(()=>{});});

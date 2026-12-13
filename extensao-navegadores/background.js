if(typeof importScripts==="function")importScripts("core.js");
const api=globalThis.browser||globalThis.chrome;
let queue=Promise.resolve();
async function hash(s){const a=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,"0")).join("");}
async function process(m,s){const origin=urlOf(s.url)?.origin;if(!origin||s.frameId!==0||!s.tab)return {ignored:true};const key="site:"+origin,c=(await api.storage.local.get(key))[key];if(!c?.enabled||m.item?.protected||kind(m.item?.url)!=="video")return {ignored:true};const v=m.item,id="done:"+await hash(origin+"\n"+m.page+"\n"+v.url);const old=(await api.storage.local.get(id))[id];if(old){const d=await api.downloads.search({id:old});if(d.some(x=>x.state==="in_progress"||(x.state==="complete"&&x.exists!==false)))return {duplicate:true};}const n=await api.downloads.download({url:v.url,filename:pathFor(c.root,c.area||m.area,v.title,"video",v.url),conflictAction:"uniquify",saveAs:false});await api.storage.local.set({[id]:n});return {id:n};}
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type!=="auto")return false;const w=queue.then(()=>process(m,s));queue=w.catch(()=>{});w.then(reply,e=>reply({error:String(e.message||e)}));return true;});

const menu=api.contextMenus;
api.runtime.onInstalled.addListener(()=>{menu.create({id:"bv-direct",title:"BAIXAR VIDEOS — Baixar arquivo / Download file",contexts:["link","image"]});});
menu.onClicked.addListener((info,tab)=>{if(info.menuItemId!=="bv-direct"||!tab?.id)return;const url=info.linkUrl||info.srcUrl;if(!urlOf(url))return;(async()=>{
 const origin=urlOf(info.pageUrl||tab.url)?.origin;if(!origin)return;const key="site:"+origin,c=(await api.storage.local.get(key))[key]||{};
 let d=null;try{await api.scripting.executeScript({target:{tabId:tab.id},files:["core.js","content.js"]});d=await api.tabs.sendMessage(tab.id,{type:"scan"});}catch{}
 const item=d?.items?.find(v=>v.url===url);const k=item?.kind||kind(url);if(!k||(!item&&!ext(url))){await api.downloads.download({url,saveAs:true,conflictAction:"uniquify"});return;}
 if(k==="video"||k==="audio")return; // media playback goes through the normal protected-media checks
 await api.downloads.download({url,filename:pathFor(c.root,c.area||d?.area||urlOf(origin).hostname,item?.title||fileTitle(url,"",info.selectionText),k,url,item?.hint),saveAs:false,conflictAction:"uniquify"});
 })().catch(async()=>{try{await api.action.setBadgeText({tabId:tab.id,text:"!"});}catch{}});});

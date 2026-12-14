(()=>{if(globalThis.__bvx)return;globalThis.__bvx=true;const api=globalThis.browser||globalThis.chrome,encrypted=new WeakSet(),sent=new WeakMap();
const documentToken=crypto.randomUUID?.()||String(Date.now())+Math.random();
const title=()=>document.querySelector('h1')?.innerText?.trim()||document.title||'Aula';
function area(){const crumbs=[...document.querySelectorAll('.breadcrumb a,[aria-label="breadcrumb"] a,[aria-label="Breadcrumb"] a')].map(x=>x.innerText?.trim()).filter(x=>x&&!/^(home|início|inicio|dashboard)$/i.test(x)&&x!==title());return crumbs.length?[...new Set(crumbs)].slice(-5):[document.querySelector('h2')?.innerText?.trim()||location.hostname];}

function docs(){const out=[document],seen=new Set(out);for(let i=0;i<out.length&&out.length<32;i++){for(const frame of out[i].querySelectorAll("iframe,frame")){try{const d=frame.contentDocument;if(d&&!seen.has(d)&&d.location.origin===location.origin){seen.add(d);out.push(d);if(out.length>=32)break;}}catch{}}}return out;}
function timingEvidence(doc,url,tag){try{return bestEvidence(doc.defaultView.performance.getEntriesByName(url,"resource").slice(-20),tag);}catch{return null;}}
function restrictedMedia(v){return !!(v.mediaKeys||encrypted.has(v)||v.srcObject||v.controlsList?.contains("nodownload")||String(v.getAttribute("controlslist")||"").toLowerCase().split(/\s+/).includes("nodownload"));}
function media(v){
 const tag=v.localName;if(restrictedMedia(v))return null;
 const url=v.currentSrc||v.src||"";if(!urlOf(url))return null;
 const source=[...v.querySelectorAll("source[src]")].find(s=>s.src===url);
 const evidence=timingEvidence(v.ownerDocument,url,tag);
 const declared=source?.type||"";
 const format=directMediaFormat(url,tag,declared||evidence?.mime||"");if(!format)return null;
 const poster=tag==="video"?urlOf(v.poster):null;
 return {url,kind:tag,format,evidence:declared?"source":evidence?"timing":"extension",title:v.getAttribute("title")||v.getAttribute("aria-label")||fileTitle(url,"",title()),protected:false,poster:poster?.href||null,height:tag==="video"&&v.videoHeight>0?v.videoHeight:null,duration:Number.isFinite(v.duration)?v.duration:null};
}
function scan(){const map=new Map(),documents=docs(),blocked=new Set();pruneDocuments(documents);for(const doc of documents)for(const v of doc.querySelectorAll("video,audio"))if(restrictedMedia(v)){for(const u of [v.currentSrc,v.src,...[...v.querySelectorAll("source[src]")].map(s=>s.src)])if(urlOf(u))blocked.add(u);}const add=(url,k,t,hint="",meta={})=>{if(k&&urlOf(url)&&!blocked.has(url)&&map.size<1000&&!map.has(url))map.set(url,{url,kind:k,title:t||fileTitle(url,hint,""),hint,...meta});};let unsupported=0,embedded=0,encryptedCapable=0;
 for(const doc of documents){
  watchDocument(doc);
  for(const v of doc.querySelectorAll("video,audio")){
   const m=media(v);
   if(m){add(m.url,m.kind,m.title,"media."+m.format,m);continue;}
   if(v.currentSrc||v.src||restrictedMedia(v)){unsupported++;continue;}
   let found=false;
   for(const s of v.querySelectorAll("source[src]")){
    const format=directMediaFormat(s.src,v.localName,s.type);if(!format)continue;
    add(s.src,v.localName,fileTitle(s.src,"",title()),"media."+format,{format,protected:false});found=true;
   }
   if(!found)unsupported++;
  }
  for(const frame of doc.querySelectorAll("iframe,frame")){
   let accessible=false;try{accessible=documents.includes(frame.contentDocument);}catch{}
   if(accessible||!urlOf(frame.src))continue;
   const hint=embeddedPlayerHint(frame.title,frame.getAttribute("allow"),frame.hasAttribute("allowfullscreen"));
   if(hint){embedded++;if(hint.encryptedCapable)encryptedCapable++;}
  }
  for(const a of doc.querySelectorAll("a[href]")){const hint=a.getAttribute("download")||"",k=kind(a.href,a.hasAttribute("download"),hint);if(k!=="video"&&k!=="audio")add(a.href,k,fileTitle(a.href,hint,a.innerText?.trim()),hint);else if(a.hasAttribute("download")&&typeFor(ext(a.href))===k)add(a.href,k,fileTitle(a.href,hint,a.innerText?.trim()),hint,{format:ext(a.href),evidence:"download-link"});}
  for(const e of doc.querySelectorAll("object[data],embed[src],iframe[src]")){const u=e.data||e.src;if(ext(u)==="pdf")add(u,"file",fileTitle(u,"",e.title));}
  for(const i of doc.images){const u=i.currentSrc||i.src;const e=timingEvidence(doc,u,"image"),format=kind(u)==="image"?ext(u):e?.format;if(format)add(u,"image",i.alt?.trim()||fileTitle(u,"",""),"image."+format,{format,evidence:e?"timing":"extension",width:i.naturalWidth||null,height:i.naturalHeight||null});}
 }
 return {documentToken,items:[...map.values()],area:area(),title:title(),unsupported,embedded,encryptedCapable,frames:documents.length,selection:String(getSelection()||"").slice(0,100000)};
}
const ports=new Set(),watched=new Map();let changeTimer=null;
function notify(){if(!ports.size||changeTimer!==null)return;changeTimer=setTimeout(()=>{changeTimer=null;for(const p of ports){try{p.postMessage({type:"bvChanged"});}catch{ports.delete(p);}}},120);}
function watchDocument(doc){if(watched.has(doc))return;
 const encrypt=e=>{if(e.target?.localName==="video"||e.target?.localName==="audio"){encrypted.add(e.target);notify();}};
 doc.addEventListener("encrypted",encrypt,true);
 const events=["loadedmetadata","durationchange","load","emptied","resize"];
 const changed=e=>{if(["video","audio","source","img","iframe","frame"].includes(e.target?.localName))notify();};
 for(const event of events)doc.addEventListener(event,changed,true);
 const observer=new MutationObserver(notify);observer.observe(doc,{subtree:true,childList:true,attributes:true,attributeFilter:["src","srcset","poster","type","href","download"]});
 let performanceObserver=null;try{const P=doc.defaultView.PerformanceObserver;if(P){performanceObserver=new P(list=>{if(list.getEntries().some(e=>["video","audio","img"].includes(e.initiatorType)))notify();});performanceObserver.observe({type:"resource"});}}catch{performanceObserver=null;}watched.set(doc,{observer,performanceObserver,encrypt,changed,events});
}
function pruneDocuments(documents){const active=new Set(documents);for(const [doc,w] of watched){if(!active.has(doc)){w.observer.disconnect();w.performanceObserver?.disconnect();doc.removeEventListener("encrypted",w.encrypt,true);for(const event of w.events)doc.removeEventListener(event,w.changed,true);watched.delete(doc);}}}
api.runtime.onConnect.addListener(port=>{if(port.name!=="bvLive"||port.sender?.id!==api.runtime.id)return;ports.add(port);port.onDisconnect.addListener(()=>ports.delete(port));notify();});
watchDocument(document);
let checking=false;async function check(){if(checking||document.visibilityState!=='visible')return;checking=true;try{for(const v of document.querySelectorAll('video')){if(v.paused||v.ended||v.readyState<2||v.currentTime<1)continue;const item=media(v);if(!item||item.kind!=='video')continue;const stamp=location.pathname+'\n'+title()+'\n'+item.url;if(sent.get(v)===stamp)continue;sent.set(v,stamp);try{const r=await api.runtime.sendMessage({type:'auto',item,area:area(),page:location.pathname+'|'+title()});if(r?.ignored||r?.error||r?.busy||!r)sent.delete(v);}catch{sent.delete(v);}}}finally{checking=false;}}
function parseSize(status,encoding,range,length){if(status!==200||range||encoding&&encoding.toLowerCase()!=="identity"||typeof length!=="string"||!/^\d+$/.test(length))return null;const n=Number(length);return Number.isSafeInteger(n)&&n>=0?n:null;}
async function measureSizes(urls){if(!Array.isArray(urls))return {sizes:[]};const allowed=new Set(scan().items.map(v=>v.url));const valid=[...new Set(urls)].filter(u=>typeof u==="string"&&allowed.has(u)&&urlOf(u)?.origin===location.origin).slice(0,6);const sizes=[];for(const url of valid){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),2500);try{const r=await fetch(url,{method:"HEAD",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",signal:controller.signal});const bytes=parseSize(r.status,r.headers.get("content-encoding"),r.headers.get("content-range"),r.headers.get("content-length"));const type=(r.headers.get("content-type")||"").toLowerCase();if(bytes!==null&&!type.includes("text/html"))sizes.push({url,bytes});}catch{}finally{clearTimeout(timer);}}return {sizes};}
let timer=null;async function configure(){const key='site:'+location.origin,c=(await api.storage.local.get(key))[key];if(c?.enabled&&!timer){timer=setInterval(check,3000);check();}else if(!c?.enabled&&timer){clearInterval(timer);timer=null;}}
api.storage.onChanged.addListener((c,s)=>{if(s==='local'&&c['site:'+location.origin])configure().catch(()=>{});});
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==="bvSizes"){if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html"))return false;measureSizes(m.urls).then(reply,()=>reply({sizes:[]}));return true;}if(m?.type==='scan'){reply(scan());return true;}if(m?.type==='pageText'){reply({text:String(document.querySelector('main,article,[role="main"]')?.innerText||document.body?.innerText||'').slice(0,1000000),area:area(),title:title()});return true;}return false;});configure().catch(()=>{});})();

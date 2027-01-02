(()=>{if(globalThis.__bvx)return;globalThis.__bvx=true;const api=globalThis.browser||globalThis.chrome,encrypted=new WeakSet();let sent=new WeakMap();
const documentToken=crypto.randomUUID?.()||String(Date.now())+Math.random();let selectionRevision=0;const controlIds=new WeakMap();let nextControlId=0;let visibleControls=new Map();let motionSamples=new WeakMap();const bvImageCache=new Map(),bvCacheSelection=new Set(),bvExactVisualProofs=new Map();let bvCacheActive=false,bvCacheTimer=null,bvCacheOrigin=location.origin;
const title=()=>document.querySelector('h1')?.innerText?.trim()||document.title||'Aula';
function area(){const crumbs=[...document.querySelectorAll('.breadcrumb a,[aria-label="breadcrumb"] a,[aria-label="Breadcrumb"] a')].map(x=>x.innerText?.trim()).filter(x=>x&&!/^(home|início|inicio|dashboard)$/i.test(x)&&x!==title());return crumbs.length?[...new Set(crumbs)].slice(-5):[document.querySelector('h2')?.innerText?.trim()||location.hostname];}

function docs(){const out=[document],seen=new Set(out);for(let i=0;i<out.length&&out.length<32;i++){for(const frame of out[i].querySelectorAll("iframe,frame")){try{const d=frame.contentDocument;if(d&&!seen.has(d)&&d.location.origin===location.origin){seen.add(d);out.push(d);if(out.length>=32)break;}}catch{}}}return out;}
function timingEvidence(doc,url,tag){try{return bestEvidence(doc.defaultView.performance.getEntriesByName(url,"resource").slice(-20),tag);}catch{return null;}}
function restrictedMedia(v){return !!(v.mediaKeys||encrypted.has(v)||v.srcObject||v.controlsList?.contains("nodownload")||String(v.getAttribute("controlslist")||"").toLowerCase().split(/\s+/).includes("nodownload"));}
function mediaContext(doc){const elements=[...doc.querySelectorAll("video,audio")];const weights=elements.map(v=>{try{const r=v.getBoundingClientRect();return {kind:v.localName,visible:!!v.getClientRects().length,area:r.width*r.height};}catch{return {kind:v.localName,visible:false,area:0};}});return {primary:elements[dominantMediaIndex(weights)],heading:doc.querySelector("main h1,article h1,h1")?.textContent||"",page:doc.querySelector('meta[property="og:title"]')?.content||doc.title||""};}
function mediaTitle(v,url,ctx){ctx=ctx||mediaContext(v.ownerDocument);const a=v.closest("article"),fig=v.closest("figure");const local=a&&a.querySelectorAll("video,audio").length===1?a.querySelector("h1,h2,h3")?.textContent:"";return pickTitle({element:[v.getAttribute("title"),v.getAttribute("aria-label")].find(meaningfulTitle),caption:fig?.querySelector("figcaption")?.textContent,heading:local||(ctx.primary===v?ctx.heading:""),primary:ctx.primary===v,page:ctx.page,fallback:fileTitle(url,"","")});}
function animatedPreview(v){return v.localName==="video"&&!restrictedMedia(v)&&(v.muted||v.defaultMuted)&&(v.loop||v.autoplay)&&(!Number.isFinite(v.duration)||v.duration<=30)&&largeVisualLink(v);}
function media(v,ctx){
 const tag=v.localName;if(restrictedMedia(v))return null;
 const url=v.currentSrc||v.src||"";if(!urlOf(url))return null;
 const source=[...v.querySelectorAll("source[src]")].find(s=>s.src===url);
 const evidence=timingEvidence(v.ownerDocument,url,tag);
 const declared=source?.type||"";
 const format=directMediaFormat(url,tag,declared||evidence?.mime||"");if(!format)return null;
 const poster=tag==="video"?urlOf(v.poster):null;const animated=animatedPreview(v);
 return {url,kind:tag,format,evidence:declared?"source":evidence?"timing":"extension",bytes:observedBytes(v.ownerDocument,url),...mediaTitle(v,url,ctx),protected:false,animatedPreview:animated,visibleVideo:animated&&v.readyState>=2&&v.ownerDocument===document,width:animated&&v.videoWidth>0?v.videoWidth:null,poster:poster?.href||null,height:tag==="video"&&v.videoHeight>0?v.videoHeight:null,duration:Number.isFinite(v.duration)?v.duration:null};
}
function largeVisual(el){try{const r=el.getBoundingClientRect(),style=el.ownerDocument.defaultView.getComputedStyle(el);return visualEligible(r.width,r.height,!!el.getClientRects().length&&style.visibility==="visible"&&style.display!=="none"&&style.opacity!=="0"&&!el.closest('[hidden],[aria-hidden="true"]'));}catch{return false;}}
function visualStats(roots){
 const result={canvas:0,imageMotion:0,cssMotion:0,examined:0};if(document.visibilityState!=="visible")return result;
 const now=performance.now(),animations=new Set();
 for(const root of roots){
  for(const el of root.querySelectorAll("canvas,img,svg")){if(result.examined>=200)break;result.examined++;if(!largeVisual(el))continue;
   if(el.localName==="canvas")result.canvas++;
   if(el.localName==="img"){const a=motionWindow(motionSamples.get(el),now,false);motionSamples.set(el,a);if(sustainedMotion(a))result.imageMotion++;}
   try{if(el.getAnimations().some(a=>a.playState==="running"))animations.add(el);}catch{}
  }
  if(result.examined>=200)break;
 }
 for(const doc of roots.filter(r=>!r.host)){try{for(const a of doc.getAnimations().slice(0,100)){const el=a.effect?.target;if(el&&a.playState==="running"&&largeVisual(el))animations.add(el);if(animations.size>=100)break;}}catch{}if(animations.size>=100)break;}
 result.cssMotion=animations.size;return result;
}
function scanDirectMediaDesk(v,ctx,add){
   const m=media(v,ctx);
   if(m){add(m.url,m.kind,m.title,"media."+m.format,m);return true;}
   if(v.currentSrc||v.src||restrictedMedia(v))return false;
   let found=false;
   for(const s of v.querySelectorAll("source[src]")){
    const format=directMediaFormat(s.src,v.localName,s.type);if(!format)continue;
    const named=mediaTitle(v,s.src,ctx);add(s.src,v.localName,named.title,"media."+format,{...named,format,protected:false});found=true;
   }
   return found;

}
function scanVideoDesk(v,ctx,add){return v.localName==="video"&&scanDirectMediaDesk(v,ctx,add);}
function scanAudioDesk(v,ctx,add){return v.localName==="audio"&&scanDirectMediaDesk(v,ctx,add);}
function largeVisualLink(el){
 try{
  if(el.closest('[hidden],[aria-hidden="true"],[inert]'))return false;
  const rect=el.getBoundingClientRect();
  if(rect.width<=0||rect.height<=0||!el.getClientRects().length)return false;
  for(let n=el;n;){
   const style=n.ownerDocument.defaultView.getComputedStyle(n);
   if(style.display==="none"||style.visibility!=="visible"||Number(style.opacity)===0)return false;
   const root=n.getRootNode();n=n.parentElement||(root?.host||null);
  }
  return true;
 }catch{return false;}
}
function observedBytes(doc,url){try{const entries=doc.defaultView.performance.getEntriesByName(url,"resource");for(let i=entries.length-1;i>=0;i--){const e=entries[i];if(e.responseStatus===200&&Number.isSafeInteger(e.decodedBodySize)&&e.decodedBodySize>0)return e.decodedBodySize;}}catch{}return null;}
function scanImageDesk(doc,owner,add){
 for(const i of doc.querySelectorAll("img")){
  const u=i.currentSrc||i.src,e=timingEvidence(owner,u,"image"),format=e?.format==="gif"?"gif":kind(u)==="image"?ext(u):e?.format||"";
  const label=[i.alt,i.title,i.getAttribute("aria-label")].filter(Boolean).join(" ");
  const loaded=i.isConnected&&i.complete&&i.naturalWidth>0&&i.naturalHeight>0;const visible=loaded&&owner===document&&largeVisualLink(i);
  if(urlOf(u)&&(format||visible)){const title=i.alt?.trim()||fileTitle(u,"",""),hint=format?"image."+format:"",meta={format,evidence:e?"timing":format?"extension":"loaded-image",width:i.naturalWidth||null,height:i.naturalHeight||null,bytes:observedBytes(owner,u),photo:photoEvidence(label,format),previewRestricted:urlOf(u)?.hostname==="plus.unsplash.com",loadedPreview:visible&&i.currentSrc===u,visibleImage:visible};add(u,"image",title,hint,meta);if(bvCacheActive){const observed={url:u,kind:"image",title,hint,...meta},now=Date.now();if(bvCacheRemember(bvImageCache,location.href,observed,now)){bvExactVisualProofs.delete(u);bvExactVisualProofs.set(u,{item:observed,at:now});bvCachePrune(bvExactVisualProofs,now);}}}
 }
}
/* Only backgrounds linked to a positively observed resource; never fetch to discover. */
function scanGifBackgrounds(root,owner,add){
 if(owner!==document)return;
 let count=0;
 for(const el of root.querySelectorAll("*")){
  if(++count>2500)break;
  const bg=owner.defaultView.getComputedStyle(el).backgroundImage;
  if(!bg||bg==="none"||!largeVisualLink(el))continue;
  for(const match of bg.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)]*))\s*\)/g)){
   let u;try{u=new URL((match[1]||match[2]||match[3]).trim(),owner.baseURI).href;}catch{continue;}
   if(!urlOf(u))continue;
   const entries=owner.defaultView.performance.getEntriesByName(u,"resource");
   const hit=entries.findLast(e=>e.responseStatus===200||e.decodedBodySize>0);
   if(!hit)continue;
   const mime=String(hit.contentType||"").split(";")[0].toLowerCase();
   const format=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/avif":"avif","image/svg+xml":"svg","image/bmp":"bmp"})[mime]||(typeFor(ext(u))==="image"&&(!mime||mime.startsWith("image/"))?ext(u):"");
   if(!format)continue;
   add(u,"image",el.getAttribute("aria-label")||el.title||fileTitle(u,"",""),"image."+format,{format,evidence:"loaded-background",previewRestricted:urlOf(u)?.hostname==="plus.unsplash.com",visibleImage:true,photo:false});
  }
 }
}
function scanModelDesk(doc,add){
 // Só o que a própria página declara: visualizador <model-viewer>, A-Frame e links. Nada é tirado da memória de um visualizador.
 for(const e of doc.querySelectorAll("model-viewer,a-asset-item[src],a-gltf-model[src],object[data],embed[src]")){
  const nome=e.getAttribute("alt")||e.getAttribute("title")||"";
  for(const a of ["src","ios-src","data"]){let u;try{u=new URL(e.getAttribute(a)||"",e.baseURI).href;}catch{continue;}if(typeFor(ext(u))==="model")add(u,"model",nome.trim()||fileTitle(u,"",""),"",{format:ext(u),evidence:"viewer"});}
 }
}
function sketchfabs(roots){const s=new Set([sketchfabUid(location.href)]);for(const r of roots)for(const f of r.querySelectorAll("iframe[src],a[href*='sketchfab.com']"))s.add(sketchfabUid(f.src||f.href));s.delete(null);return [...s].slice(0,12);}
function scanDocumentDesk(doc,add){
 for(const e of doc.querySelectorAll("object[data],embed[src],iframe[src]")){const u=e.data||e.src;if(ext(u)==="pdf")add(u,"file",fileTitle(u,"",e.title));}
}
let picked=null,pickedPage="",pickerStop=null;
function scan(){const map=new Map(),documents=docs(),roots=openRoots(documents),blocked=new Set();pruneDocuments(roots);for(const doc of roots)for(const v of doc.querySelectorAll("video,audio"))if(restrictedMedia(v)){for(const u of [v.currentSrc,v.src,...[...v.querySelectorAll("source[src]")].map(s=>s.src)])if(urlOf(u))blocked.add(u);}const add=(url,k,t,hint="",meta={})=>{if(k&&urlOf(url)&&!blocked.has(url)&&map.size<1000){if(!map.has(url))map.set(url,{url,kind:k,title:t||fileTitle(url,hint,""),hint,...meta});else if(k==="image"&&map.get(url).kind==="image"){if(meta.format==="gif")Object.assign(map.get(url),{format:"gif",hint:"image.gif",evidence:meta.evidence||"extension",photo:false});else if(meta.photo===true)Object.assign(map.get(url),{photo:true,width:meta.width,height:meta.height});if(meta.visibleImage===true)Object.assign(map.get(url),{visibleImage:true,width:meta.width,height:meta.height});if(meta.previewRestricted===true)map.get(url).previewRestricted=true;if(meta.loadedPreview===true)Object.assign(map.get(url),{loadedPreview:true,width:meta.width,height:meta.height});}}};let unsupported=0,animatedWithoutDirect=0,embedded=0,encryptedCapable=0;const materials=new Map(),controls=new Map(),playlists=new Map();visibleControls=new Map();
 for(const doc of roots){
  watchDocument(doc);const owner=doc.ownerDocument||doc;const ctx=mediaContext(owner);if(doc!==owner)ctx.primary=null;
  for(const v of doc.querySelectorAll("video,audio")){if(!(v.localName==="video"?scanVideoDesk(v,ctx,add):scanAudioDesk(v,ctx,add))){unsupported++;if(animatedPreview(v))animatedWithoutDirect++;}}
  for(const frame of doc.querySelectorAll("iframe,frame")){
   let accessible=false;try{accessible=documents.includes(frame.contentDocument);}catch{}
   if(accessible||!urlOf(frame.src))continue;
   const hint=embeddedPlayerHint(frame.title,frame.getAttribute("allow"),frame.hasAttribute("allowfullscreen"));
   if(hint){embedded++;if(hint.encryptedCapable)encryptedCapable++;}
  }
  for(const a of doc.querySelectorAll("a[href]")){
   const u=a.href,hint=a.getAttribute("download")||"",explicit=a.hasAttribute("download"),k=kind(u,explicit,hint),label=a.innerText?.trim()||a.getAttribute("aria-label")||a.title||"";
   const named=pickTitle({element:a.getAttribute("title")||a.getAttribute("aria-label"),caption:label,fallback:fileTitle(u,hint,"")});
   const visibleOffer=explicit&&largeVisualLink(a);
   const playlist=declaredPlaylist(u,owner.location.href,visibleOffer);if(playlist&&!blocked.has(u)&&playlists.size<32)playlists.set(playlist,{url:playlist,title:named.title});
   if(k&&k!=="video"&&k!=="audio"&&(!explicit||typeFor(ext(u))||typeFor(suffix(hint))))add(u,k,meaningfulTitle(label)||fileTitle(u,hint,""),hint);
   else if(explicit&&k&&typeFor(ext(u))===k)add(u,k,named.title,hint,{...named,format:ext(u),evidence:"download-link"});
   if(!map.has(u)&&urlOf(u)&&!blocked.has(u)&&materials.size<200&&a.getClientRects().length&&(materialLabel(label)||attachmentName(label)||explicit))materials.set(u,{url:u,title:meaningfulTitle(label)||"Material"});
  }
  for(const el of doc.querySelectorAll("button,[role=button],[role=link],a:not([href])")){
   if(controls.size>=80)break;
   if(el.matches("a[href]"))continue;
   const label=el.innerText?.trim()||el.getAttribute("aria-label")||el.title||"";
   const section=el.closest("section,article,[role=tabpanel]");
   const context=section?.querySelector("h1,h2,h3,h4,[role=heading]")?.textContent||section?.getAttribute("aria-label")||"";
   const visible=!!el.getClientRects().length&&!el.closest('[hidden],[aria-hidden="true"]'),disabled=!!el.disabled||el.getAttribute("aria-disabled")==="true";const name=materialControlLabel(label,context,visible,disabled)||(visible&&!disabled?attachmentName(label):"");
   if(!name)continue;
   if(!controlIds.has(el))controlIds.set(el,"control-"+(++nextControlId));
   const key=controlIds.get(el);visibleControls.set(key,el);controls.set(key,{key,title:name});
  }
  scanDocumentDesk(doc,add);scanModelDesk(doc,add);scanImageDesk(doc,owner,add);scanGifBackgrounds(doc,owner,add);
 }
 const current=[...map.values()];const cacheItems=bvCacheActive?bvCacheItems(bvImageCache,location.href,current,Date.now()):current;for(const key of bvCacheSelection)if(!bvImageCache.has(key))bvCacheSelection.delete(key);
 return {documentToken,queueProtocol:BV_QUEUE_PROTOCOL,cacheSelected:[...bvCacheSelection],cacheCount:cacheItems.filter(v=>v.cachedImage).length,cacheTotal:bvCacheActive?bvImageCache.size:0,sketchfab:sketchfabs(roots),inspection:inspection(current),items:cacheItems,area:area(),title:title(),materials:[...materials.values()].filter(v=>!map.has(v.url)&&!blocked.has(v.url)),controls:[...controls.values()],playlists:[...playlists.values()],unsupported,animatedWithoutDirect,embedded,encryptedCapable,frames:documents.length,shadowRoots:roots.length-documents.length,visual:visualStats(roots),selection:String(getSelection()||"").slice(0,100000)};
}
const ports=new Set(),watched=new Map();let changeTimer=null,badgeTimer=null,badgeEnabled=false,lastBadge=null,lastBadgeAt=0,lastBadgePage="";
function bvCacheSweep(){if(!bvCacheActive||document.visibilityState!=="visible"||bvCacheTimer!==null)return;bvCacheTimer=setTimeout(()=>{bvCacheTimer=null;if(location.origin!==bvCacheOrigin){bvImageCache.clear();bvCacheSelection.clear();bvExactVisualProofs.clear();bvCacheActive=false;return;}if(bvCacheActive)scanImageDesk(document,document,()=>{});},180);}
function notify(){bvCacheSweep();scheduleBadge();if(!ports.size||changeTimer!==null)return;changeTimer=setTimeout(()=>{changeTimer=null;for(const p of ports){try{p.postMessage({type:"bvChanged"});}catch{ports.delete(p);}}},120);}
function watchDocument(doc){if(watched.has(doc))return;
 const encrypt=e=>{if(e.target?.localName==="video"||e.target?.localName==="audio"){encrypted.add(e.target);notify();}};
 doc.addEventListener("encrypted",encrypt,true);
 const events=["loadedmetadata","loadeddata","durationchange","load","emptied","resize"];
 const changed=e=>{if(bvCacheActive&&doc===document&&e.target?.localName==="img"&&e.type==="load")scanImageDesk({querySelectorAll:()=>[e.target]},document,()=>{});if(["video","audio","source","img","iframe","frame"].includes(e.target?.localName))notify();};
 for(const event of events)doc.addEventListener(event,changed,true);
 const observer=new MutationObserver(records=>{if(ports.size&&document.visibilityState==='visible'){const now=performance.now();for(const r of records.slice(0,200)){if(r.type==='attributes'&&r.target.localName==='img'&&['src','srcset'].includes(r.attributeName))motionSamples.set(r.target,motionWindow(motionSamples.get(r.target),now,true));}}notify();});observer.observe(doc,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:["src","srcset","poster","type","href","download","title","aria-label","content","controlslist","hidden","aria-hidden","aria-disabled","disabled","style","class","sizes","media","loading"]});
 let performanceObserver=null;try{const P=(doc.ownerDocument||doc).defaultView.PerformanceObserver;if(P&&!doc.host){performanceObserver=new P(list=>{if(list.getEntries().some(e=>["video","audio","img","css","link"].includes(e.initiatorType)))notify();});performanceObserver.observe({type:"resource"});}}catch{performanceObserver=null;}watched.set(doc,{observer,performanceObserver,encrypt,changed,events});
}
function pruneDocuments(documents){const active=new Set(documents);for(const [doc,w] of watched){if(!active.has(doc)){w.observer.disconnect();w.performanceObserver?.disconnect();doc.removeEventListener("encrypted",w.encrypt,true);for(const event of w.events)doc.removeEventListener(event,w.changed,true);watched.delete(doc);}}}
api.runtime.onConnect.addListener(port=>{if(port.name!=="bvLive"||port.sender?.id!==api.runtime.id)return;ports.add(port);port.onDisconnect.addListener(()=>{ports.delete(port);if(!ports.size)motionSamples=new WeakMap();});notify();});
watchDocument(document);
function scheduleBadge(){if(!badgeEnabled||badgeTimer!==null)return;badgeTimer=setTimeout(async()=>{badgeTimer=null;if(!badgeEnabled||!document.body)return;try{const result=scan(),count=badgeCount(result);if(count!==lastBadge||location.href!==lastBadgePage||Date.now()-lastBadgeAt>30000){const r=await api.runtime.sendMessage({type:"bvBadge",count});if(r?.ok){lastBadge=count;lastBadgePage=location.href;lastBadgeAt=Date.now();}}}catch{}},750);}
async function configureBadge(){const k="bvScan:"+location.origin,p=await api.storage.local.get([k,"bvScanAll"]);badgeEnabled=!api.extension?.inIncognitoContext&&(p[k]===true||p.bvScanAll===true);lastBadge=null;if(badgeEnabled)scheduleBadge();else if(badgeTimer!==null){clearTimeout(badgeTimer);badgeTimer=null;}}
api.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&(changes["bvScan:"+location.origin]||changes.bvScanAll))configureBadge().catch(()=>{});});
document.addEventListener("DOMContentLoaded",scheduleBadge,{once:true});window.addEventListener("pageshow",()=>{lastBadge=null;scheduleBadge();});window.addEventListener("popstate",()=>{lastBadge=null;scheduleBadge();});
window.addEventListener("scroll",bvCacheSweep,{passive:true});window.addEventListener("pagehide",()=>{bvImageCache.clear();bvCacheSelection.clear();bvExactVisualProofs.clear();bvCacheActive=false;if(bvCacheTimer!==null){clearTimeout(bvCacheTimer);bvCacheTimer=null;}if(badgeTimer!==null){clearTimeout(badgeTimer);badgeTimer=null;}});
configureBadge().catch(()=>{});
function videoThumbnails(urls){
 const wanted=new Set((Array.isArray(urls)?urls:[]).filter(u=>typeof u==="string").slice(0,12)),out=[];
 if(!wanted.size)return out;
 for(const root of openRoots(docs()))for(const v of root.querySelectorAll("video")){
  const u=v.currentSrc||v.src;if(!wanted.has(u)||restrictedMedia(v)||v.readyState<2||v.seeking||v.error||(urlOf(u)?.origin!==v.ownerDocument.location.origin&&!["anonymous","use-credentials"].includes(v.crossOrigin))||!media(v))continue;
  const dim=thumbnailDimensions(v.videoWidth,v.videoHeight);if(!dim)continue;
  const canvas=v.ownerDocument.createElement("canvas");[canvas.width,canvas.height]=dim;
  try{
   const ctx=canvas.getContext("2d");if(!ctx)continue;
   ctx.drawImage(v,0,0,...dim);
   // Re-encode only an already admitted direct frame; never retry a security exception.
   let jpeg=canvas.toDataURL("image/jpeg",.72);
   if(jpeg.length>65536)jpeg=canvas.toDataURL("image/jpeg",.45);
   if(!restrictedMedia(v)&&(v.currentSrc||v.src)===u&&validThumbnailJpeg(jpeg)){out.push({url:u,jpeg});wanted.delete(u);}
  }catch{}finally{canvas.width=0;canvas.height=0;}
  if(!wanted.size)return out;
 }return out;
}
function activeAutoVideo(v){
 if(document.visibilityState!=="visible"||v.ownerDocument!==document||!v.isConnected||v.paused||v.ended||v.readyState<2||v.currentTime<1||restrictedMedia(v)||v.closest("[hidden],[aria-hidden=true]"))return null;
 const rect=v.getBoundingClientRect(),style=getComputedStyle(v);
 if(rect.width<16||rect.height<16||rect.bottom<=0||rect.right<=0||rect.top>=innerHeight||rect.left>=innerWidth||style.display==="none"||style.visibility!=="visible"||Number(style.opacity)===0)return null;
 const item=media(v);return item?.kind==="video"&&bvSourceGate(location.href,item)?item:null;
}
function freshAutoOffer(url,token){
 if(token!==documentToken||typeof url!=="string")return {documentToken,item:null};
 for(const v of document.querySelectorAll("video")){
  const item=activeAutoVideo(v);if(item?.url===url){
   const fresh=scan().items.find(x=>x.url===url&&x.kind==="video"&&bvSourceGate(location.href,x));if(fresh)return {documentToken,item:fresh,title:title(),area:area()};
  }
 }
 return {documentToken,item:null};
}
let checking=false;async function check(){
 if(checking||document.visibilityState!=="visible")return;checking=true;
 try{for(const v of document.querySelectorAll("video")){
   const item=activeAutoVideo(v);if(!item)continue;
   const stamp=location.pathname+"\n"+item.url;if(sent.get(v)===stamp)continue;
   sent.set(v,stamp);
   try{const r=await api.runtime.sendMessage({type:"auto",item,documentToken});if(r?.ignored||r?.busy||!r||(!r.terminal&&r.error))sent.delete(v);}
   catch{sent.delete(v);}
 }}finally{checking=false;}
}
function parseSize(status,encoding,range,length){if(status!==200||range||encoding&&encoding.toLowerCase()!=="identity"||typeof length!=="string"||!/^\d+$/.test(length))return null;const n=Number(length);return Number.isSafeInteger(n)&&n>=0?n:null;}
async function measureSizes(urls){if(!Array.isArray(urls))return {sizes:[]};const allowed=new Set(scan().items.map(v=>v.url));const valid=[...new Set(urls)].filter(u=>typeof u==="string"&&allowed.has(u)&&urlOf(u)?.origin===location.origin).slice(0,6);const sizes=[];for(const url of valid){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),2500);try{const r=await fetch(url,{method:"HEAD",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",signal:controller.signal});const bytes=parseSize(r.status,r.headers.get("content-encoding"),r.headers.get("content-range"),r.headers.get("content-length"));const type=(r.headers.get("content-type")||"").toLowerCase();if(bytes!==null&&!type.includes("text/html"))sizes.push({url,bytes});}catch{}finally{clearTimeout(timer);}}return {sizes};}
let timer=null;async function configure(){const key='site:'+location.origin,c=(await api.storage.local.get(key))[key];if(c?.enabled&&!timer){timer=setInterval(check,3000);check();}else if(!c?.enabled&&timer){clearInterval(timer);timer=null;sent=new WeakMap();}}
api.storage.onChanged.addListener((c,s)=>{if(s==='local'&&c['site:'+location.origin])configure().catch(()=>{});});

function pageWord(){
 const blocks=[];let chars=0,imgBytes=0,images=0,nodes=0,omitted=0,truncated=false,runs=[],current={};
 const flush=()=>{if(runs.some(r=>r.text.trim()))blocks.push({type:"paragraph",...current,runs});runs=[];current={};};
 function text(t,el,code){if(!t)return;let x=code?t:t.replace(/\s+/g," ");if(!code&&!runs.length)x=x.trimStart();if(chars+x.length>750000){x=x.slice(0,750000-chars);truncated=true;}if(!x)return;chars+=x.length;const s=el.ownerDocument.defaultView.getComputedStyle(el),rgb=s.color.match(/\d+/g)?.slice(0,3).map(Number)||[32,32,32];const st={font:code?"Consolas":s.fontFamily.split(",")[0].replace(/["']/g,"").trim(),size:Math.round(parseFloat(s.fontSize)*1.5)||22,bold:Number(s.fontWeight)>=600||s.fontWeight==="bold",italic:s.fontStyle==="italic",underline:s.textDecorationLine.includes("underline"),color:rgb.every(x=>x>175)?"202020":rgb.map(n=>Math.min(255,n).toString(16).padStart(2,"0")).join("")};const prev=runs.at(-1);if(prev&&Object.keys(st).every(k=>prev[k]===st[k]))prev.text+=x;else runs.push({...st,text:x});}
 function image(el){flush();const alt=(el.alt||el.title||"Imagem").slice(0,200);try{if(images>=80||!el.complete||!el.naturalWidth||!el.naturalHeight||el.naturalWidth*el.naturalHeight>20000000)throw Error("indisponível");const scale=Math.min(1,1200/el.naturalWidth,1200/el.naturalHeight),cv=el.ownerDocument.createElement("canvas");cv.width=Math.max(1,Math.round(el.naturalWidth*scale));cv.height=Math.max(1,Math.round(el.naturalHeight*scale));try{const g=cv.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);g.drawImage(el,0,0,cv.width,cv.height);const data=cv.toDataURL("image/jpeg",.82).split(",")[1];if(!data||imgBytes+data.length>4*1048576)throw Error("limite");imgBytes+=data.length;images++;blocks.push({type:"image",data,width:cv.width,height:cv.height,alt});}finally{cv.width=0;cv.height=0;}}catch{omitted++;blocks.push({type:"paragraph",runs:[{text:"[Imagem não incorporada: "+alt+"]",italic:true}]});}}
 function walk(n,code=false,depth=0){if(++nodes>30000||depth>100||chars>=750000||blocks.length>=10000){truncated=true;return;}if(n.nodeType===3){if(n.parentElement)text(n.nodeValue,n.parentElement,code);return;}if(n.nodeType!==1)return;const tag=n.localName;if(["script","style","noscript","template","input","textarea","select","button","video","audio","canvas","iframe","object","embed"].includes(tag)||n.hidden||n.getAttribute("aria-hidden")==="true")return;const s=n.ownerDocument.defaultView.getComputedStyle(n);if(s.display==="none"||s.visibility==="hidden"||s.visibility==="collapse"||s.opacity==="0")return;if(tag==="img"){image(n);return;}if(tag==="br"){text("\n",n,true);return;}const heading=/^h[1-6]$/.test(tag)?Number(tag[1]):0;const block=heading||/^(p|div|section|article|main|header|footer|aside|li|blockquote|pre|tr|figure|figcaption|dl|dt|dd)$/.test(tag)||["block","flex","grid","list-item","table-row"].includes(s.display);
 if(block){flush();current={heading,align:s.textAlign==="justify"?"both":s.textAlign,code:code||tag==="pre"};if(tag==="li"){const p=n.parentElement;const mark=p?.localName==="ol"?([...p.children].filter(x=>x.localName==="li").indexOf(n)+1)+". ":"• ";text(mark,n,true);}}
 const pre=code||tag==="pre"||tag==="code"||s.whiteSpace.startsWith("pre");for(const child of n.childNodes){if(chars>=750000||nodes>=30000||blocks.length>=10000){truncated=true;break;}walk(child,pre,depth+1);}if(tag==="td"||tag==="th")text("\t",n,true);if(block)flush();}
 if(document.body)walk(document.body);flush();return {documentToken,title:title(),area:area(),blocks,images,omitted,truncated};
}


/* User-driven DOM inspector. Restricts the ordinary scan; never extracts hidden stream URLs. */
function inspection(items){
 if(!picked)return null;
 if(!picked.isConnected||pickedPage!==location.href){picked=null;return null;}
 const el=picked,tag=el.localName,urls=new Set(),mediaEls=[];
 const addNode=n=>{
  if(["video","audio"].includes(n.localName)){mediaEls.push(n);if(restrictedMedia(n))return;const m=media(n);if(m)urls.add(m.url);else if(!n.src&&!n.currentSrc)for(const s of n.querySelectorAll("source[src]")){if(directMediaFormat(s.src,n.localName,s.type))urls.add(s.src);}}
  else if(n.localName==="img")urls.add(n.currentSrc||n.src);
  else if(n.localName==="a")urls.add(n.href);
  else if(["object","embed","iframe","frame"].includes(n.localName))urls.add(n.data||n.src);
 };
 addNode(el);
 const roots=openRoots(el.shadowRoot?[el,el.shadowRoot]:[el],32,8000);
 let seen=0;for(const root of roots){for(const n of root.querySelectorAll("video,audio,img,a[href],object,embed,iframe,frame")){if(++seen>300)break;addNode(n);}if(seen>300)break;}
 let accessible=false;if(["iframe","frame"].includes(tag)){try{const doc=el.contentDocument;if(doc&&doc.location.origin===location.origin){accessible=true;for(const n of doc.querySelectorAll("video,audio,img,a[href],object,embed")){if(++seen>300)break;addNode(n);}}}catch{}}
 const admitted=scopedItems(items,[...urls]);
 const restricted=mediaEls.some(restrictedMedia);
 const type=inspectorType(tag,accessible,restricted,admitted.length>0);
 const r=el.getBoundingClientRect();
 return {tag:String(tag||"element").slice(0,40),type,frameOrigin:type==="external"?urlOf(el.src)?.origin||null:null,framePath:type==="external"?urlOf(el.src)?.pathname||null:null,selectionRevision,count:admitted.length,urls:admitted.map(v=>v.url),width:Math.max(0,Math.round(r.width)),height:Math.max(0,Math.round(r.height))};
}
function startPicker(){
 if(pickerStop)pickerStop();
 const host=document.createElement("div");host.style.cssText="position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:auto!important;cursor:crosshair!important;background:transparent!important;";
 const shadow=host.attachShadow({mode:"closed"}),layer=document.createElement("div"),box=document.createElement("div"),tip=document.createElement("div");
 layer.style.cssText="position:absolute;inset:0;cursor:crosshair;";box.style.cssText="position:fixed;pointer-events:none;border:2px solid #42ead3;background:#42ead322;box-sizing:border-box;display:none;";
 tip.style.cssText="position:fixed;top:12px;left:50%;transform:translateX(-50%);padding:12px 18px;background:#101827;color:#fff;font:14px system-ui;border:1px solid #42ead3;border-radius:8px;pointer-events:none;max-width:85vw;";
 tip.textContent="Aponte para o elemento desejado • clique para marcar • Esc para cancelar";
 shadow.append(layer,box,tip);document.documentElement.append(host);
 let target=null,deadline,frame=0,last=null;
 function hit(x,y){
  host.style.setProperty("pointer-events","none","important");layer.style.pointerEvents="none";
  try{let el=document.elementFromPoint(x,y);for(let i=0;i<12&&el?.shadowRoot;i++){const n=el.shadowRoot.elementFromPoint?.(x,y);if(!n||n===el)break;el=n;}
   if(!el||el===host)return null;
   const semantic=el.closest("video,audio,iframe,frame,img,canvas,svg,object,embed,a[href]");if(semantic)return semantic;
   // A small overlay/control can sit above a player. Prefer a visible media element at the pointer, within a nearby ancestor.
   for(let p=el,i=0;p&&i<4;p=p.parentElement,i++){if(p===document.body||p===document.documentElement)break;const hits=[...p.querySelectorAll("video,audio,iframe,canvas")].slice(0,24).filter(n=>{const r=n.getBoundingClientRect();return r.width>=120&&r.height>=80&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});if(hits.length===1)return hits[0];}
   return el;
  }finally{host.style.setProperty("pointer-events","auto","important");layer.style.pointerEvents="auto";}
 }
 function paint(e){last={x:e.clientX,y:e.clientY};if(frame)return;frame=requestAnimationFrame(()=>{frame=0;target=hit(last.x,last.y);if(!target){box.style.display="none";return;}const r=target.getBoundingClientRect();Object.assign(box.style,{display:"block",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});tip.textContent="<"+target.localName+"> · "+Math.round(r.width)+" × "+Math.round(r.height)+" · clique para marcar | Esc cancela";});}
 function stop(){clearTimeout(deadline);if(frame)cancelAnimationFrame(frame);document.removeEventListener("keydown",key,true);window.removeEventListener("pagehide",stop);host.remove();pickerStop=null;}
 function key(e){if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();stop();}}
 layer.addEventListener("pointermove",paint);layer.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();const selected=hit(e.clientX,e.clientY);if(selected&&selected.isConnected){picked=selected;pickedPage=location.href;selectionRevision++;}stop();notify();if(picked){const notice=document.createElement("div");notice.style.cssText="position:fixed;top:12px;right:12px;z-index:2147483647;background:#101827;color:white;border:1px solid #42ead3;padding:12px;border-radius:8px;font:14px system-ui;pointer-events:none;";notice.textContent="Elemento marcado. Reabra BAIXAR VIDEOS para ver o diagnóstico.";document.documentElement.append(notice);setTimeout(()=>notice.remove(),3500);}});
 document.addEventListener("keydown",key,true);window.addEventListener("pagehide",stop,{once:true});deadline=setTimeout(stop,60000);pickerStop=stop;
}

api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==="bvAutoOffer"){if(s.id!==api.runtime.id||s.tab||(s.url&&s.url!==api.runtime.getURL("background.js")))return false;reply(freshAutoOffer(m.url,m.documentToken));return true;}if(m?.type==="bvPick"||m?.type==="bvClearPick"){if(!deskContentSender(s,api.runtime.id,api.runtime.getURL("popup.html"))||m.documentToken!==documentToken)return false;if(m.type==="bvPick")startPicker();else{if(pickerStop)pickerStop();picked=null;notify();}reply({ok:true});return true;}if(m?.type==="bvThumbs"){if(!deskContentSender(s,api.runtime.id,api.runtime.getURL("popup.html"))||m.documentToken!==documentToken)return false;reply({documentToken,thumbs:videoThumbnails(m.urls)});return true;}if(m?.type==="bvPageWord"){if(!deskContentSender(s,api.runtime.id,api.runtime.getURL("popup.html"))||m.documentToken!==documentToken)return false;try{reply(pageWord());}catch(e){reply({error:String(e.message||e)});}return true;}if(m?.type==="bvLocateMaterial"){if(!deskContentSender(s,api.runtime.id,api.runtime.getURL("popup.html"))||m.documentToken!==documentToken)return false;scan();const el=visibleControls.get(m.key);if(!el||!el.isConnected){reply({ok:false});return true;}el.scrollIntoView({block:"center",behavior:"auto"});el.focus({preventScroll:true});reply({ok:true});return true;}if(m?.type==="bvSizes"){if(!deskContentSender(s,api.runtime.id,api.runtime.getURL("popup.html")))return false;measureSizes(m.urls).then(reply,()=>reply({sizes:[]}));return true;}if(m?.type==='bvCacheSelection'){if(s.id!==api.runtime.id||!bvCacheActive||m.documentToken!==documentToken||!Array.isArray(m.keys)||m.keys.length>BV_IMAGE_CACHE_LIMIT)return false;bvCacheSelection.clear();for(const k of m.keys)if(typeof k==='string'&&bvImageCache.has(k))bvCacheSelection.add(k);reply({ok:true});return true;}if(m?.type==='scan'){if(s.id===api.runtime.id&&m.visualCache===true&&!api.extension?.inIncognitoContext)bvCacheActive=true;const result=scan();if(s.id===api.runtime.id&&m.visualProof===true&&bvCacheActive){bvCachePrune(bvExactVisualProofs,Date.now());const seen=new Set(result.items.map(v=>v.url));for(const {item} of bvExactVisualProofs.values())if(!seen.has(item.url)&&bvCacheIdentity(location.href,item)){result.items.push({...item,cachedImage:true});seen.add(item.url);}}reply(result);return true;}if(m?.type==='pageText'){reply({text:String(document.querySelector('main,article,[role="main"]')?.innerText||document.body?.innerText||'').slice(0,1000000),area:area(),title:title()});return true;}return false;});configure().catch(()=>{});})();

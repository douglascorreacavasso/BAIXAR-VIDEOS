(()=>{if(globalThis.__bvx)return;globalThis.__bvx=true;const api=globalThis.browser||globalThis.chrome,encrypted=new WeakSet(),sent=new WeakMap();
const documentToken=crypto.randomUUID?.()||String(Date.now())+Math.random();const controlIds=new WeakMap();let nextControlId=0;let visibleControls=new Map();let motionSamples=new WeakMap();
const title=()=>document.querySelector('h1')?.innerText?.trim()||document.title||'Aula';
function area(){const crumbs=[...document.querySelectorAll('.breadcrumb a,[aria-label="breadcrumb"] a,[aria-label="Breadcrumb"] a')].map(x=>x.innerText?.trim()).filter(x=>x&&!/^(home|início|inicio|dashboard)$/i.test(x)&&x!==title());return crumbs.length?[...new Set(crumbs)].slice(-5):[document.querySelector('h2')?.innerText?.trim()||location.hostname];}

function docs(){const out=[document],seen=new Set(out);for(let i=0;i<out.length&&out.length<32;i++){for(const frame of out[i].querySelectorAll("iframe,frame")){try{const d=frame.contentDocument;if(d&&!seen.has(d)&&d.location.origin===location.origin){seen.add(d);out.push(d);if(out.length>=32)break;}}catch{}}}return out;}
function timingEvidence(doc,url,tag){try{return bestEvidence(doc.defaultView.performance.getEntriesByName(url,"resource").slice(-20),tag);}catch{return null;}}
function restrictedMedia(v){return !!(v.mediaKeys||encrypted.has(v)||v.srcObject||v.controlsList?.contains("nodownload")||String(v.getAttribute("controlslist")||"").toLowerCase().split(/\s+/).includes("nodownload"));}
function mediaContext(doc){const elements=[...doc.querySelectorAll("video,audio")];const weights=elements.map(v=>{try{const r=v.getBoundingClientRect();return {kind:v.localName,visible:!!v.getClientRects().length,area:r.width*r.height};}catch{return {kind:v.localName,visible:false,area:0};}});return {primary:elements[dominantMediaIndex(weights)],heading:doc.querySelector("main h1,article h1,h1")?.textContent||"",page:doc.querySelector('meta[property="og:title"]')?.content||doc.title||""};}
function mediaTitle(v,url,ctx){ctx=ctx||mediaContext(v.ownerDocument);const a=v.closest("article"),fig=v.closest("figure");const local=a&&a.querySelectorAll("video,audio").length===1?a.querySelector("h1,h2,h3")?.textContent:"";return pickTitle({element:[v.getAttribute("title"),v.getAttribute("aria-label")].find(meaningfulTitle),caption:fig?.querySelector("figcaption")?.textContent,heading:local||(ctx.primary===v?ctx.heading:""),primary:ctx.primary===v,page:ctx.page,fallback:fileTitle(url,"","")});}
function media(v,ctx){
 const tag=v.localName;if(restrictedMedia(v))return null;
 const url=v.currentSrc||v.src||"";if(!urlOf(url))return null;
 const source=[...v.querySelectorAll("source[src]")].find(s=>s.src===url);
 const evidence=timingEvidence(v.ownerDocument,url,tag);
 const declared=source?.type||"";
 const format=directMediaFormat(url,tag,declared||evidence?.mime||"");if(!format)return null;
 const poster=tag==="video"?urlOf(v.poster):null;
 return {url,kind:tag,format,evidence:declared?"source":evidence?"timing":"extension",...mediaTitle(v,url,ctx),protected:false,poster:poster?.href||null,height:tag==="video"&&v.videoHeight>0?v.videoHeight:null,duration:Number.isFinite(v.duration)?v.duration:null};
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
function scan(){const map=new Map(),documents=docs(),roots=openRoots(documents),blocked=new Set();pruneDocuments(roots);for(const doc of roots)for(const v of doc.querySelectorAll("video,audio"))if(restrictedMedia(v)){for(const u of [v.currentSrc,v.src,...[...v.querySelectorAll("source[src]")].map(s=>s.src)])if(urlOf(u))blocked.add(u);}const add=(url,k,t,hint="",meta={})=>{if(k&&urlOf(url)&&!blocked.has(url)&&map.size<1000&&!map.has(url))map.set(url,{url,kind:k,title:t||fileTitle(url,hint,""),hint,...meta});};let unsupported=0,embedded=0,encryptedCapable=0;const materials=new Map(),controls=new Map();visibleControls=new Map();
 for(const doc of roots){
  watchDocument(doc);const owner=doc.ownerDocument||doc;const ctx=mediaContext(owner);if(doc!==owner)ctx.primary=null;
  for(const v of doc.querySelectorAll("video,audio")){
   const m=media(v,ctx);
   if(m){add(m.url,m.kind,m.title,"media."+m.format,m);continue;}
   if(v.currentSrc||v.src||restrictedMedia(v)){unsupported++;continue;}
   let found=false;
   for(const s of v.querySelectorAll("source[src]")){
    const format=directMediaFormat(s.src,v.localName,s.type);if(!format)continue;
    const named=mediaTitle(v,s.src,ctx);add(s.src,v.localName,named.title,"media."+format,{...named,format,protected:false});found=true;
   }
   if(!found)unsupported++;
  }
  for(const frame of doc.querySelectorAll("iframe,frame")){
   let accessible=false;try{accessible=documents.includes(frame.contentDocument);}catch{}
   if(accessible||!urlOf(frame.src))continue;
   const hint=embeddedPlayerHint(frame.title,frame.getAttribute("allow"),frame.hasAttribute("allowfullscreen"));
   if(hint){embedded++;if(hint.encryptedCapable)encryptedCapable++;}
  }
  for(const a of doc.querySelectorAll("a[href]")){
   const u=a.href,hint=a.getAttribute("download")||"",explicit=a.hasAttribute("download"),k=kind(u,explicit,hint),label=a.innerText?.trim()||a.getAttribute("aria-label")||a.title||"";
   const named=pickTitle({element:a.getAttribute("title")||a.getAttribute("aria-label"),caption:label,fallback:fileTitle(u,hint,"")});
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
  for(const e of doc.querySelectorAll("object[data],embed[src],iframe[src]")){const u=e.data||e.src;if(ext(u)==="pdf")add(u,"file",fileTitle(u,"",e.title));}
  for(const i of doc.querySelectorAll("img")){const u=i.currentSrc||i.src;const e=timingEvidence(owner,u,"image"),format=kind(u)==="image"?ext(u):e?.format;if(format)add(u,"image",i.alt?.trim()||fileTitle(u,"",""),"image."+format,{format,evidence:e?"timing":"extension",width:i.naturalWidth||null,height:i.naturalHeight||null});}
 }
 return {documentToken,items:[...map.values()],area:area(),title:title(),materials:[...materials.values()].filter(v=>!map.has(v.url)&&!blocked.has(v.url)),controls:[...controls.values()],unsupported,embedded,encryptedCapable,frames:documents.length,shadowRoots:roots.length-documents.length,visual:visualStats(roots),selection:String(getSelection()||"").slice(0,100000)};
}
const ports=new Set(),watched=new Map();let changeTimer=null,badgeTimer=null,badgeEnabled=false,lastBadge=null,lastBadgeAt=0,lastBadgePage="";
function notify(){scheduleBadge();if(!ports.size||changeTimer!==null)return;changeTimer=setTimeout(()=>{changeTimer=null;for(const p of ports){try{p.postMessage({type:"bvChanged"});}catch{ports.delete(p);}}},120);}
function watchDocument(doc){if(watched.has(doc))return;
 const encrypt=e=>{if(e.target?.localName==="video"||e.target?.localName==="audio"){encrypted.add(e.target);notify();}};
 doc.addEventListener("encrypted",encrypt,true);
 const events=["loadedmetadata","loadeddata","durationchange","load","emptied","resize"];
 const changed=e=>{if(["video","audio","source","img","iframe","frame"].includes(e.target?.localName))notify();};
 for(const event of events)doc.addEventListener(event,changed,true);
 const observer=new MutationObserver(records=>{if(ports.size&&document.visibilityState==='visible'){const now=performance.now();for(const r of records.slice(0,200)){if(r.type==='attributes'&&r.target.localName==='img'&&['src','srcset'].includes(r.attributeName))motionSamples.set(r.target,motionWindow(motionSamples.get(r.target),now,true));}}notify();});observer.observe(doc,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:["src","srcset","poster","type","href","download","title","aria-label","content","controlslist","hidden","aria-hidden","aria-disabled","disabled"]});
 let performanceObserver=null;try{const P=(doc.ownerDocument||doc).defaultView.PerformanceObserver;if(P&&!doc.host){performanceObserver=new P(list=>{if(list.getEntries().some(e=>["video","audio","img"].includes(e.initiatorType)))notify();});performanceObserver.observe({type:"resource"});}}catch{performanceObserver=null;}watched.set(doc,{observer,performanceObserver,encrypt,changed,events});
}
function pruneDocuments(documents){const active=new Set(documents);for(const [doc,w] of watched){if(!active.has(doc)){w.observer.disconnect();w.performanceObserver?.disconnect();doc.removeEventListener("encrypted",w.encrypt,true);for(const event of w.events)doc.removeEventListener(event,w.changed,true);watched.delete(doc);}}}
api.runtime.onConnect.addListener(port=>{if(port.name!=="bvLive"||port.sender?.id!==api.runtime.id)return;ports.add(port);port.onDisconnect.addListener(()=>{ports.delete(port);if(!ports.size)motionSamples=new WeakMap();});notify();});
watchDocument(document);
function scheduleBadge(){if(!badgeEnabled||badgeTimer!==null)return;badgeTimer=setTimeout(async()=>{badgeTimer=null;if(!badgeEnabled||!document.body)return;try{const result=scan(),count=badgeCount(result);if(count!==lastBadge||location.href!==lastBadgePage||Date.now()-lastBadgeAt>30000){const r=await api.runtime.sendMessage({type:"bvBadge",count});if(r?.ok){lastBadge=count;lastBadgePage=location.href;lastBadgeAt=Date.now();}}}catch{}},750);}
async function configureBadge(){const k="bvScan:"+location.origin,p=await api.storage.local.get([k,"bvScanAll"]);badgeEnabled=!api.extension?.inIncognitoContext&&(p[k]===true||p.bvScanAll===true);lastBadge=null;if(badgeEnabled)scheduleBadge();else if(badgeTimer!==null){clearTimeout(badgeTimer);badgeTimer=null;}}
api.storage.onChanged.addListener((changes,area)=>{if(area==="local"&&(changes["bvScan:"+location.origin]||changes.bvScanAll))configureBadge().catch(()=>{});});
document.addEventListener("DOMContentLoaded",scheduleBadge,{once:true});window.addEventListener("pageshow",()=>{lastBadge=null;scheduleBadge();});window.addEventListener("popstate",()=>{lastBadge=null;scheduleBadge();});
window.addEventListener("pagehide",()=>{if(badgeTimer!==null){clearTimeout(badgeTimer);badgeTimer=null;}});
configureBadge().catch(()=>{});
function videoThumbnails(urls){
 const wanted=new Set((Array.isArray(urls)?urls:[]).filter(u=>typeof u==="string").slice(0,12)),out=[];
 for(const root of openRoots(docs()))for(const v of root.querySelectorAll("video")){
  const u=v.currentSrc||v.src;if(!wanted.has(u)||restrictedMedia(v)||v.readyState<2||(urlOf(u)?.origin!==v.ownerDocument.location.origin&&!["anonymous","use-credentials"].includes(v.crossOrigin))||!media(v))continue;
  const dim=thumbnailDimensions(v.videoWidth,v.videoHeight);if(!dim)continue;
  const canvas=v.ownerDocument.createElement("canvas");[canvas.width,canvas.height]=dim;
  try{canvas.getContext("2d").drawImage(v,0,0,...dim);const jpeg=canvas.toDataURL("image/jpeg",.72);if(jpeg.startsWith("data:image/jpeg;base64,")&&jpeg.length<=65536){out.push({url:u,jpeg});wanted.delete(u);}}catch{}finally{canvas.width=0;canvas.height=0;}
  if(!wanted.size)return out;
 }return out;
}
let checking=false;async function check(){if(checking||document.visibilityState!=='visible')return;checking=true;try{for(const v of document.querySelectorAll('video')){if(v.paused||v.ended||v.readyState<2||v.currentTime<1)continue;const item=media(v);if(!item||item.kind!=='video')continue;const stamp=location.pathname+'\n'+title()+'\n'+item.url;if(sent.get(v)===stamp)continue;sent.set(v,stamp);try{const r=await api.runtime.sendMessage({type:'auto',item,area:area(),page:location.pathname+'|'+title()});if(r?.ignored||r?.error||r?.busy||!r)sent.delete(v);}catch{sent.delete(v);}}}finally{checking=false;}}
function parseSize(status,encoding,range,length){if(status!==200||range||encoding&&encoding.toLowerCase()!=="identity"||typeof length!=="string"||!/^\d+$/.test(length))return null;const n=Number(length);return Number.isSafeInteger(n)&&n>=0?n:null;}
async function measureSizes(urls){if(!Array.isArray(urls))return {sizes:[]};const allowed=new Set(scan().items.map(v=>v.url));const valid=[...new Set(urls)].filter(u=>typeof u==="string"&&allowed.has(u)&&urlOf(u)?.origin===location.origin).slice(0,6);const sizes=[];for(const url of valid){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),2500);try{const r=await fetch(url,{method:"HEAD",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",signal:controller.signal});const bytes=parseSize(r.status,r.headers.get("content-encoding"),r.headers.get("content-range"),r.headers.get("content-length"));const type=(r.headers.get("content-type")||"").toLowerCase();if(bytes!==null&&!type.includes("text/html"))sizes.push({url,bytes});}catch{}finally{clearTimeout(timer);}}return {sizes};}
let timer=null;async function configure(){const key='site:'+location.origin,c=(await api.storage.local.get(key))[key];if(c?.enabled&&!timer){timer=setInterval(check,3000);check();}else if(!c?.enabled&&timer){clearInterval(timer);timer=null;}}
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

api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==="bvThumbs"){if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html")||m.documentToken!==documentToken)return false;reply({documentToken,thumbs:videoThumbnails(m.urls)});return true;}if(m?.type==="bvPageWord"){if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html")||m.documentToken!==documentToken)return false;try{reply(pageWord());}catch(e){reply({error:String(e.message||e)});}return true;}if(m?.type==="bvLocateMaterial"){if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html")||m.documentToken!==documentToken)return false;scan();const el=visibleControls.get(m.key);if(!el||!el.isConnected){reply({ok:false});return true;}el.scrollIntoView({block:"center",behavior:"auto"});el.focus({preventScroll:true});reply({ok:true});return true;}if(m?.type==="bvSizes"){if(s.id!==api.runtime.id||s.url!==api.runtime.getURL("popup.html"))return false;measureSizes(m.urls).then(reply,()=>reply({sizes:[]}));return true;}if(m?.type==='scan'){reply(scan());return true;}if(m?.type==='pageText'){reply({text:String(document.querySelector('main,article,[role="main"]')?.innerText||document.body?.innerText||'').slice(0,1000000),area:area(),title:title()});return true;}return false;});configure().catch(()=>{});})();

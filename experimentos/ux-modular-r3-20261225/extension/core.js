function urlOf(s){try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u:null;}catch{return null;}}
function decodeName(s){try{return decodeURIComponent(s);}catch{return s;}}
function pathBasename(path){
 const parts=String(path||"").split("/");
 const last=decodeName(parts[parts.length-1]||"");
 if(last)return last;
 // Some direct media endpoints retain a trailing slash after the file name.
 const prior=decodeName(String(path||"").replace(/\/+$/,"").split("/").pop()||"");
 return (["video","audio"].includes(typeFor(suffix(prior)))||suffix(prior)==="gif")?prior:"";
}
function basename(s){return pathBasename(urlOf(s)?.pathname||"");}
function suffix(s){return (String(s||'').match(/\.([a-z0-9]{1,10})$/i)?.[1]||'').toLowerCase();}
function ext(s){return suffix(basename(s));}
function typeFor(e){if(/^(mp4|webm|ogv|mov|m4v|mkv)$/.test(e))return 'video';if(/^(mp3|wav|ogg|m4a|flac|aac)$/.test(e))return 'audio';if(/^(png|jpe?g|gif|webp|avif|svg|bmp|tiff?|ico|heic)$/.test(e))return 'image';if(/^(glb|gltf|obj|fbx|stl|dae|ply|3mf|usdz|usd|vrm|blend)$/.test(e))return 'model';if(/^(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|csv|tsv|txt|vtt|srt|epub|md|json|xml|zip|rar|7z|tar|gz|tex|ipynb|py|js|css|sql|html?|c|cpp|java|log)$/.test(e))return 'file';return null;}
function kind(s,explicit=false,hint=''){if(!urlOf(s))return null;return typeFor(ext(s))||typeFor(suffix(hint))||(explicit?'file':null);}
function byteLen(s){let n=0;for(const c of s){const p=c.codePointAt(0);n+=p<128?1:p<2048?2:p<65536?3:4;}return n;}
function truncate(s,max){let n=0,out='';for(const c of s){const b=byteLen(c);if(n+b>max)break;out+=c;n+=b;}return out;}
function winReserved(s){return /^(?:con|prn|aux|nul|conin\$|conout\$|clock\$|com[0-9¹²³]|lpt[0-9¹²³])\s*(?:\.|$)/i.test(s);}
function safe(s,f='Arquivo',max=85){let n=String(s??'').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u00ad<>:"/\\|?*\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufdd0-\ufdef\ufeff\ufffe\uffff]|[\ud800-\udfff]/gu,' ').replace(/\s+/gu,' ').trim().replace(/^[. ]+|[. ]+$/g,'');n=truncate(n,max).replace(/[. ]+$/g,'');return !n||winReserved(n)?truncate(f,max):n;}
function areaParts(area){const parts=Array.isArray(area)?area:String(area||'').split(/\s*>\s*/);const a=parts.filter(x=>String(x).trim()).map(x=>safe(x,'Geral')).slice(0,5);return a.length?a:['Geral'];}
function fileTitle(url,hint,label){const base=basename(url);return String(hint||'').trim()|| (typeFor(suffix(base))?base:'') || String(label||'').trim() || base || 'Arquivo';}
function pathFor(root,area,title,k,url,hint=''){const e=k==='text'?'txt':(k==='image'&&hint==='image.gif'?'gif':(typeFor(ext(url))?ext(url):suffix(hint)||ext(url)));const end=e?'.'+e:'';const raw=String(title??'');const stem=end&&raw.toLowerCase().endsWith(end)?raw.slice(0,-end.length):raw;const name=safe(stem,'Arquivo',85-byteLen(end))+end;let dirs=[safe(root,'BAIXAR VIDEOS'),...areaParts(area)];const group=({video:'Videos',audio:'Audios',image:'Imagens',file:'Documentos',model:'Modelos 3D',text:'Textos'})[k]||'Arquivos';let result=[...dirs,group,name].join('/');if(byteLen(result)>240){const budget=Math.floor((240-byteLen(name)-byteLen(group)-dirs.length-1)/dirs.length);dirs=dirs.map(x=>safe(x,'Geral',budget));result=[...dirs,group,name].join('/');}return result;}
function sameType(a,b){const x=ext(a.url)||suffix(a.hint),y=ext(b.url)||suffix(b.hint);return a.kind===b.kind&&(!x||x===y);}

function summarizeDownload(d){
 if(!d)return {state:"missing",percent:null,actions:[]};
 const state=d.state==="complete"?(d.exists===false?"missing":"complete"):d.state==="interrupted"?"interrupted":d.state==="in_progress"?(d.paused?"paused":"in_progress"):"unknown";
 const percent=state==="complete"?100:Number.isFinite(d.totalBytes)&&d.totalBytes>0&&Number.isFinite(d.bytesReceived)?Math.max(0,Math.min(100,Math.floor(d.bytesReceived/d.totalBytes*100))):null;
 const actions=state==="complete"?["show"]:state==="in_progress"?["pause","cancel"]:state==="paused"?(d.canResume!==false?["resume","cancel"]:["cancel"]):state==="interrupted"&&d.canResume===true?["resume"]:[];
 return {state,percent,actions};
}
function selectTracked(store,limit=100){return Object.entries(store).filter(([k,v])=>/^bv:download:\d+$/.test(k)&&v&&Number.isInteger(v.id)&&k==="bv:download:"+v.id&&Number.isFinite(v.at)).map(([,v])=>v).sort((a,b)=>b.at-a.at||b.id-a.id).slice(0,limit);}
function csvCell(value){let s=String(value??"");if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}

/* Source authorization: only an exact, unprotected, current direct offer. Generic 3D uses its dedicated proof instead. */
function bvPublicImageOffer(page,item){const p=urlOf(page),u=urlOf(item?.url);if(!p||!u||item?.kind!=="image"||item.visibleImage!==true||item.protected===true||u.username||u.password||u.hash)return false;if(u.hostname==="plus.unsplash.com")return false;const loop=x=>["localhost","127.0.0.1","[::1]"].includes(x.hostname);if(u.protocol!=="https:"&&!(loop(p)&&loop(u)))return false;const keys=new Set(["w","width","h","height","q","quality","format","fm","fit","dpr","auto","crop","v"]);for(const [k,v] of u.searchParams){if((p.hostname==="unsplash.com"||p.hostname==="www.unsplash.com")&&u.hostname==="images.unsplash.com"&&/^(ixid|ixlib)$/i.test(k)){if(v.length>256||!v||!/^[a-z0-9._~+\/=-]+$/i.test(v))return false;continue;}if(k.toLowerCase()==="signature"){if(!v||v.length>2048||!/^[a-z0-9._~+\/=-]+$/i.test(v))return false;continue;}if(!keys.has(k.toLowerCase())||v.length>40||!/^[a-z0-9.,_-]+$/i.test(v))return false;}return true;}
function bvObservedPublicPreview(page,item){
 const p=urlOf(page),u=urlOf(item?.url);
 if(!p||!u||p.protocol!=="https:"||!["unsplash.com","www.unsplash.com"].includes(p.hostname)||u.protocol!=="https:"||u.hostname!=="plus.unsplash.com"||u.hash||item?.kind!=="image"||item.previewRestricted!==true||item.loadedPreview!==true||item.visibleImage!==true||item.protected===true)return false;
 if(!/^\/premium_photo-[a-z0-9-]+$/i.test(u.pathname))return false;
 const keys=new Set(["q","w","h","auto","fit","ixlib","ixid","crop","dpr","fm","mark","mark-w","mark-h","mark-align","mark-pad","mark-alpha"]);
 const seen=new Set();for(const [k,v] of u.searchParams){if(!keys.has(k.toLowerCase())||seen.has(k.toLowerCase())||!v||v.length>2048)return false;seen.add(k.toLowerCase());}
 const w=Number(u.searchParams.get("w")),h=u.searchParams.has("h")?Number(u.searchParams.get("h")):1;
 if(!Number.isInteger(w)||w<1||w>1600||!Number.isInteger(h)||h<1||h>1600||!Number.isInteger(item.width)||item.width<1||item.width>1600||!Number.isInteger(item.height)||item.height<1||item.height>1600)return false;
 if(u.searchParams.has("dpr")&&Number(u.searchParams.get("dpr"))!==1)return false;
 return true;
}
function bvPreviewProofFields(item){return {previewRestricted:item?.previewRestricted===true,loadedPreview:item?.loadedPreview===true,width:item?.width,height:item?.height};}
function bvPreviewName(filename,ct){
 const extn=({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","image/gif":"gif"})[ct];if(!extn)throw Error("Tipo de previa indisponivel.");
 const parts=filename.split("/"),last=parts.pop()||"Arquivo",stem=last.replace(/\.[a-z0-9]{1,10}$/i,"").replace(/-previa$/i,"");
 const end="-previa."+extn,room=Math.max(1,Math.min(85-byteLen(end),240-byteLen(parts.join("/"))-(parts.length?1:0)-byteLen(end)));
 return [...parts,safe(stem,"Arquivo",room)+end].join("/");
}
/* RAM cache: only observed public images, exact URLs, no signatures or credentials. */
const BV_IMAGE_CACHE_TTL=30*60*1000,BV_IMAGE_CACHE_LIMIT=900;
function bvCacheIdentity(page,item){
 const u=urlOf(item?.url);if(!u||item.kind!=="image"||item.loadedPreview!==true||item.visibleImage!==true||item.protected===true||!Number.isInteger(item.width)||!Number.isInteger(item.height)||item.width<1||item.height<1||item.url.length>2048||bvSignedImage(item))return null;
 if(!bvPublicImageOffer(page,item)&&!bvObservedPublicPreview(page,item))return null;
 // Pinterest's size components share the exact 32-hex content ID. Preserve all query components.
 if(u.hostname==="i.pinimg.com"&&/^\/(?:\d+x(?:\d+)?|originals)\/(?:[a-f0-9]{2}\/){3}[a-f0-9]{32}\.(?:jpg|jpeg|png|webp|gif)$/i.test(u.pathname))return "pinimg:"+u.pathname.replace(/^\/[^/]+/,"")+u.search;
 // No guessing identity from titles, arbitrary filenames, hashes or unrelated query parameters.
 return item.url;
}
function bvCachePrune(cache,now){for(const [k,v] of cache)if(!v||now-v.at>BV_IMAGE_CACHE_TTL)cache.delete(k);while(cache.size>BV_IMAGE_CACHE_LIMIT)cache.delete(cache.keys().next().value);}
function bvCacheRemember(cache,page,item,now){const k=bvCacheIdentity(page,item);if(!k)return null;bvCachePrune(cache,now);const old=cache.get(k);const score=item.width*item.height,prior=old?old.item.width*old.item.height:0;if(!old||now-old.at>BV_IMAGE_CACHE_TTL||score>prior||old.item.url===item.url){cache.delete(k);cache.set(k,{item:{...item,title:String(item.title||"Imagem").slice(0,300),cacheKey:k},at:now});}else if(old.item.url!==item.url){/* Do not renew TTL of absent higher-resolution resource. */}bvCachePrune(cache,now);return k;}
function bvCacheItems(cache,page,items,now){
 for(const item of items)bvCacheRemember(cache,page,item,now);bvCachePrune(cache,now);
 const present=new Set(items.map(v=>v.url)),valid=new Set(items.map(v=>bvCacheIdentity(page,v)).filter(Boolean)),output=items.filter(v=>!bvCacheIdentity(page,v)),outKeys=new Set(),outUrls=new Set(output.map(v=>v.url));
 for(const item of items){const key=bvCacheIdentity(page,item);if(!key||outKeys.has(key))continue;const row=cache.get(key);if(!row)continue;const v={...row.item,cachedImage:!present.has(row.item.url)};if(!outUrls.has(v.url)){output.push(v);outUrls.add(v.url);}outKeys.add(key);}
 for(const [key,row] of cache){if(output.length>=1000)break;if(outKeys.has(key)||outUrls.has(row.item.url)||!bvCacheIdentity(page,row.item))continue;output.push({...row.item,cachedImage:!present.has(row.item.url)});outUrls.add(row.item.url);}
 return output.slice(0,1000);
}
function gifImage(item){return item?.kind==="image"&&(item.format==="gif"||ext(item.url)==="gif"||suffix(item.hint)==="gif");}
function imageConversionFor(item,format){return item?.kind==="image"&&!item.previewRestricted&&!gifImage(item)&&["png","jpeg","webp"].includes(format)?format:null;}
function bvAnimatedOffer(page,item){
 const p=urlOf(page),u=urlOf(item?.url);
 if(!p||!u||item?.kind!=="video"||item.animatedPreview!==true||item.visibleVideo!==true||item.protected===true||!["mp4","webm","ogv","mov","m4v"].includes(item.format||ext(item.url)))return false;
 // Same exact URL, ordinary loaded direct media; no credential/stream URL reconstruction.
 return bvPublicImageOffer(page,{url:item.url,kind:"image",visibleImage:true,protected:false});
}
function bvSignedImage(item){const u=urlOf(item?.url);return (item?.kind==="image"||item?.kind==="video"&&item.animatedPreview===true)&&!!u&&[...u.searchParams.keys()].some(k=>k.toLowerCase()==="signature");}
function bvSourceGate(page,item){
 const p=urlOf(page),u=urlOf(item?.url);
 if(!p||!u||item.protected===true||u.username||u.password||u.hash)return false;
 if(item.kind==="image"&&u.hostname==="plus.unsplash.com")return bvObservedPublicPreview(page,item);
 if(item.kind==="model"||kind(item.url)==="model"||/\.(m3u8|mpd|ts|m4s)$/i.test(u.pathname))return false;
 if(p.origin!==u.origin||u.search){return bvPublicImageOffer(page,item)||bvAnimatedOffer(page,item);}
 return ["video","audio","image","file"].includes(item.kind);
}
function bvOriginProof(page,item){if(!bvSourceGate(page,item))throw Error("Origem/oferta nao autorizada; use a pagina oficial.");return {page,item:{url:item.url,kind:item.kind,protected:false,visibleImage:item.visibleImage===true,animatedPreview:item.animatedPreview===true,visibleVideo:item.visibleVideo===true,format:item.format,...bvPreviewProofFields(item),cachedImage:item.cachedImage===true,visualQueue:item.visualQueue===true,cacheKey:item.cacheKey}};}
const BV_LIMIT=16*1024*1024,BV_QUEUE_PROTOCOL=3,BV_QUEUE_BUILD="0.7.16";
function bvRetryAfter(value,now){if(!value)return 0;const s=Number(value);if(Number.isFinite(s)&&s>=0)return Math.ceil(s*1000);const d=Date.parse(value);return Number.isFinite(d)?Math.max(0,d-now):0;}
function bvTransientError(e,now,attempt){const status=e?.httpStatus;if(![408,429,500,502,503,504].includes(status)||attempt>=3)return null;return now+Math.max(status===429?60000:10000,15000*2**Math.max(0,attempt-1),Number(e.retryAfterMs)||0);}

async function bvAuthorizedBytes(options,proof){
 if(!proof||proof.item?.url!==options.url||!bvSourceGate(proof.page,proof.item))throw Error("Origem/oferta nao autorizada.");
 const preview=bvObservedPublicPreview(proof.page,proof.item);if(preview&&options.imageFormat)throw Error("Previa publica: conversao nao permitida.");
 const r=await fetch(options.url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store",signal:AbortSignal.timeout(30000)});
 if(!r.ok){const e=Error("Servidor retornou HTTP "+r.status+".");e.httpStatus=r.status;e.retryAfterMs=bvRetryAfter(r.headers?.get?.("retry-after"),Date.now());throw e;}if(!r.body||r.url!==options.url)throw Error("Resposta direta indisponivel.");
 const ct=(r.headers.get("content-type")||"application/octet-stream").split(";")[0].trim().toLowerCase();if(preview&&!/^image\/(jpeg|png|webp|avif|gif)$/.test(ct)){await r.body.cancel();throw Error("Tipo inesperado para previa publica.");}if(bvPublicImageOffer(proof.page,proof.item)&&!/^image\/(png|jpeg|webp|gif|avif|bmp|svg\+xml|x-icon|vnd\.microsoft\.icon)$/.test(ct)){await r.body.cancel();throw Error("Tipo inesperado: imagem pública requerida.");}
 if(!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(ct)||((ct==="text/html"||ct==="application/xhtml+xml")&&!/\.html?$/i.test(urlOf(options.url).pathname)))throw Error("Tipo de arquivo inesperado.");
 if(Number(r.headers.get("content-length"))>BV_LIMIT){await r.body.cancel();throw Error("Arquivo excede 16 MiB na candidata; use download oficial.");}
 const reader=r.body.getReader(),chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>BV_LIMIT){await reader.cancel();throw Error("Arquivo excede 16 MiB; use download oficial.");}chunks.push(value);}}finally{reader.releaseLock();}
 if(!n)throw Error("Arquivo vazio.");
 const bytes=new Uint8Array(n);let off=0;for(const part of chunks){bytes.set(part,off);off+=part.length;}
 let text="";for(let i=0;i<n;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 let previewDimensions=null;if(preview){
  const bmp=await createImageBitmap(new Blob([bytes],{type:ct}));try{if(bmp.width<1||bmp.height<1||bmp.width>4096||bmp.height>4096||bmp.width*bmp.height>16*1024*1024)throw Error("Previa excede o limite tecnico de decodificacao; use a origem oficial.");previewDimensions={decodedWidth:bmp.width,decodedHeight:bmp.height,observedWidth:proof.item.width,observedHeight:proof.item.height};}finally{bmp.close();}
 }
 return {url:"data:"+ct+";base64,"+btoa(text),n,ct,previewDimensions};
}

// Store only browser download IDs and relative labels, never media URLs or TXT contents.
async function trackedDownload(api,options,proof,batchId=null){const remote=urlOf(options.url),sourceKey=remote?await downloadSourceKey(options.url):null,conversion=options.imageFormat||null;let sourceBytes=null,previewDimensions=null;if(remote&&proof&&proof.item?.url===options.url&&bvSourceGate(proof.page,proof.item)&&(bvPublicImageOffer(proof.page,proof.item)||bvAnimatedOffer(proof.page,proof.item))&&!proof.item.cachedImage&&!proof.item.visualQueue&&!options.imageFormat){/* Explicit public image from the live page, original file via normal browser download. No request rewriting, no bypass. */}else if(remote){const result=await bvAuthorizedBytes(options,proof);sourceBytes=result.n;previewDimensions=result.previewDimensions;if(options.imageFormat){const {imageFormat,...safe}=options;const out=await bvConvertImage(result.url,imageFormat);options={...safe,filename:safe.filename.replace(/\.[^./\\]+$/i,"")+"."+(imageFormat==="jpeg"?"jpg":imageFormat),url:out};}else options={...options,url:result.url,...(bvObservedPublicPreview(proof.page,proof.item)?{filename:bvPreviewName(options.filename,result.ct)}:{})};}else if(!String(options.url||"").startsWith("data:"))throw Error("Unsupported download source");const id=await downloadWithSafeFilename(api,options);try{await api.storage.local.set({["bv:download:"+id]:{id,at:Date.now(),label:options.filename||"Arquivo",sourceOrigin:remote?.origin||null,gateVersion:1,...(sourceKey?{sourceKey,sourceBytes,conversion}:{}),...(batchId?{batchId}:{}),...(previewDimensions?{previewDimensions}:{})}});}catch(e){console.warn("BAIXAR VIDEOS: download started, history storage failed",e);}return id;}

function inspectTransfer(d,label){
 if(!d||d.exists===false)return "missing";
 if(d.state!=="complete")return "pending";
 if(d.fileSize===0)return "empty";
 if(Number.isFinite(d.totalBytes)&&d.totalBytes>0&&Number.isFinite(d.bytesReceived)&&d.bytesReceived>=0&&d.bytesReceived<d.totalBytes)return "short";
 const e=String(label||d.filename||"").match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase()||"";
 const mime=String(d.mime||"").split(";")[0].trim().toLowerCase();
 if(e&& !["html","htm"].includes(e)&&["text/html","application/xhtml+xml"].includes(mime))return "html";
 if(/^(png|jpg|jpeg|webp|gif|avif|bmp|svg|ico)$/.test(e)&&mime&&!mime.startsWith("image/")&&mime!=="application/octet-stream")return "type";
 if(e==="gif"&&mime&&!["image/gif","application/octet-stream","binary/octet-stream"].includes(mime))return "type";
 if(e==="pdf"&&mime&&!["application/pdf","application/octet-stream","binary/octet-stream","application/x-pdf"].includes(mime))return "type";
 if(/^(mp4|webm|mkv|mov|m4v|ogv)$/.test(e)&&mime&&!mime.startsWith("video/")&&!["application/octet-stream","binary/octet-stream","application/mp4","application/x-matroska"].includes(mime))return "type";
 return "unverified";
}
async function downloadSourceKey(url){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(url)));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function targetDownloadPath(root,area,item,format){
 const original=pathFor(root,area,item.title,item.kind,item.url,item.hint),conversion=imageConversionFor(item,format);
 return conversion?original.replace(/\.[^./\\]+$/i,"")+"."+(conversion==="jpeg"?"jpg":conversion):original;
}
function downloadPathEqual(actual,expected){
 const a=String(actual||"").replace(/\\/g,"/").toLowerCase(),b=String(expected||"").replace(/\\/g,"/").toLowerCase();
 return !!b&&(a===b||a.endsWith("/"+b));
}
function existingDownloadMatch(d,record,item,expected,sourceKey,bytes,conversion){
 if(!d||d.state!=="complete"||d.exists!==true||!Number.isSafeInteger(d.fileSize)||d.fileSize<=0||["missing","pending","empty","short","type","html"].includes(inspectTransfer(d,record?.label||d.filename)))return false;
 if(!downloadPathEqual(record?.label||d.filename,expected))return false;
 if(record?.sourceKey!==sourceKey&&d.url!==item.url)return false;
 if(Number.isSafeInteger(bytes)&&bytes>0){
  const originalSize=conversion?record?.sourceBytes:d.fileSize;
  if(originalSize!==bytes)return false;
 }
 return true;
}
function folderFileMatch(file,item,expected,bytes){
 if(!Number.isSafeInteger(bytes)||bytes<=0||file.size!==bytes)return false;
 const a=String(file.webkitRelativePath||file.name||"").replace(/\\/g,"/").toLowerCase(),b=String(expected||"").toLowerCase();
 // A user-selected folder can be the download root or the media subfolder; still require folder and final name.
 return a.includes("/")&&(a===b||b.endsWith("/"+a));
}
function selectionPlan(items,selected){const seen=new Set(),out=[];for(const v of items){if(v&&typeof v.url==="string"&&selected.has(v.url)&&!seen.has(v.url)){seen.add(v.url);out.push(v);}}return out;}
function canRetryAuto(d){if(!d)return true;if(d.state==="interrupted"){return !["USER_CANCELED","USER_SHUTDOWN","FILE_BLOCKED","FILE_VIRUS_INFECTED","SERVER_FORBIDDEN","SERVER_UNAUTHORIZED","FILE_SECURITY_CHECK_FAILED"].includes(d.error);}return d.state==="complete"&&d.exists===false;}

function hashStatus(actual,expected,seen){const e=String(expected||"").trim().toLowerCase();if(e&&!/^[0-9a-f]{64}$/.test(e))return "invalid";if(e&&e!==actual)return "mismatch";if(seen.has(actual))return "duplicate";return e?"match":"computed";}
function batchSlots(active,limit=3){return Math.max(0,Math.min(3,Math.floor(Number.isFinite(limit)?limit:3))-Math.max(0,Math.floor(Number.isFinite(active)?active:3)));}
function validRelativePath(p){return typeof p==="string"&&p.length>0&&byteLen(p)<=240&&p.split("/").every(s=>s&&s!=="."&&s!==".."&&!winReserved(s)&&!/[\u0000-\u001f\u007f-\u009f\\:*?"<>|\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufdd0-\ufdef\ufeff\ufffe\uffff]|[\ud800-\udfff]/gu.test(s)&&!/[. ]$/.test(s));}
function fallbackDownloadName(p){const parts=String(p||"").split("/").filter(Boolean),last=parts.pop()||"Arquivo",extn=suffix(last),end=extn?"."+extn:"",stem=end?last.slice(0,-end.length):last;const ascii=x=>String(x).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Za-z0-9 ._-]/g," ");const dirBudget=Math.max(8,Math.min(30,Math.floor(100/Math.max(parts.length,1))));const dirs=parts.map(x=>safe(ascii(x),"Geral",dirBudget));return [...dirs,safe(ascii(stem),"Arquivo",48-byteLen(end))+end].join("/");}
async function downloadWithSafeFilename(api,options){
 if(!validRelativePath(options.filename))throw Error("Nome de arquivo inválido antes de iniciar.");
 try{return await api.downloads.download(options);}
 catch(error){
  if(!/\binvalid filename\b/i.test(String(error?.message||error)))throw error;
  const filename=fallbackDownloadName(options.filename);
  if(filename===options.filename||!validRelativePath(filename))throw error;
  const id=await api.downloads.download({...options,filename});options.filename=filename;return id;
 }
}


/* Only candidates in the fresh top-frame scan may start a new manual transfer. */
function admitScanned(items,scanned,page){
 const allowed=new Set((Array.isArray(scanned)?scanned:[]).filter(x=>x&&typeof x.url==="string"&&bvSourceGate(page,x)).map(x=>x.url));
 const seen=new Set(),indices=new Set(),accepted=[],rejected=[];
 for(const v of items){
  if(!v||!Number.isInteger(v.index)||v.index<0||indices.has(v.index)){continue;}
  indices.add(v.index);
  if(typeof v.url!=="string"||!allowed.has(v.url)||seen.has(v.url)||!validRelativePath(v.filename)){rejected.push(v.index);continue;}
  seen.add(v.url);accepted.push(v);
 }
 return {accepted,rejected};
}
function sortMedia(items,mode){
 const priority={video:0,audio:1,model:2,file:2,image:3};
 const title=(a,b)=>String(a.title||"").localeCompare(String(b.title||""),undefined,{numeric:true,sensitivity:"base"});
 const out=items.slice();
 if(mode==="type")out.sort((a,b)=>(priority[a.kind]??9)-(priority[b.kind]??9)||title(a,b));
 if(mode==="name")out.sort(title);
 if(mode==="resolution")out.sort((a,b)=>(Number.isFinite(b.height)?b.height:0)-(Number.isFinite(a.height)?a.height:0)||title(a,b));
 return out;
}

function mediaFormat(mime){return ({"video/mp4":"mp4","video/webm":"webm","video/ogg":"ogv","video/quicktime":"mov","audio/mpeg":"mp3","audio/mp4":"m4a","audio/ogg":"ogg","audio/wav":"wav","audio/flac":"flac","audio/aac":"aac"})[String(mime||"").split(";")[0].trim().toLowerCase()]||"";}
function directMediaFormat(url,tag,mime){
 if(!urlOf(url)||!["video","audio"].includes(tag))return "";
 const e=ext(url),m=mediaFormat(mime),type=String(mime||"").split(";")[0].trim().toLowerCase();
 if(type&&(!m||!type.startsWith(tag+"/")))return "";
 if(e)return typeFor(e)===tag&&(!m||m===e||(e==="m4v"&&m==="mp4"))?e:"";
 return m;
}
function feedbackKey(v){const k=["video","audio","image","file"].includes(v?.kind)?v.kind:"file";const e=String(v?.format||ext(v?.url)||suffix(v?.hint)||"");return k+":"+(/^(mp4|webm|ogv|mov|m4v|mkv|mp3|wav|ogg|m4a|flac|aac|png|jpg|jpeg|gif|webp|avif|svg|pdf)$/.test(e)?e:"other");}
function feedbackCounts(model,key){const row=model?.[key];return [0,1].map(i=>Number.isSafeInteger(row?.[i])&&row[i]>=0?Math.min(1000,row[i]):0);}
function learnFeedback(model,v,positive){const next={...model},key=feedbackKey(v),counts=feedbackCounts(next,key);counts[positive?0:1]=Math.min(1000,counts[positive?0:1]+1);next[key]=counts;return next;}
function feedbackScore(model,v){const [yes,no]=feedbackCounts(model,feedbackKey(v));return (yes+2)/(yes+no+4);}
function rankFeedback(items,model){return items.map((v,i)=>({v,i,score:feedbackScore(model,v)})).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.v);}

function resourceEvidence(entry,tag){
 if(!entry||!["video","audio","image"].includes(tag)||entry.initiatorType!== (tag==="image"?"img":tag))return null;
 const type=String(entry.contentType||"").split(";")[0].trim().toLowerCase();
 if(entry.responseStatus!==200||!type.startsWith(tag+"/"))return null;
 const format=tag==="image"?({"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/avif":"avif"})[type]:mediaFormat(type);
 if(typeof format!=="string"||!format)return null;
 // Resource Timing body size is not necessarily the full downloadable file.
 return {mime:type,format,observed:true};
}
function bestEvidence(entries,tag){
 for(let i=entries.length-1;i>=0;i--){const e=resourceEvidence(entries[i],tag);if(e)return e;}return null;
}
function mediaTypePriority(v){return ({video:0,audio:1,model:2,file:2,image:3})[v.kind]??9;}
function rankWithinType(items,model){
 return items.map((v,i)=>({v,i,p:mediaTypePriority(v),score:feedbackScore(model,v)})).sort((a,b)=>a.p-b.p||b.score-a.score||a.i-b.i).map(x=>x.v);
}

function embeddedPlayerHint(title,allow,fullscreen){
 const label=String(title||"").slice(0,300);
 const caps=String(allow||"").split(";").map(s=>s.trim().split(/\s+/)[0].toLowerCase());
 const encryptedCapable=caps.includes("encrypted-media");
 const mediaHint=/\b(video|vídeo|player|reprodutor|aula|lesson)\b/i.test(label)||((fullscreen||caps.includes("fullscreen"))&&(caps.includes("autoplay")||encryptedCapable||caps.includes("picture-in-picture")));
 return mediaHint?{encryptedCapable}:null;
}

function meaningfulTitle(v){const s=String(v||"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,300);return !s||/^(?:\d+|unnamed|untitled|arquivo|video|vídeo|player|play|download|remote control)(?:\s*\d+)?$/i.test(s)||/^[\w.-]+\.(?:mp4|webm|mov|mp3|pdf)$/i.test(s)||/^https?:\/\//i.test(s)?"":s;}
function pickTitle(e){for(const [source,v] of [["element",e.element],["caption",e.caption],["heading",e.heading],["page",e.primary?e.page:""]]){const title=meaningfulTitle(v);if(title)return {title,titleSource:source};}return {title:String(e.fallback||"Arquivo"),titleSource:"filename"};}
function primaryIndex(weights){if(!weights.length)return -1;if(weights.length===1)return 0;const a=weights.map((w,i)=>({i,w:Number.isFinite(w)?Math.max(0,w):0})).sort((x,y)=>y.w-x.w);return a[0].w>=57600&&a[0].w>=2*a[1].w?a[0].i:-1;}
function materialLabel(s){return /\b(?:materiais|material|apostilas?|handouts?|worksheets?|recursos|resources|anexos?|attachments?|slides|pdf)\b/i.test(String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,""));}

/* Material controls are navigation, not direct files. */
function materialControlLabel(label,context,visible,disabled){
 if(!visible||disabled)return "";
 const name=String(label||"").replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,300);
 if(!name||/^https?:\/\//i.test(name))return "";
 if(materialLabel(name))return name;
 return materialLabel(context)&&/^(?:abrir|acessar|baixar|download|open|access|link|ver|visualizar)(?:\s|$)/i.test(name)?name:"";
}
function dominantMediaIndex(items){
 const weights=items.map(v=>v.visible&&v.kind==="video"&&Number.isFinite(v.area)?Math.max(0,v.area):0);
 if(!weights.some(w=>w>0))return -1;
 return primaryIndex(weights);
}
function materialResults(items,q,hidden){q=String(q||"").trim().toLowerCase();return (items||[]).filter(v=>v&&typeof v.title==="string"&&!hidden.has(v.url||v.key)&&v.title.toLowerCase().includes(q));}

/* Bounded traversal of open DOM trees, never closed roots or foreign documents. */
function openRoots(documents,maxRoots=96,maxNodes=30000){
 const roots=[...new Set(documents)].slice(0,maxRoots),seen=new Set(roots);let visited=0;
 for(let i=0;i<roots.length&&roots.length<maxRoots&&visited<maxNodes;i++){
  const root=roots[i];let walker;
  try{walker=(root.ownerDocument||root).createTreeWalker(root,1);}catch{continue;}
  for(let el;visited<maxNodes&&roots.length<maxRoots&&(el=walker.nextNode());){
   visited++;const shadow=el.shadowRoot;if(shadow&&shadow.mode==="open"&&!seen.has(shadow)){seen.add(shadow);roots.push(shadow);}
  }
 }return roots;
}
function responseMediaInfo(headers,status){
 const h=Object.create(null);
 for(const row of Array.isArray(headers)?headers:[]){const key=String(row?.name||"").toLowerCase();if(["content-type","content-length","content-range","content-encoding"].includes(key)&&typeof row.value==="string")h[key]=row.value.trim();}
 if(status!==200&&status!==206)return null;
 const mime=String(h["content-type"]||"").split(";")[0].trim().toLowerCase();
 const stream=["application/vnd.apple.mpegurl","application/x-mpegurl","audio/mpegurl","audio/x-mpegurl","application/dash+xml","video/mp2t","video/iso.segment","audio/iso.segment"].includes(mime);
 if(stream)return {category:"stream",bytes:null};
 const format=mediaFormat(mime);
 const category=format?"media":/^(application\/pdf|application\/(?:msword|zip|vnd\.openxmlformats-officedocument\.[a-z.-]+|vnd\.ms-(?:excel|powerpoint)|vnd\.oasis\.opendocument\.[a-z.-]+))$/.test(mime)?"document":null;
 if(!category)return null;
 const raw=h["content-length"],n=/^\d+$/.test(raw||"")?Number(raw):null;
 const bytes=status===200&&!h["content-range"]&&(!h["content-encoding"]||h["content-encoding"].toLowerCase()==="identity")&&Number.isSafeInteger(n)&&n>=0?n:null;
 return {category,bytes};
}
function lessonFiles(items,mode,hidden){return items.filter(v=>v&&!v.protected&&!hidden.has(v.url)&&(mode==="docs"?v.kind==="file":["video","audio","file"].includes(v.kind)));}

function visualEligible(width,height,visible){return visible===true&&Number.isFinite(width)&&Number.isFinite(height)&&width>=240&&height>=160;}
function motionWindow(previous,now,changed){
 if(!Number.isFinite(now))return [];
 const a=(Array.isArray(previous)?previous:[]).filter(t=>Number.isFinite(t)&&t<=now&&now-t<=5000).slice(-15);
 if(changed&&(!a.length||now-a[a.length-1]>=250))a.push(now);
 return a.slice(-16);
}
function sustainedMotion(a){return a.length>=4&&a[a.length-1]-a[0]>=2250;}
function framePlan(count,fps,totalBytes){
 if(!Number.isSafeInteger(count)||count<2||count>120||!Number.isSafeInteger(fps)||fps<1||fps>12||!Number.isSafeInteger(totalBytes)||totalBytes<1||totalBytes>64*1048576)return null;
 return {count,fps,ms:1000/fps,duration:count/fps};
}
function bufferDecision(current,incoming,limit=64*1048576){
 return Number.isSafeInteger(current)&&current>=0&&Number.isSafeInteger(incoming)&&incoming>=0&&current<=limit&&incoming<=limit-current?current+incoming:null;
}

function badgeCount(scan){const n=(scan?.items||[]).length+(scan?.materials||[]).length+(scan?.controls||[]).length;return n>99?"99+":n?String(n):"";}
function thumbnailDimensions(w,h){if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;const k=Math.min(1,192/w,108/h);return [Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))];}
function attachmentName(label){const s=String(label||"").trim().slice(0,300);return s.match(/^(.+\.(?:json|pdf|docx?|pptx?|xlsx?|ipynb|zip|csv|txt|md|py|sql|xml|vtt|srt|rar|7z))(?=\s|$)/i)?.[1]||"";}

function scopedItems(items,urls){const allowed=new Set(Array.isArray(urls)?urls:[]);return (items||[]).filter(v=>allowed.has(v.url)&&!v.protected);}
function inspectorType(tag,accessible,restricted,confirmed){if(restricted)return "restricted";if(tag==="iframe"||tag==="frame")return accessible?"frame":"external";if(tag==="video"||tag==="audio")return confirmed?"direct":"unconfirmed";if(tag==="canvas"||tag==="svg")return "visual";return confirmed?"direct":"region";}
function toolVisible(category,allowed){return String(allowed||"").split(" ").includes(category==="photo"?"image":category);}

/* Diagnostic only: no URL, token, frame pixels, cookies or media bytes leave the frame. */
function frameMediaMetadata(expectedOrigin,expectedPath){
 if(location.origin!==expectedOrigin||(typeof expectedPath==="string"&&location.pathname!==expectedPath))return null;
 const out={video:0,audio:0,playing:0,blob:0,restricted:0,poster:0,hls:0,dash:0,segments:0,caption:0,width:0,height:0,position:null,duration:null,paused:0,buffering:0,ended:0,notReady:0,errors:0,shadowRoots:0,limited:false,downloadLinks:0,posterReady:0,frameReady:0,errorAborted:0,errorNetwork:0,errorDecode:0,errorUnsupported:0,errorUnknown:0,networkEmpty:0,networkIdle:0,networkLoading:0,networkNoSource:0};
 // Open roots only; inspect visible page structure without collecting URLs or pixels.
 const roots=[document],seen=new Set(roots),media=[];
 let visited=0;
 for(let i=0;i<roots.length;i++){
  for(const el of roots[i].querySelectorAll("*")){
   if(++visited>12000){out.limited=true;break;}
   if(el.localName==="video"||el.localName==="audio"){
    if(media.length>=128){out.limited=true;break;}
    media.push(el);
   }
   if(el.localName==="a"&&el.hasAttribute?.("download")&&el.getAttribute?.("href")){
    // Count explicit, visible author-provided download links only; never return their addresses.
    try{const u=new URL(el.href);const rect=el.getBoundingClientRect();const style=el.ownerDocument.defaultView.getComputedStyle(el);
     if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password&&rect.width>0&&rect.height>0&&style.display!=="none"&&style.visibility==="visible"&&Number(style.opacity)>0)out.downloadLinks++;
    }catch{}
   }
   if(el.shadowRoot&&!seen.has(el.shadowRoot)){
    if(roots.length>=32){out.limited=true;continue;}
    seen.add(el.shadowRoot);roots.push(el.shadowRoot);
   }
  }
  if(visited>12000||media.length>=128)break;
 }
 out.shadowRoots=roots.length-1;
 for(const v of media){
  if(v.localName==="video"){
   out.video++;
   if(v.videoWidth*v.videoHeight>out.width*out.height){out.width=v.videoWidth;out.height=v.videoHeight;}
   if(out.video===1){out.position=Number.isFinite(v.currentTime)?Math.floor(v.currentTime):null;out.duration=Number.isFinite(v.duration)?Math.floor(v.duration):null;}
   else{out.position=null;out.duration=null;}
  }else out.audio++;
  if(v.error){
   out.errors++;
   const errorKey=({1:"errorAborted",2:"errorNetwork",3:"errorDecode",4:"errorUnsupported"})[v.error.code]||"errorUnknown";
   out[errorKey]++;
  }
  else if(v.ended)out.ended++;
  else if(v.readyState===0)out.notReady++;
  else if(v.paused)out.paused++;
  else if(v.readyState<3||v.seeking)out.buffering++;
  else out.playing++;
  const networkKey=({0:"networkEmpty",1:"networkIdle",2:"networkLoading",3:"networkNoSource"})[v.networkState];
  if(networkKey)out[networkKey]++;
  if(String(v.currentSrc||v.src||"").startsWith("blob:"))out.blob++;
  const restricted=!!(v.mediaKeys||v.controlsList?.contains("nodownload")||v.srcObject||String(v.getAttribute?.("controlslist")||"").toLowerCase().split(/\s+/).includes("nodownload"));
  if(restricted)out.restricted++;
  if(v.localName==="video"){
   if(v.poster||v.hasAttribute("data-poster"))out.poster++;
   if(v.poster&&!restricted)out.posterReady++;
   if(!restricted&&v.readyState>=2&&v.videoWidth>0&&v.videoHeight>0)out.frameReady++;
  }
 }
 for(const e of performance.getEntriesByType("resource").slice(-512)){
  if(e.responseStatus&&!(e.responseStatus>=200&&e.responseStatus<300))continue;
  const mime=String(e.contentType||"").split(";")[0].trim().toLowerCase();
  let ext="";try{ext=new URL(e.name).pathname.toLowerCase().match(/\.([a-z0-9]+)\/?$/)?.[1]||"";}catch{}
  if(["fetch","xmlhttprequest","video","audio"].includes(e.initiatorType)){
   if(ext==="m3u8"||["application/vnd.apple.mpegurl","application/x-mpegurl","audio/mpegurl"].includes(mime))out.hls++;
   else if(ext==="mpd"||mime==="application/dash+xml")out.dash++;
   else if(["ts","m4s"].includes(ext)||["video/mp2t","video/iso.segment","audio/iso.segment"].includes(mime))out.segments++;
  }
  if(ext==="vtt"||mime==="text/vtt")out.caption++;
 }
 return out;
}
function frameDiagnosis(s){
 if(!s||!(s.video+s.audio))return "no-media";
 if(s.restricted)return "restricted";
 if(s.hls&&s.dash)return "mixed";
 if(s.hls)return "hls";
 if(s.dash)return "dash";
 if(s.blob)return "blob";
 return "media";
}
function scopeForCategory(scan,category){
 const items=scan?.items||[];
 if(!scan?.inspection)return items;
 if(category==="file")return items.filter(v=>v.kind==="file"&&!v.protected);
 return scopedItems(items,scan.inspection.urls);
}
function sameOriginFrames(frames,expected,originOf){
 return (Array.isArray(frames)?frames:[]).filter(f=>Number.isInteger(f.frameId)&&f.frameId>0&&f.documentLifecycle!=="cached"&&f.documentLifecycle!=="pending_deletion"&&originOf(f.url)===expected).slice(0,8);
}

/* Match only the selected, explicitly declared iframe path; never use query strings or fragments. */
function selectedFrameCandidates(frames,expectedOrigin,expectedPath){
 if(typeof expectedPath!=="string"||!expectedPath.startsWith("/"))return [];
 return (Array.isArray(frames)?frames:[]).filter(f=>{
  if(!Number.isInteger(f.frameId)||f.frameId<=0||f.parentFrameId!==0||(f.documentLifecycle&&f.documentLifecycle!=="active"))return false;
  try{const u=new URL(f.url);return u.origin===expectedOrigin&&u.pathname===expectedPath;}catch{return false;}
 });
}

/* Keep playback samples tied to one marked element and one frame document. */
function sameFrameSelection(a,b){
 return !!a&&!!b&&a.origin===b.origin&&a.path===b.path&&a.revision===b.revision&&a.page===b.page&&a.token===b.token;
}
function framePlaybackChange(previous,current){
 if(!previous||!current||!current.documentId||previous.documentId!==current.documentId)return "first";
 const a=previous.position,b=current.position;
 if(!Number.isFinite(a)||!Number.isFinite(b))return "unknown";
 if(b<a-1)return "rewind";
 if(b>a)return "advanced";
 if(current.playing>0&&current.at-previous.at>=4000)return "stationary";
 return "unchanged";
}

function framePreviewStatus(s){
 if(!s||s.restricted)return "restricted";
 if(s.posterReady>0)return "poster-declared";
 if(s.frameReady>0)return "frame-ready";
 if(s.poster>0)return "poster-unconfirmed";
 if(s.video>0)return "waiting";
 return "no-video";
}
function frameSelectionFromScan(scan,page){
 const i=scan?.inspection;
 return i?.type==="external"&&i.frameOrigin&&i.framePath&&typeof scan.documentToken==="string"?{origin:i.frameOrigin,path:i.framePath,revision:i.selectionRevision,page,token:scan.documentToken}:null;
}

/* Shareable diagnostic: explicit numeric allowlist, never page addresses or source URLs. */
function frameDiagnosticReport(s,at,version){
 if(!s||!Number.isFinite(at)||Math.abs(at)>8640000000000000)return null;
 const clean={};
 for(const k of ["video","audio","playing","paused","buffering","ended","notReady","errors","restricted","poster","posterReady","frameReady","downloadLinks","hls","dash","segments","caption","shadowRoots","width","height","position","duration","blob","errorAborted","errorNetwork","errorDecode","errorUnsupported","errorUnknown","networkEmpty","networkIdle","networkLoading","networkNoSource"]){
  const v=s[k];clean[k]=Number.isSafeInteger(v)&&v>=0?v:null;
 }
 return {version:typeof version==="string"&&/^\d+\.\d+\.\d+$/.test(version)?version:"unknown",timestamp:new Date(at).toISOString(),classification:frameDiagnosis(clean),preview:framePreviewStatus(clean),access:frameAccessSummary(clean),limited:s.limited===true,metadata:clean};
}

/* Bound thumbnail memory to currently admitted direct video candidates. */
function pruneThumbnailState(items,cache,attempts){
 const eligible=new Set((Array.isArray(items)?items:[]).filter(v=>v.kind==="video"&&!v.protected).map(v=>v.url));
 for(const store of [cache,attempts])for(const key of store.keys())if(!eligible.has(key))store.delete(key);
 return eligible;
}
function validThumbnailJpeg(jpeg){
 return typeof jpeg==="string"&&jpeg.length<=65536&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(jpeg);
}
function admitThumbnailResponses(response,requested,eligible){
 const wanted=new Set(requested),out=new Map();
 for(const x of (Array.isArray(response)?response:[])){
  if(!x||!wanted.has(x.url)||!eligible.has(x.url)||!validThumbnailJpeg(x.jpeg))continue;
  out.set(x.url,x.jpeg);
 }
 return out;
}

/* Playback evidence and an explicitly offered download are distinct. */
function frameAccessSummary(s){
 if(!s||!(s.video+s.audio))return "no-media";
 if(s.restricted>0)return "restricted";
 if(s.downloadLinks>0)return "site-download-control";
 if(s.hls>0||s.dash>0||s.segments>0)return "stream-no-direct";
 if(s.blob>0)return "blob-no-direct";
 return "direct-unconfirmed";
}
function frameResolutionChange(previous,current){
 if(!previous||!current||!current.documentId||previous.documentId!==current.documentId||previous.video!==1||current.video!==1)return null;
 if(![previous.width,previous.height,current.width,current.height].every(v=>Number.isSafeInteger(v)&&v>0))return null;
 if(previous.width===current.width&&previous.height===current.height)return null;
 return {from:[previous.width,previous.height],to:[current.width,current.height]};
}

/* A confirmed playback observation is not a downloadable item. Never infer a variant list from resource counts. */
function playerObservation(scan,report){
 const external=Number.isSafeInteger(scan?.embedded)&&scan.embedded>0?scan.embedded:0;
 const marked=scan?.inspection?.type==="external";
 const meta=marked?report?.metadata:null;
 const video=Number.isSafeInteger(meta?.video)&&meta.video>0?meta.video:0;
 const audio=Number.isSafeInteger(meta?.audio)&&meta.audio>0?meta.audio:0;
 const count=k=>Number.isSafeInteger(meta?.[k])&&meta[k]>0?meta[k]:0;
 const protocol=meta&&(video||audio)?frameDiagnosis({video,audio,hls:count("hls"),dash:count("dash"),blob:count("blob"),restricted:count("restricted")}):null;
 const resolution=video===1&&Number.isSafeInteger(meta.width)&&meta.width>0&&Number.isSafeInteger(meta.height)&&meta.height>0?[meta.width,meta.height]:null;
 return {external:Math.max(external,marked?1:0),marked,video,audio,protocol,resolution,downloadLinks:protocol==="restricted"?0:count("downloadLinks"),limited:report?.limited===true&&!!meta};
}

/* Modelos 3D: identifica a página ou o visualizador do Sketchfab, só pelo endereço. */
function sketchfabUid(s){
 const u=urlOf(s);if(!u||!/(^|\.)sketchfab\.com$/.test(u.hostname))return null;
 return u.pathname.match(/^\/(?:models|3d-models)\/(?:[^/]*-)?([0-9a-f]{32})(?:\/|$)/i)?.[1].toLowerCase()||null;
}

/* Specialized desks share the admission gate, never fabricate files from playback. */
function photoEvidence(label,format){
 return /^(jpg|jpeg|png|webp|avif|heic|tif|tiff)$/.test(String(format||"").toLowerCase())&&/\b(foto(?:grafia)?s?|photographs?|photos?|portrait|retrato)\b/i.test(String(label||"").normalize("NFD").replace(/[\u0300-\u036f]/g,""));
}
function deskMatches(item,desk){
 return !!item&&!item.protected&&(desk==="all"||desk==="photo"?desk==="all"||item.kind==="image"&&item.photo===true:item.kind===desk||desk==="image"&&item.animatedPreview===true&&item.kind==="video");
}
function deskInventory(scan,hidden=new Set()){
 const items=(scan?.items||[]).filter(v=>deskMatches(v,"all")&&!hidden.has(v.url));
 const result={all:items.length,video:0,audio:0,image:0,photo:0,file:0,model:0};
 for(const item of items){if(Object.hasOwn(result,item.kind)&&item.kind!=="all"&&item.kind!=="photo")result[item.kind]++;if(deskMatches(item,"photo"))result.photo++;if(item.kind==="video"&&item.animatedPreview===true)result.image++;}
 return result;
}
function declaredPlaylist(url,page,explicit){
 if(!explicit)return null;
 const u=urlOf(url),p=urlOf(page);
 if(!u||!p||u.origin!==p.origin||u.search||u.hash||ext(url)!=="m3u8")return null;
 if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(u.hostname)))return null;
 return u.href;
}

function deskScope(scan,category){return scopeForCategory(scan,category).filter(v=>deskMatches(v,category));}
// An expanded extension page is bound to the original tab. No external URL can act as a popup.
function deskSender(sender,extensionId,popupUrl,tabId){
 if(sender?.id!==extensionId||!Number.isInteger(tabId)||tabId<0)return false;
 if(sender.url===popupUrl&&!sender.tab)return true;
 return sender.frameId===0&&sender.url===popupUrl+"?sourceTab="+tabId&&(!sender.tab||sender.tab.id!==tabId);
}

/* Export a portable task only for an explicitly offered download, not playback evidence. */
function hlsExportJob(scan,page,url,authorized){
 if(authorized!==true||!Array.isArray(scan?.playlists)||!scan.playlists.some(p=>p.url===url)||!declaredPlaylist(url,page,true))return null;
 return {schema:"bv-hls-job/1",url,format:"mp4",quality:"best"};
}

/* Content commands from the extension's own top-level UI, including expanded workspace. */
function deskContentSender(sender,extensionId,popupUrl){
 if(sender?.id!==extensionId)return false;
 if(sender.url===popupUrl&&!sender.tab)return true;
 return sender.frameId===0&&typeof sender.url==="string"&&sender.url.startsWith(popupUrl+"?sourceTab=")&&/^\d{1,10}$/.test(sender.url.slice((popupUrl+"?sourceTab=").length));
}

async function bvConvertImage(source,format){
 if(!["png","jpeg","webp"].includes(format)||!/^data:image\//.test(source)||typeof OffscreenCanvas==="undefined")throw Error("Conversao de imagem indisponivel.");
 const original=await (await fetch(source)).blob();
 if(!["image/png","image/jpeg","image/webp","image/bmp"].includes(original.type))throw Error("Formato/animacao nao confirmado; mantenha o original.");
 const bitmap=await createImageBitmap(original);
 try{
  const {width,height}=bitmap;if(width*height>24000000)throw Error("Imagem excede limite de conversao; mantenha original.");
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext("2d");
  if(format==="jpeg"){ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);}
  ctx.drawImage(bitmap,0,0);
  const blob=await canvas.convertToBlob({type:"image/"+format,quality:0.95});
  if(blob.type!=="image/"+format||!blob.size||blob.size>BV_LIMIT)throw Error("Saida nao confirmada.");
  const check=await createImageBitmap(blob);try{if(check.width!==width||check.height!==height)throw Error("Dimensoes alteradas.");}finally{check.close();}
  const bytes=new Uint8Array(await blob.arrayBuffer());let text="";for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return "data:"+blob.type+";base64,"+btoa(text);
 }finally{bitmap.close();}
}

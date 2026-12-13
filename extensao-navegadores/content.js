(()=>{if(globalThis.__bvx)return;globalThis.__bvx=true;const api=globalThis.browser||globalThis.chrome,encrypted=new WeakSet(),sent=new WeakMap();
const title=()=>document.querySelector("h1")?.innerText?.trim()||document.title||"Aula";
const area=()=>document.querySelector('.breadcrumb a:last-of-type,[aria-label="breadcrumb"] a:last-of-type')?.innerText?.trim()||document.querySelector("h2")?.innerText?.trim()||location.hostname;
function media(v){const url=v.currentSrc||v.src||"",k=kind(url);if(v.mediaKeys||encrypted.has(v)||v.srcObject||!["video","audio"].includes(k))return null;return {url,kind:k,title:title(),protected:false};}
function scan(){const map=new Map();const add=(url,k,t)=>{if(k&&urlOf(url)&&map.size<600&&!map.has(url))map.set(url,{url,kind:k,title:t||urlOf(url).pathname.split("/").pop()||"Arquivo"});};let unsupported=0;for(const v of document.querySelectorAll("video,audio")){const m=media(v);if(m)add(m.url,m.kind,m.title);else unsupported++;}
for(const a of document.querySelectorAll("a[href]")){const k=kind(a.href,a.hasAttribute("download"));if(k!=="video"&&k!=="audio")add(a.href,k,a.getAttribute("download")||a.innerText?.trim());}
for(const i of document.images){const u=i.currentSrc||i.src;if(kind(u)==="image")add(u,"image",i.alt);}
return {items:[...map.values()],area:area(),title:title(),unsupported,selection:String(getSelection()||"").slice(0,100000)};}
document.addEventListener("encrypted",e=>{if(e.target instanceof HTMLMediaElement)encrypted.add(e.target);},true);
async function check(){if(document.visibilityState!=="visible")return;for(const v of document.querySelectorAll("video")){if(v.paused||v.ended||v.readyState<2||v.currentTime<1)continue;const item=media(v);if(!item||item.kind!=="video")continue;const stamp=location.pathname+"\n"+title()+"\n"+item.url;if(sent.get(v)===stamp)continue;sent.set(v,stamp);try{const r=await api.runtime.sendMessage({type:"auto",item,area:area(),page:location.pathname+"|"+title()});if(r?.ignored)sent.delete(v); }catch{sent.delete(v);}}}
let timer=null;async function configure(){const key="site:"+location.origin,c=(await api.storage.local.get(key))[key];if(c?.enabled&&!timer){timer=setInterval(check,3000);check();}else if(!c?.enabled&&timer){clearInterval(timer);timer=null;}}
api.storage.onChanged.addListener((c,s)=>{if(s==="local"&&c["site:"+location.origin])configure().catch(()=>{});});
api.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type==="scan"){reply(scan());return true;}return false;});configure().catch(()=>{});})();

const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const dir=path.join(__dirname,"extension"),live=dir;
const core=fs.readFileSync(path.join(live,"core.js"),"utf8"),popup=fs.readFileSync(path.join(dir,"popup.js"),"utf8"),content=fs.readFileSync(path.join(live,"content.js"),"utf8");
let checks=0, assigned=[];
function eq(a,b){assert.equal(a,b);checks++}
function yes(x){assert(x);checks++}
const c=vm.createContext({URL,console,Set,Map,tr:(pt,en)=>pt,document:{createElement(tag){assert.equal(tag,"img");const o={removed:false,remove(){this.removed=true}};Object.defineProperty(o,'src',{set(v){assigned.push(v);this._src=v},get(){return this._src}});return o}},fetch(){throw Error("No fetch permitted")}});
vm.runInContext(core,c);vm.runInContext(popup.slice(popup.indexOf("function bvRestrictedPreviewUrl("),popup.indexOf("function previewable(")),c);
const page="https://unsplash.com/gallery",url="https://plus.unsplash.com/premium_photo-fixture?w=415&auto=format&fit=crop&q=80&ixlib=rb-4.1.0&ixid=synthetic",item={url,title:"Cão fictício",kind:"image",visibleImage:true,previewRestricted:true,width:415,height:233};
function button(){return {disabled:true, children:[],attrs:{},title:"",classList:{names:new Set(),add(x){this.names.add(x)},remove(x){this.names.delete(x)}},append(x){this.children.push(x)},setAttribute(k,v){this.attrs[k]=v}}}
const b=button(),notice={textContent:""};
eq(c.mountRestrictedPreview(b,notice,page,item),true);eq(b.children.length,1);
const img=b.children[0];eq(img.src,url);eq(img.crossOrigin,"anonymous");eq(img.referrerPolicy,"no-referrer");eq(img.loading,"lazy");eq(img.draggable,false);eq(b.disabled,true);
eq(c.bvSourceGate(page,item),false);eq(assigned.length,1);
img.onload();yes(notice.textContent.includes("Unsplash+ · prévia"));eq(b.disabled,true);
img.onerror();eq(img.removed,true);yes(b.classList.names.has("thumbFailed"));yes(notice.textContent.includes("Miniatura indisponível"));eq(assigned.length,1);eq(b.disabled,true);
const invalid=[{...item,url:"https://plus.unsplash.com/premium_photo-fixture?w=4000"},{...item,url:url+"&token=secret"},{...item,url:url+"&X-Amz-Signature=secret"},{...item,visibleImage:false},{...item,protected:true},{...item,previewRestricted:false},{...item,url:url.replace("https:","http:")},{...item,url:url.replace("plus.unsplash.com","other.example")},{...item,url:url.replace("https://","https://user:secret@")},{...item,url:url+"#fragment"}];
for(const x of invalid){const b2=button(),n2={textContent:""};eq(c.mountRestrictedPreview(b2,n2,page,x),false);eq(b2.children.length,0);yes(n2.textContent.includes("indisponível"))}
eq(c.mountRestrictedPreview(button(),{}, "https://other.example/gallery",item),false);
eq(assigned.length,1);
eq(c.bvSourceGate(page,{kind:"image",visibleImage:true,url:"https://images.unsplash.com/photo-fixture?auto=format&ixid=fake&ixlib=rb-4.1.0&w=640"}),true);
yes(popup.includes('p.disabled=!allowed'));yes(popup.includes('b.disabled=!allowed'));yes(popup.includes('d.disabled=submitting||!allowed'));yes(popup.includes('if(!allowed&&v.previewRestricted)mountRestrictedPreview'));
yes(content.includes('if(meta.previewRestricted===true)map.get(url).previewRestricted=true'));
const timing=content.split(/\r?\n/).find(l=>l.startsWith("function timingEvidence("));
vm.runInContext(timing+"\n"+content.slice(content.indexOf("function largeVisualLink("),content.indexOf("function scanModelDesk(")),c);
const detected=vm.runInContext(`
const owner={defaultView:{performance:{getEntriesByName(){return []}},getComputedStyle(){return {display:"block",visibility:"visible",opacity:"1"}}}};
globalThis.document=owner;
const candidate={currentSrc:${JSON.stringify(url)},src:"https://plus.unsplash.com/unselected.jpg",srcset:"unselected.jpg 200w, selected 415w",complete:true,isConnected:true,naturalWidth:415,naturalHeight:233,ownerDocument:owner,alt:"prévia",title:"",getAttribute(){return ""},closest(){return null},getClientRects(){return [{}]},getBoundingClientRect(){return {width:415,height:233}},getRootNode(){return {}}};
const rows=[];scanImageDesk({querySelectorAll(){return [candidate]}},owner,(url,kind,title,hint,meta)=>rows.push({url,kind,title,hint,...meta}));rows;`,c);
eq(detected.length,1);eq(detected[0].url,url);eq(detected[0].previewRestricted,true);eq(detected[0].visibleImage,true);eq(c.deskMatches(detected[0],"image"),true);eq(c.bvSourceGate(page,detected[0]),false);
console.log(JSON.stringify({pass:true,checks,syntheticUi:true,networkRequests:0,exactObservedSource:true,anonymous:true,errorNoRetry:true,downloadGatePreserved:true,srcsetDetected:true},null,2));

// Public marked and unmarked patterns; main image dimensions observed in live page.
eq(c.bvRestrictedPreviewUrl(page,{...item,url:"https://plus.unsplash.com/premium_photo-fixture?q=80&w=1274&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=synthetic",width:1274,height:716}),"https://plus.unsplash.com/premium_photo-fixture?q=80&w=1274&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=synthetic");
eq(c.bvRestrictedPreviewUrl(page,{...item,url:"https://plus.unsplash.com/premium_photo-fixture?mark=original&w=415"}),"https://plus.unsplash.com/premium_photo-fixture?mark=original&w=415");
eq(c.bvRestrictedPreviewUrl(page,{...item,width:3000}),null);
eq(c.bvRestrictedPreviewUrl(page,{...item,url:item.url+"&dpr=2"}),null);
console.log(JSON.stringify({totalChecks:checks,pass:true,fromRealPageShape:true,networkRequests:0,markedAndUnmarkedOriginal:true},null,2));

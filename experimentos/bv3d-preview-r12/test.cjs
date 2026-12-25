// Native MV3 local-file GLB preview QA; authored fixtures only.
const {chromium}=require("playwright");
const fs=require("fs"),fsp=require("fs/promises"),path=require("path"),os=require("os"),http=require("http"),cp=require("child_process"),assert=require("assert/strict"),crypto=require("crypto");
const PIN="735175b74ab3b6e4361dc65390227cb59be7f52d",REL="experimentos/ux-modular-r3-20261225/extension",OUT=path.resolve("bv3d-preview-proof");
const checks=[],errors=[],externals=[],requests=[],runs=[];let downloads=0;
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
function check(name,v,data={}){checks.push({name,pass:!!v,...data});assert.ok(v,name);}
function fixture(opt={}){
 const data=Buffer.alloc(6*32+8);
 const ps=[[-1,-.6,0],[-.2,-.6,0],[-.55,.65,.25],[.15,-.45,.05],[1,-.35,.05],[.6,.65,-.1]];
 for(let i=0;i<6;i++){const uv=[i%3===1?1:0,i%3===2?1:0];[...ps[i],0,0,1,...uv].forEach((v,j)=>data.writeFloatLE(v,i*32+j*4));}
 for(let i=0;i<3;i++)data.writeUInt16LE(i,192+2*i);
 if(opt.badIndex)data.writeUInt16LE(3,196);
 if(opt.nanUV)data.writeFloatLE(NaN,24);
 if(opt.nanPosition)data.writeFloatLE(Infinity,0);
 if(opt.zeroNormal){for(let i=0;i<3;i++)data.writeFloatLE(0,i*32+20);}
 const d={asset:{version:"2.0",generator:"R12 own proof"},scene:0,scenes:[{nodes:[0,1]}],nodes:[{mesh:0},{mesh:1,translation:[.15,.05,0],rotation:[0,0,Math.sin(.13),Math.cos(.13)],scale:[.9,.9,.9]}],buffers:[{byteLength:data.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:96,byteStride:32},{buffer:0,byteOffset:96,byteLength:96,byteStride:32},{buffer:0,byteOffset:192,byteLength:6}],accessors:[],meshes:[],materials:[{pbrMetallicRoughness:{baseColorFactor:[.9,.15,.08,1]}},{pbrMetallicRoughness:{baseColorFactor:[.08,.85,.2,1]}}]};
 for(let v=0;v<2;v++)for(const [byteOffset,type] of [[0,"VEC3"],[12,"VEC3"],[24,"VEC2"]])d.accessors.push({bufferView:v,byteOffset,componentType:5126,type,count:3});
 d.accessors.push({bufferView:2,componentType:5123,type:"SCALAR",count:3});
 d.meshes=[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:6,material:0}]},{primitives:[{attributes:{POSITION:3,NORMAL:4,TEXCOORD_0:5},material:1}]}];
 if(opt.matrix)d.nodes[0].matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 if(opt.alpha)d.materials[0].alphaMode="BLEND";
 if(opt.external)d.images=[{uri:"https://invalid.example/owned-fixture-never-fetch.png"}];
 const j=Buffer.from(JSON.stringify(d));const p=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]),h=Buffer.alloc(20),bh=Buffer.alloc(8);
 h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+p.length+data.length,8);h.writeUInt32LE(p.length,12);h.writeUInt32LE(0x4e4f534a,16);bh.writeUInt32LE(data.length,0);bh.writeUInt32LE(0x004e4942,4);
 return Buffer.concat([h,p,bh,data]);
}
const good=fixture();
function pins(tmp){
 const l=cp.execFileSync("git",["ls-tree","-r",PIN,REL],{encoding:"utf8"}).trim().split("\n");
 const modified=new Set(["bv3d-ui.js","popup.html"]);
 return l.map(s=>{const m=s.match(/^\d+ blob ([a-f0-9]{40})\t(.+)$/);assert.ok(m,s);
  const orig=cp.execFileSync("git",["cat-file","blob",m[1]],{maxBuffer:16*1048576}),name=m[2].slice(REL.length+1),target=path.join(tmp,name);
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,orig);
  const before=cp.execFileSync("git",["hash-object","--no-filters",target],{encoding:"utf8"}).trim();
  const after=cp.execFileSync("git",["hash-object","--no-filters",m[2]],{encoding:"utf8"}).trim();
  assert.equal(before,m[1]);if(!modified.has(name))assert.equal(after,before,name);else assert.notEqual(after,before,name);
  return {name,original:before,candidate:after};
 });
}
async function launch(ext,origin){
 const profile=await fsp.mkdtemp(path.join(os.tmpdir(),"bv3d-r12-"));
 const ctx=await chromium.launchPersistentContext(profile,{channel:"chromium",headless:true,acceptDownloads:true,viewport:{width:1040,height:850},args:["--disable-extensions-except="+ext,"--load-extension="+ext]});
 ctx.on("request",r=>{const u=r.url();if(/^https?:/.test(u)&&!u.startsWith(origin+"/"))externals.push(u);});
 await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+"/")?r.continue():r.abort());
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent("serviceworker",{timeout:20000}),id=new URL(worker.url()).host;
 const version=await worker.evaluate(()=>({version:chrome.runtime.getManifest().version,mv:chrome.runtime.getManifest().manifest_version,agent:navigator.userAgent}));
 const source=await ctx.newPage();source.on("pageerror",e=>errors.push(String(e)));await source.goto(origin+"/page");
 const tid=await worker.evaluate(async url=>(await chrome.tabs.query({})).find(t=>t.url===url)?.id,origin+"/page");
 const popup=await ctx.newPage();popup.on("pageerror",e=>errors.push(String(e)));popup.on("download",()=>downloads++);
 await popup.goto("chrome-extension://"+id+"/popup.html?sourceTab="+tid);await popup.waitForFunction(()=>document.querySelector("#count")?.textContent.includes("Detectados:"));
 await popup.locator('button[data-kind="model"]').click();await popup.locator("#bv3dTab").click();
 const panel=popup.locator("#bv3dPanel"),report=panel.locator("pre");await panel.getByText("Nenhum arquivo 3D direto autorizado encontrado.",{exact:false}).waitFor();
 return {ctx,popup,panel,report,profile,version};
}
async function select(b,bytes,name="owned.glb"){
 await b.panel.locator('input[type=file]').setInputFiles({name,mimeType:"model/gltf-binary",buffer:bytes});
 await b.popup.waitForFunction(()=>{const t=document.querySelector("#bv3dPanel pre")?.textContent||"";return t.includes("arquivo local selecionado")||t.startsWith("Recusado:");});
 const t=await b.report.textContent();return t.startsWith("{")?JSON.parse(t):t;
}
async function pixels(b){
 return b.panel.locator("canvas").evaluate(c=>{const p=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let red=0,green=0,opaque=0;for(let i=0;i<p.length;i+=4){if(p[i+3])opaque++;if(p[i]>140&&p[i+1]<90&&p[i+2]<90&&p[i+3]>200)red++;if(p[i+1]>130&&p[i]<90&&p[i+2]<110&&p[i+3]>200)green++;}let sig=2166136261;for(const v of p)sig=Math.imul(sig^v,16777619);return{red,green,opaque,sig:sig>>>0};});
}
let server,base,sessions=[],sourcePins;
async function run(){
 fs.mkdirSync(OUT,{recursive:true});base=await fsp.mkdtemp(path.join(os.tmpdir(),"bv3d-orig-"));sourcePins=pins(base);
 check("40 original blobs reproduced; 38 unchanged candidate blobs",sourcePins.length===40&&sourcePins.filter(p=>p.original===p.candidate).length===38);
 const added=cp.execFileSync("git",["ls-files",REL],{encoding:"utf8"}).trim().split("\n");
 check("only one added module in extension",added.length===41&&added.includes(REL+"/bv3d-preview.js"));
 server=http.createServer((req,res)=>{requests.push(req.url);const b=Buffer.from("<!doctype html><title>Own local QA</title><h1>Own local file preview QA</h1>");res.writeHead(200,{"Content-Type":"text/html","Content-Length":b.length});res.end(b);});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const baseline=await launch(base,origin);sessions.push(baseline);runs.push({arm:"baseline",...baseline.version});
 check("baseline actual MV3",baseline.version.mv===3);
 const orig=await select(baseline,good);
 check("baseline structural receipt but no GLB canvas",orig.state==="verified-import"&&orig.sha256===sha(good)&&await baseline.panel.locator("canvas").count()===0);
 await baseline.popup.screenshot({path:path.join(OUT,"baseline-no-preview.png"),fullPage:true});
 await baseline.ctx.close();
 const b=await launch(path.resolve(REL),origin);sessions.push(b);runs.push({arm:"candidate",...b.version});
 check("candidate actual MV3",b.version.mv===3&&b.version.version==="0.7.9");
 const receipt=await select(b,good);
 check("local bytes preserved and license unverified",receipt.sha256===sha(good)&&receipt.license==="não verificada pelo programa"&&receipt.state==="verified-import");
 check("indexed and non-indexed triangles, normals UV and colors decoded",receipt.preview?.state==="rendered-preview"&&receipt.preview.vertices===6&&receipt.preview.triangles===2&&receipt.preview.normals===6&&receipt.preview.uv===6&&receipt.preview.baseColors.length===2,{receipt});
 await b.panel.locator("canvas").waitFor({state:"visible"});
 const ratio=await b.panel.locator("canvas").evaluate(c=>{const r=c.getBoundingClientRect();return{w:r.width,h:r.height,ratio:r.width/r.height,top:r.top,bottom:r.bottom};});check("native canvas aspect ratio preserved in visible popup",Math.abs(ratio.ratio-640/360)<.02&&ratio.top>=0&&ratio.bottom<=850,{ratio});
 await b.panel.locator("canvas").screenshot({path:path.join(OUT,"candidate-canvas.png")});
 const first=await pixels(b);check("actual canvas colored pixels red and green",first.red>100&&first.green>100&&first.opaque>1000,{first});
 await b.popup.screenshot({path:path.join(OUT,"candidate-solid-colors.png"),fullPage:true});
 await b.panel.getByRole("button",{name:"Girar →"}).click();const second=await pixels(b);check("rotation changes actual raster",second.sig!==first.sig&&second.red>100&&second.green>100,{second});
 await b.panel.getByRole("button",{name:"Repor vista"}).click();check("reset restores identical raster signature",(await pixels(b)).sig===first.sig);
 const canvas=b.panel.locator("canvas");await canvas.focus();await canvas.press("ArrowLeft");check("keyboard rotation changes raster",(await pixels(b)).sig!==first.sig);
 const beforePointer=await pixels(b);const box=await canvas.boundingBox();await b.popup.mouse.move(box.x+box.width/2,box.y+box.height/2);await b.popup.mouse.down();await b.popup.mouse.move(box.x+box.width/2+35,box.y+box.height/2+12,{steps:3});await b.popup.mouse.up();
 check("pointer rotation visible", (await pixels(b)).sig!==beforePointer.sig);
 await b.panel.getByRole("button",{name:"Fechar"}).click();check("close releases canvas",await b.panel.locator("canvas").count()===0);
 for(const [name,opt] of [["index",{badIndex:true}],["UV",{nanUV:true}],["normal",{zeroNormal:true}],["position",{nanPosition:true}],["matrix",{matrix:true}],["alpha",{alpha:true}]]){
  await select(b,good);const result=await select(b,fixture(opt));
  check("declines "+name+" without stale canvas",result.state==="verified-import"&&result.preview?.state==="not-previewed"&&await b.panel.locator("canvas").count()===0,{reason:result.preview?.reason});
 }
 await select(b,good);const ext=await select(b,fixture({external:true}));
 check("external dependency refused by original gate, old canvas gone",typeof ext==="string"&&/Imagem externa/.test(ext)&&await b.panel.locator("canvas").count()===0);
 await select(b,good);const bad=await select(b,Buffer.alloc(32));
 check("invalid GLB refused, old canvas gone",typeof bad==="string"&&/Cabeçalho GLB/.test(bad)&&await b.panel.locator("canvas").count()===0);
 await b.popup.screenshot({path:path.join(OUT,"candidate-refused.png"),fullPage:true});
 check("no local preview downloads or external requests",downloads===0&&externals.length===0&&requests.every(u=>u==="/page"||u==="/favicon.ico"),{downloads,externals,requests});
 check("no page errors",errors.length===0,{errors});
}
(async()=>{try{await run();}catch(e){console.error(e);process.exitCode=1;const b=sessions.at(-1);if(b)await b.popup.screenshot({path:path.join(OUT,"failure.png"),fullPage:true}).catch(()=>{});}finally{
 fs.mkdirSync(OUT,{recursive:true});const proof={schema:"bv3d-preview-r12/1",pin:PIN,sourcePins,runs,checks,requests,downloads,externals,errors,fixture:{sha256:sha(good),bytes:good.length}};fs.writeFileSync(path.join(OUT,"proof.json"),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof,null,2));for(const b of sessions){await b.ctx.close().catch(()=>{});await fsp.rm(b.profile,{recursive:true,force:true}).catch(()=>{});}if(base)await fsp.rm(base,{recursive:true,force:true});if(server){server.closeAllConnections?.();await new Promise(r=>server.close(r));}}})();

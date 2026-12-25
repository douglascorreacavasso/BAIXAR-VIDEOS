// Isolated extension QA. All fixtures authored below; no external asset URLs.
const {chromium} = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const PIN = '735175b74ab3b6e4361dc65390227cb59be7f52d';
const extRel = 'experimentos/ux-modular-r3-20261225/extension';
const ext = path.resolve(extRel);
const out = path.resolve('bv3d-proof');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const checks=[], errors=[], browserExternal=[], requests=[];
let context, origin, second, server, other, profile, version, proof;
let downloadEvents=0, popup;
function check(name, condition, data={}) { checks.push({name,pass:!!condition,...data}); assert.ok(condition,name); }
function leafPins() {
 const listing = cp.execFileSync('git',['ls-tree','-r',PIN,extRel],{encoding:'utf8'}).trim().split('\n');
 return listing.map(l=>{const m=l.match(/^\d+ blob ([a-f0-9]{40})\t(.+)$/);assert.ok(m,'not a source blob');
  const actual=cp.execFileSync('git',['hash-object','--no-filters',m[2]],{encoding:'utf8'}).trim();
  assert.equal(actual,m[1],m[2]);return {path:m[2],sha:actual};});
}
function makeGLB(n) {
 assert.equal(n%3,0); const data=Buffer.alloc(n*32); const min=[0,0,0],max=[0,0,0];
 for(let i=0;i<n;i++){const tile=Math.floor(i/3),k=i%3,x=tile%500+(k===1?.75:0),y=Math.floor(tile/500)+(k===2?.75:0),z=0;
  const a=[x,y,z,0,0,1,k===1?1:0,k===2?1:0]; a.forEach((v,j)=>data.writeFloatLE(v,i*32+j*4));max[0]=Math.max(max[0],x);max[1]=Math.max(max[1],y);
 }
 const doc={asset:{version:'2.0',generator:'BV3D own QA'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],buffers:[{byteLength:data.length}],bufferViews:[{buffer:0,byteOffset:0,byteLength:data.length,byteStride:32,target:34962}],accessors:[{bufferView:0,byteOffset:0,componentType:5126,count:n,type:'VEC3',min,max},{bufferView:0,byteOffset:12,componentType:5126,count:n,type:'VEC3'},{bufferView:0,byteOffset:24,componentType:5126,count:n,type:'VEC2'}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},material:0}]}],materials:[{name:'lavender-QA',pbrMetallicRoughness:{baseColorFactor:[.5,.4,.8,1],roughnessFactor:.8}}]};
 const j=Buffer.from(JSON.stringify(doc));const json=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.alloc(20);h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+json.length+data.length,8);h.writeUInt32LE(json.length,12);h.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(data.length,0);bh.writeUInt32LE(0x004e4942,4);
 return Buffer.concat([h,json,bh,data]);
}
const small=makeGLB(3),large=makeGLB(660000),bad=Buffer.alloc(32,0);
const largeHash=hash(large),smallHash=hash(small);
function link(id,href,label,attrs='data-bv3d-owner="explicit-local" data-bv3d-license="CC0-1.0" data-bv3d-creator="fixture-author"') {
 return '<p><a id="'+id+'" href="'+href+'" download '+attrs+'>'+label+'</a></p>';
}
function listen(s) {return new Promise((ok,fail)=>s.listen(0,'127.0.0.1',()=>ok('http://127.0.0.1:'+s.address().port)).once('error',fail));}
function send(res,code,ct,data,headers={}) {
 res.writeHead(code,{'Content-Type':ct,'Content-Length':data.length,...headers});res.end(data);
}
function record(req,where){requests.push({where,path:req.url,method:req.method,cookie:!!req.headers.cookie,authorization:!!req.headers.authorization,referer:!!req.headers.referer});}
const tick=ms=>new Promise(r=>setTimeout(r,ms));
async function run(){
 fs.mkdirSync(out,{recursive:true});
 const pins=leafPins();check('all exact candidate blobs',pins.length>=30,{count:pins.length});
 check('large fixture is over generic 16 MiB and below dedicated 32 MiB',large.length>16*1024*1024&&large.length<32*1024*1024,{bytes:large.length,sha256:largeHash});
 other=http.createServer((req,res)=>{record(req,'second');send(res,200,'model/gltf-binary',small);});
 second=await listen(other);
 server=http.createServer((req,res)=>{
  record(req,'primary');
  const p=new URL(req.url,'http://localhost').pathname;
  if(p==='/page'){
   const owned='data-bv3d-owner="explicit-local" data-bv3d-license="CC0-1.0" data-bv3d-creator="fixture-author"';
   const html='<!doctype html><title>BV3D own fixture</title><h1>Author-owned geometry</h1>'+link('large','/large.glb','Large own geometry')+link('small','/small.glb','Small own geometry')+link('bad','/bad.glb','Invalid fixture')+link('redirect','/redirect.glb','Redirect fixture')+link('race','/race.glb','Stale fixture')+link('big','/too-large.glb','Over limit fixture')+link('hidden','/hidden.glb','Hidden fixture',owned+' hidden')+link('token','/token.glb?token=QA_SYNTHETIC','Token fixture')+link('remote',second+'/cross.glb','Cross fixture')+link('nolic','/nolic.glb','No license fixture','data-bv3d-owner="explicit-local" data-bv3d-creator="fixture-author"')+link('notowned','/notowned.glb','Official export only','data-bv3d-license="CC0-1.0" data-bv3d-creator="fixture-author"');
   return send(res,200,'text/html',Buffer.from(html));
  }
  if(p==='/redirect.glb'){res.writeHead(302,{Location:second+'/redirect-target.glb'});return res.end();}
  if(p==='/too-large.glb'){res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':34*1024*1024});res.flushHeaders();setTimeout(()=>{if(!res.destroyed)res.end(Buffer.alloc(64));},1200);return;}
  if(p==='/large.glb')return send(res,200,'model/gltf-binary',large);
  if(p==='/bad.glb')return send(res,200,'model/gltf-binary',bad);
  if(p.endsWith('.glb'))return send(res,200,'model/gltf-binary',small);
  send(res,404,'text/plain',Buffer.from('not found'));
 });
 origin=await listen(server);
 profile=await fsp.mkdtemp(path.join(os.tmpdir(),'bv3d-r11-'));
 context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,acceptDownloads:true,viewport:{width:1040,height:780},args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 context.on('request',r=>{const url=r.url();if(/^https?:/.test(url)&&!url.startsWith(origin+'/')&&!url.startsWith(second+'/'))browserExternal.push(url);});
 await context.route(/^https?:\/\//,async r=>{const url=r.request().url();if(url.startsWith(origin+'/')||url.startsWith(second+'/'))return r.continue();browserExternal.push(url);return r.abort();});
 let worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:20000});
 const id=new URL(worker.url()).host;
 version=await worker.evaluate(()=>({version:chrome.runtime.getManifest().version,mv:chrome.runtime.getManifest().manifest_version,agent:navigator.userAgent}));
 check('real MV3 worker',version.version==='0.7.9'&&version.mv===3,{version});
 const source=await context.newPage();source.on('pageerror',e=>errors.push(String(e)));
 await context.addCookies([{name:'qa_session',value:'synthetic-only',url:origin}]);
 await source.goto(origin+'/page');await source.waitForSelector('#large');
 const tid=await worker.evaluate(async url=>(await chrome.tabs.query({})).find(t=>t.url===url)?.id,origin+'/page');assert.ok(tid);
 popup=await context.newPage();popup.on('pageerror',e=>errors.push(String(e)));popup.on('download',()=>downloadEvents++);
 await popup.goto('chrome-extension://'+id+'/popup.html?sourceTab='+tid);
 await popup.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('Detectados:'));
 await popup.locator('button[data-kind="model"]').click();await popup.locator('#bv3dTab').click();
 const panel=popup.locator('#bv3dPanel'),report=panel.locator('pre'), cards=panel.locator('article');
 await panel.getByText('Large own geometry',{exact:true}).waitFor({timeout:15000});
 const all=await cards.allTextContents();check('only eligible visible licensed direct models shown',all.length===7&&['Large own geometry','Small own geometry','Invalid fixture','Redirect fixture','Stale fixture','Over limit fixture','Official export only'].every(t=>all.some(s=>s.includes(t)))&&!all.some(s=>/Hidden fixture|Token fixture|Cross fixture|No license fixture/.test(s)),{cards:all.length});
 const official=cards.filter({hasText:'Official export only'});check('unowned official handoff is not a fetch action',await official.getByRole('button',{name:'Abrir exportação no site (sem captura)'}).count()===1&&await official.getByRole('button',{name:'Verificar e guardar original'}).count()===0);
 check('generic model cards not downloadable through generic gate',await popup.locator('#list article[data-kind="model"]').count()>0&&await popup.locator('#list article[data-kind="model"][data-allowed="true"]').count()===0);
 function action(label){return cards.filter({hasText:label}).getByRole('button',{name:'Verificar e guardar original'});}
 async function confirmClick(label,accept=true){const dialog=popup.waitForEvent('dialog');const pending=action(label).click();const d=await dialog;assert.equal(d.type(),'confirm');assert.match(d.message(),/CC0-1.0/);if(accept)await d.accept();else await d.dismiss();await pending;await action(label).waitFor({state:'visible'});await popup.waitForFunction(label=>[...document.querySelectorAll('#bv3dPanel article')].find(a=>a.textContent.includes(label))?.querySelector('button')?.disabled===false,label,{timeout:40000});}
 const n0=requests.length, d0=downloadEvents;
 await confirmClick('Small own geometry',false);await tick(450);
 check('cancel explicit consent sends zero asset requests and downloads',!requests.slice(n0).some(r=>r.path==='/small.glb')&&downloadEvents===d0);
 async function verified(label,expected,vertices){
  const download=popup.waitForEvent('download',{timeout:40000});
  await confirmClick(label);const d=await download;const target=await d.path();const actual=await fsp.readFile(target);
  await popup.waitForFunction(expectedHash=>document.querySelector('#bv3dPanel pre')?.textContent.includes(expectedHash),hash(expected),{timeout:30000});
  const r=JSON.parse(await report.textContent());
  check(label+' receipt is structurally valid',r.original.state==='verified-import'&&r.original.vertices===vertices&&r.original.triangles===vertices/3&&r.original.bytes===expected.length&&r.original.sha256===hash(expected)&&r.creator==='fixture-author'&&r.license==='CC0-1.0',{receipt:r});
  check(label+' actual downloaded bytes equal original',actual.equals(expected),{bytes:actual.length,sha256:hash(actual),filename:d.suggestedFilename()});
  await popup.screenshot({path:path.join(out,label.startsWith('Large')?'large-glb.png':'small-glb.png'),fullPage:true});
 }
 await verified('Small own geometry',small,3);
 await verified('Large own geometry',large,660000);
 const payloads=requests.filter(r=>r.path==='/small.glb'||r.path==='/large.glb');
 check('direct fetch omitted cookies authorization and referrer',payloads.length===2&&payloads.every(r=>r.method==='GET'&&!r.cookie&&!r.authorization&&!r.referer),{requests:payloads});
 const dlBefore=downloadEvents;
 await confirmClick('Invalid fixture');
 await popup.waitForFunction(()=>document.querySelector('#bv3dPanel pre')?.textContent.includes('Cabeçalho GLB inválido'));
 check('invalid GLB refused before download',downloadEvents===dlBefore);
 await confirmClick('Redirect fixture');
 await popup.waitForFunction(()=>document.querySelector('#bv3dPanel pre')?.textContent.includes('Não concluído:'));
 await action('Redirect fixture').waitFor({state:'visible'});await tick(200);
 check('redirect target never contacted',requests.some(r=>r.path==='/redirect.glb')&&!requests.some(r=>r.path==='/redirect-target.glb')&&downloadEvents===dlBefore);
 await source.locator('#race').evaluate(a=>a.setAttribute('data-bv3d-owner','revoked'));
 await confirmClick('Stale fixture');
 await popup.waitForFunction(()=>document.querySelector('#bv3dPanel pre')?.textContent.includes('Oferta mudou.'));
 check('changed ownership refused before asset request',!requests.some(r=>r.path==='/race.glb')&&downloadEvents===dlBefore);
 await confirmClick('Over limit fixture');
 await popup.waitForFunction(()=>document.querySelector('#bv3dPanel pre')?.textContent.includes('Limite de 32 MiB'));
 check('over-limit header rejected before download',requests.some(r=>r.path==='/too-large.glb')&&downloadEvents===dlBefore);
 check('hidden query cross missing license and unowned assets never fetched',!requests.some(r=>r.where==='second'||/\/(?:hidden|token|cross|nolic|notowned)\.glb/.test(r.path)));
 await popup.screenshot({path:path.join(out,'gate-refusal.png'),fullPage:true});
 const fixtureFile=path.join(profile,'local-large.glb');await fsp.writeFile(fixtureFile,large);
 await panel.locator('input[type=file]').setInputFiles(fixtureFile);
 await popup.waitForFunction(()=>document.querySelector('#bv3dPanel pre')?.textContent.includes('arquivo local selecionado'),{},{timeout:30000});
 const lr=JSON.parse(await report.textContent());
 check('local large import uses original hash but does not assert license',lr.state==='verified-import'&&lr.sha256===largeHash&&lr.license==='não verificada pelo programa'&&downloadEvents===dlBefore,{receipt:lr});
 check('no observed external browser requests or page errors',!browserExternal.length&&!errors.length,{browserExternal,errors});
 proof={schema:'bv3d-browser-r11/1',candidate:PIN,sourcePins:pins,browser:version,checks,requests,downloadEvents,fixtures:{small:{bytes:small.length,sha256:smallHash},large:{bytes:large.length,sha256:largeHash}},browserExternal,errors};
}
(async()=>{try{await run();}catch(e){console.error(e);process.exitCode=1;if(popup)await popup.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});proof={schema:'bv3d-browser-r11/1',candidate:PIN,browser:version,checks,requests,downloadEvents,browserExternal,errors,error:String(e.stack||e)};}
 finally{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof,null,2));if(context)await context.close().catch(()=>{});if(server)server.closeAllConnections?.();if(other)other.closeAllConnections?.();if(server)await new Promise(r=>server.close(r));if(other)await new Promise(r=>other.close(r));if(profile)await fsp.rm(profile,{recursive:true,force:true}).catch(()=>{});}
})();
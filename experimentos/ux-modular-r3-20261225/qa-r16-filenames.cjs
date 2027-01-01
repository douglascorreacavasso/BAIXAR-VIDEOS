const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.join(__dirname,'extension');
const code=fs.readFileSync(path.join(dir,'core.js'),'utf8'),popup=fs.readFileSync(path.join(dir,'popup.js'),'utf8'),html=fs.readFileSync(path.join(dir,'popup.html'),'utf8');
const ctx=vm.createContext({URL,console,Set,Map});vm.runInContext(code,ctx);let n=0;const eq=(x,y)=>{assert.strictEqual(x,y);n++};const yes=x=>{assert(x);n++};
const names=['CON','aux.txt','COM0','CONIN$','LPT²','NUL','CLOCK$','a/b\\c','..',' . ','a\u0000b','a\u202eb','A\uFFFF','x\uD800','Cão 🚀 α','um arquivo... ','😺'.repeat(200),'A'.repeat(500),'  .foo '];
for(const name of names){const file=ctx.pathFor(name,[name,name,name,name,name],name,'image','https://images.unsplash.com/photo-fixture','image.webp');yes(ctx.validRelativePath(file));yes(file.endsWith('.webp'));yes(file.split('/').every(v=>!ctx.winReserved(v)));}
for(const invalid of ['CON.txt','x/CONIN$/a.jpg','COM0.txt','../file','C:/file','x\\file','x/..','x/y. ','a/\uFFFF','a/\u202e'])eq(ctx.validRelativePath(invalid),false);
yes(ctx.validRelativePath('BAIXAR VIDEOS/Cão/Imagens/Fotos 01.jpg'));
const gate=(h)=>ctx.bvSourceGate('https://unsplash.com/gallery',{url:h,kind:'image',visibleImage:true,protected:false});
eq(gate('https://images.unsplash.com/photo-fixture?w=415&auto=format&fit=crop&q=80&ixlib=rb-4.1.0&ixid=synthetic'),true);
eq(gate('https://plus.unsplash.com/premium_photo-fixture?w=415&ixid=synthetic'),false);
eq(gate('https://images.unsplash.com/photo-fixture?w=415&token=secret'),false);
yes(popup.includes('api.runtime.getManifest().version'));yes(html.includes('id="extensionVersion"'));yes(!html.includes('<small>0.7.9</small>'));yes(popup.includes('prévia(s) Unsplash+'));
(async()=>{
const calls=[];const opt={filename:'BAIXAR VIDEOS/Cão/Imagens/Ótima imagem 🚀.jpg',url:'https://images.unsplash.com/photo-fixture?w=415',conflictAction:'uniquify'};
const api={downloads:{download:async o=>{calls.push({...o});if(calls.length===1)throw Error('Invalid filename');return 31}}};
eq(await ctx.downloadWithSafeFilename(api,opt),31);eq(calls.length,2);eq(calls[0].url,calls[1].url);yes(ctx.validRelativePath(calls[1].filename));yes(calls[1].filename.endsWith('.jpg'));yes(/^[\x20-\x7e]+$/.test(calls[1].filename));eq(opt.filename,calls[1].filename);
let count=0;try{await ctx.downloadWithSafeFilename({downloads:{download:async()=>{count++;throw Error('Network failure')}}},{...opt,filename:'normal.jpg'});throw Error('expected error');}catch(e){eq(e.message,'Network failure')}eq(count,1);
count=0;try{await ctx.downloadWithSafeFilename({downloads:{download:async()=>{count++;return 1}}},{...opt,filename:'CON.txt'});throw Error('expected invalid');}catch(e){yes(e.message.includes('Nome de arquivo inválido'))}eq(count,0);
console.log(JSON.stringify({pass:true,checks:n,onlyRetryExplicitInvalidFilename:true,downloadGateUnchanged:true,fixtureNetworkRequests:0},null,2));})().catch(e=>{console.error(e);process.exitCode=1});


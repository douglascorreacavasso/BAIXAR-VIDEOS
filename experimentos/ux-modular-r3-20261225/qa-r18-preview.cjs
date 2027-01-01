const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path'),{webcrypto}=require('crypto');
const dir=path.join(__dirname,'extension');let calls=0,opts=[],fetchMode='ok',dim=[415,233],downloads=[],history=[];
const page='https://unsplash.com/pt-br/fotografias/fixture-public-preview';
const url='https://plus.unsplash.com/premium_photo-fixture-preview?w=415&auto=format&fit=crop&ixid=fixture';
const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);
const ctx=vm.createContext({URL,TextEncoder,TextDecoder,crypto:webcrypto,Blob,AbortSignal,Response,Uint8Array,btoa,console,fetch:async(u,o)=>{calls++;opts.push({u,o});if(fetchMode==='blocked')return {ok:false,status:403}; if(fetchMode==='redirect')throw Error('redirect denied');const resp=new Response(bytes,{status:200,headers:{'Content-Type':fetchMode==='html'?'text/html':'image/png'}});Object.defineProperty(resp,'url',{value:u});return resp;},createImageBitmap:async()=>({width:dim[0],height:dim[1],close(){}}),apiMock:{downloads:{download:async o=>{downloads.push(o);return downloads.length;}},storage:{local:{set:async r=>history.push(r)}}}});
vm.runInContext(fs.readFileSync(path.join(dir,'core.js'),'utf8')+'\n'+fs.readFileSync(path.join(dir,'pending.js'),'utf8').split('const QKEY=')[0],ctx);
const run=(js)=>vm.runInContext(js,ctx);ctx.page=page;ctx.url=url;ctx.item={url,kind:'image',previewRestricted:true,loadedPreview:true,visibleImage:true,width:415,height:233,protected:false};
let n=0;const check=(a,msg)=>{assert.ok(a,msg);n++;};
(async()=>{
 check(run('bvObservedPublicPreview(page,item)'),'public preview');check(run('bvSourceGate(page,item)'),'selection gate');check(!run('bvPublicImageOffer(page,item)'),'not original offer');
 for(const k of ['loadedPreview','visibleImage','previewRestricted'])check(!run('bvSourceGate(page,{...item,['+JSON.stringify(k)+']:false})'),k);
 for(const spec of [{protected:true},{width:1800},{height:0},{url:url.replace('w=415','w=4000')},{url:url+'&token=a'},{url:url+'&w=415'},{url:url+'&dpr=2'},{url:url.replace('https:','http:')},{url:url.replace('plus.unsplash.com','mirror.invalid')},{url:url.replace('premium_photo-fixture-preview','photo-original')},{url:url+'#fragment'}]){ctx.spec=spec;check(!run('bvObservedPublicPreview(page,{...item,...spec})'),JSON.stringify(spec));}
 check(!run('bvObservedPublicPreview("https://other.invalid",item)'),'foreign page');
 check(run('imageConversionFor(item,"png")===null'),'no conversion');
 check(run('admitScanned([{index:0,url,filename:"fixture.png"},{index:1,url:url+"&x=1",filename:"other.png"}],[item],page).accepted.length===1'),'fresh candidates');
 check(run('bvOriginProof(page,item).item.loadedPreview'),'proof');
 const p=await run('trackedDownload(apiMock,{url,filename:"BAIXAR VIDEOS/Imagens/Teste",saveAs:false},bvOriginProof(page,item))');
 check(p===1,'id');check(downloads[0].filename.endsWith('-previa.png'),'label');check(downloads[0].url==='data:image/png;base64,'+Buffer.from(bytes).toString('base64'),'exact bytes');check(opts[0].u===url,'exact URL');check(opts[0].o.credentials==='omit'&&opts[0].o.redirect==='error'&&opts[0].o.referrerPolicy==='no-referrer','no credentials/redirect');check(history.length===1,'receipt');
 for(const mode of ['blocked','redirect','html']){fetchMode=mode;await assert.rejects(run('trackedDownload(apiMock,{url,filename:"Teste.png"},bvOriginProof(page,item))'));n++;check(downloads.length===1,'no download on '+mode);}
 fetchMode='ok';dim=[5000,233];await assert.rejects(run('trackedDownload(apiMock,{url,filename:"Teste.png"},bvOriginProof(page,item))'));n++;
 dim=[414,233];await run('trackedDownload(apiMock,{url,filename:"Teste.png"},bvOriginProof(page,item))');check(downloads.length===2,'accept genuine dimension variance');
 dim=[415,233];await assert.rejects(run('trackedDownload(apiMock,{url,filename:"Teste.png",imageFormat:"png"},bvOriginProof(page,item))'));n++;
 check(run('!queueEligible({...item,sourceOrigin:"https://unsplash.com",filename:"Teste.png"})'),'missing live token');
 check(run('queuePlan([], [{...item,index:0,sourceOrigin:"https://unsplash.com",sourcePage:page,sourceTabId:7,documentToken:"fixture",filename:"Teste.png"}],1,()=>"id").jobs[0].sessionOnly'),'preview queue session only');
 check(!run('queueEligible({...item,sourceOrigin:"https://unsplash.com",sourcePage:page,sourceTabId:7,documentToken:"fixture",filename:"Teste.png",imageFormat:"webp"})'),'preview conversion rejected');
 check(run('bvSourceGate(page,{url:"https://images.unsplash.com/photo-fixture?w=415&ixid=fixture",kind:"image",visibleImage:true})'),'free image remains');
 console.log(JSON.stringify({pass:true,checks:n,fetchCalls:calls,actualNetwork:0,mockDownloads:downloads.length,selectedPreview:true,bytesPreserved:true,authorizationDeniedNoDownload:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});


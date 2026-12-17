"use strict";
const fs=require("node:fs/promises"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright");
async function browserHandoff({base,dir,evidence,playerOrigin}){
 const root=path.resolve(__dirname,"../.."),extension=path.join(dir,"extension-fixture"),profile=path.join(dir,"chromium-profile");
 await fs.mkdir(extension);
 const names=["manifest.json","popup.html","popup.css","popup.js","docx.js","core.js","content.js","background.js","pending.js","history.html","history.css","history.js","verify.html","verify.js","instalado.html","instalado.js","converter.html","converter.js","converter.css","icone.png","icone.ico"];
 for(const n of names)await fs.copyFile(path.join(root,n),path.join(extension,n));
 const m=JSON.parse(await fs.readFile(path.join(extension,"manifest.json"),"utf8"));
 delete m.background.scripts;delete m.browser_specific_settings;
 // Test-only permission for the owned loopback fixture; no change to production manifest.
 m.host_permissions=["http://127.0.0.1/*"];m.permissions.push("webNavigation");m.optional_permissions=m.optional_permissions.filter(p=>p!=="webNavigation");
 await fs.writeFile(path.join(extension,"manifest.json"),JSON.stringify(m));
 const context=await chromium.launchPersistentContext(profile,{channel:"chromium",headless:true,acceptDownloads:true,args:["--disable-extensions-except="+extension,"--load-extension="+extension]});
 try{
  const worker=context.serviceWorkers()[0]||await context.waitForEvent("serviceworker",{timeout:20000});
  const id=new URL(worker.url()).host;
  const lesson=await context.newPage();await lesson.goto(base+"lesson.html");
  const sourceTab=await worker.evaluate(async url=>{const tabs=await chrome.tabs.query({});return tabs.find(t=>t.url===url)?.id},base+"lesson.html");
  assert.ok(Number.isInteger(sourceTab));
  const desk=await context.newPage();await desk.setViewportSize({width:1040,height:780});
  const errors=[];desk.on("pageerror",e=>errors.push(e.message));
  await desk.goto("chrome-extension://"+id+"/popup.html?sourceTab="+sourceTab);
  await desk.locator('[data-kind="video"]').click();
  const prepare=desk.getByRole("button",{name:"Preparar MP4",exact:true});
  await prepare.waitFor({state:"visible",timeout:20000});
  assert.equal(await prepare.count(),1);
  await desk.screenshot({path:path.join(evidence,"browser-desk.png")});
  desk.once("dialog",d=>d.dismiss());await prepare.click();
  assert.equal(await prepare.isEnabled(),true);
  desk.once("dialog",d=>d.accept());
  const event=desk.waitForEvent("download",{timeout:15000});
  await prepare.click();
  const download=await event;
  const task=path.join(evidence,"browser-export.json");await download.saveAs(task);
  assert.deepEqual(JSON.parse(await fs.readFile(task,"utf8")),{schema:"bv-hls-job/1",url:base+"master.m3u8",format:"mp4",quality:"best"});
  await desk.locator("#clear").click();assert.equal(await prepare.count(),0);
  // Real foreign-origin frame, MSE blob source, shadow root, HLS requests.
  for(const offered of [false,true]){
   const target=base+(offered?"embedded-offer.html":"embedded-playback.html");
   await lesson.goto(target);
   const frame=lesson.frame({url:playerOrigin+"/embed.html"});assert.ok(frame);
   await frame.waitForFunction(()=>document.body.dataset.ready==="yes"||!!document.body.dataset.error,{},{timeout:20000});
   assert.equal(await frame.locator("body").getAttribute("data-error"),null);
   await desk.goto("chrome-extension://"+id+"/popup.html?sourceTab="+sourceTab);
   await desk.locator('[data-kind="video"]').click();
   await desk.locator("#playerObservation").waitFor({state:"visible",timeout:20000});
   await desk.locator("#pickElement").click();
   const box=await lesson.locator("iframe").boundingBox();assert.ok(box);
   await lesson.mouse.click(box.x+box.width/2,box.y+box.height/2);
   await desk.bringToFront();
   await desk.locator("#scan").click();
   await desk.locator("#inspectionBar").waitFor({state:"visible",timeout:20000});
   await desk.locator("#playerObservationAction").click();
   await desk.locator("#playerObservationText").filter({hasText:"HLS / M3U8"}).waitFor({state:"visible",timeout:20000});
   await desk.locator("#framePanel").evaluate(el=>el.open=true);
   await desk.locator("#copyFrameReport").waitFor({state:"visible"});
   const count=await desk.getByRole("button",{name:"Preparar MP4",exact:true}).count();
   assert.equal(count,offered?1:0);
   await desk.screenshot({path:path.join(evidence,offered?"embedded-authorized.png":"embedded-playback-only.png"),fullPage:true});
   if(offered){
    desk.once("dialog",d=>d.accept());
    const exported=desk.waitForEvent("download",{timeout:15000});
    await desk.getByRole("button",{name:"Preparar MP4",exact:true}).click();
    await (await exported).saveAs(task);
    assert.equal(JSON.parse(await fs.readFile(task,"utf8")).url,base+"master.m3u8");
   }
  }
  assert.deepEqual(errors,[]);
  return task;
 }finally{await context.close();}
}
module.exports={browserHandoff};

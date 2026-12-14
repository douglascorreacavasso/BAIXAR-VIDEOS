"use strict";
const {chromium}=require("playwright");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"../.."),out=path.resolve(process.argv[2]||"popup-visual-evidence");
fs.mkdirSync(out,{recursive:true});
const html=fs.readFileSync(path.join(root,"popup.html"),"utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<link\b[^>]*href="popup\.css"[^>]*>/i,"").replace('src="icone.png"','src="data:image/png;base64,'+fs.readFileSync(path.join(root,"icone.png")).toString("base64")+'"');
const css=fs.readFileSync(path.join(root,"popup.css"),"utf8");
(async()=>{
 const browser=await chromium.launch({headless:true});
 const results=[];
 try{
  for(const [width,height] of [[620,600],[1040,780],[420,460],[360,380]])for(const theme of ["dark","light"])for(const expanded of [false,true]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
   try{
    await page.setContent(html);await page.addStyleTag({content:css});await page.mouse.move(0,0);
    if(width!==620)await page.evaluate(()=>document.documentElement.classList.add("workspace"));
    else {
     await page.setViewportSize({width:240,height:280});
     const intrinsic=await page.evaluate(()=>({width:document.body.offsetWidth,height:document.body.offsetHeight}));
     assert.deepEqual(intrinsic,{width:620,height:600});
     await page.setViewportSize({width,height});
    }
    await page.evaluate(({theme,expanded})=>{
     if(theme==="light")document.body.classList.add("light");
     for(const id of ["inspectionBar","playerObservation","framePanel","playerObservationAction"])document.getElementById(id).hidden=false;
     document.getElementById("framePanel").open=expanded;
     document.getElementById("inspectionText").textContent="iframe · 1480 × 597 · Player de outra origem: arquivo direto não confirmado.";
     document.getElementById("playerObservationText").textContent="Mídia identificada: 1 vídeo · HLS / M3U8 · 1920 × 1080 px (resolução observada).";
     document.getElementById("playerObservationHint").textContent="Transmissão detectada; download não disponível nesta extensão. Use a opção autorizada do site, se houver.";
     document.getElementById("frameStats").textContent="Sinais HLS observados · 1920 × 1080 · posição 27 / 615 s · 1 vídeo · 4 sinais HLS · 32 segmentos.";
     document.getElementById("frameAccessStatus").textContent="Nenhum link explícito de download observado. ".repeat(12);
     document.getElementById("copyFrameReport").disabled=false;
     document.getElementById("frameReportText").hidden=!expanded;
     document.getElementById("frameReportText").value=JSON.stringify({classification:"hls",metadata:{video:1,width:1920,height:1080}},null,2);
     document.getElementById("history").textContent="Downloads";
     for(let i=0;i<12;i++){const a=document.createElement("article");a.className="card";const check=document.createElement("input");check.type="checkbox";const preview=document.createElement("button");preview.className="preview";preview.textContent="▶";const d=document.createElement("div");d.textContent="Arquivo local de teste "+i;const b=document.createElement("button");b.className="primary";b.textContent="Baixar";a.append(check,preview,d,b);document.getElementById("list").append(a);}
    },{theme,expanded});
    const prefix=width+"x"+height+"-"+theme+"-"+(expanded?"open":"closed");
    await page.locator("main").evaluate(el=>el.scrollTop=0);
    await page.screenshot({path:path.join(out,prefix+"-top.png")});
    const contrast=await page.evaluate(()=>{
      const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
      const lum=c=>c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
      return [...document.querySelectorAll('button:not(:disabled):not(.icon)')].filter(b=>b.getClientRects().length).map(b=>{
        const s=getComputedStyle(b),a=lum(rgb(s.color)),z=lum(rgb(s.backgroundColor));
        return {text:b.textContent,ratio:(Math.max(a,z)+.05)/(Math.min(a,z)+.05)};
      });
    });
    for(const c of contrast)assert.ok(c.ratio>=4.5,prefix+" insufficient contrast: "+c.text+" "+c.ratio);
    const geometry=await page.evaluate(()=>{
      const main=document.querySelector("main"),footer=document.querySelector("footer"),r=footer.getBoundingClientRect(),m=main.getBoundingClientRect();
      return {overflow:main.scrollHeight>main.clientHeight,horizontal:document.documentElement.scrollWidth<=innerWidth+1,footerVisible:r.top>=0&&r.bottom<=innerHeight+1,mainAboveFooter:m.bottom<=r.top+1,footerTop:r.top};
    });
    assert.ok(geometry.overflow,prefix+" scroll");assert.ok(geometry.horizontal,prefix+" horizontal");assert.ok(geometry.footerVisible,prefix+" footer");assert.ok(geometry.mainAboveFooter,prefix+" footer overlap");
    for(const selector of ["#playerObservationAction",...(expanded?["#copyFrameReport","#frameReportText"]:[]),"#list article:last-child button.primary"]){
      const loc=page.locator(selector);await loc.scrollIntoViewIfNeeded();
      const visible=await loc.evaluate(el=>{const r=el.getBoundingClientRect(),m=document.querySelector("main").getBoundingClientRect();return r.top>=m.top-1&&r.bottom<=m.bottom+1&&r.left>=-1&&r.right<=innerWidth+1;});
      assert.ok(visible,prefix+" unreachable "+selector);
    }
    assert.equal(await page.locator("footer").evaluate(el=>el.getBoundingClientRect().top),geometry.footerTop);
    await page.screenshot({path:path.join(out,prefix+"-bottom.png")});
    results.push({width,height,theme,expanded,status:"passed"});
   }finally{await page.close();}
  }
 }finally{await browser.close();fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(results,null,2));}
 console.log(JSON.stringify({scenarios:results.length,status:"passed"}));
})().catch(e=>{console.error(e);process.exitCode=1;});

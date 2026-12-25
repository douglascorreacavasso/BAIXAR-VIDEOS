'use strict';
function imageDesk(category){return category==="image"||category==="photo";}
function dimensions(item){return Number.isFinite(item.width)&&Number.isFinite(item.height)&&item.width>0&&item.height>0?[item.width,item.height]:null;}
function resolutionMatches(item,category){
 if(!imageDesk(category))return true;
 const val=document.getElementById("resValue")?.value;
 if(!val)return true;
 const dim=dimensions(item);if(!dim)return false;
 const [w,h]=val.split("x").map(Number);
 const op=document.getElementById("resOperator").value;
 return op==="eq"?dim[0]===w&&dim[1]===h:op==="ge"?dim[0]*dim[1]>=w*h:dim[0]*dim[1]<=w*h;
}
function configureResolutions(items,category){
 const panel=document.getElementById("imageFilters");panel.hidden=!imageDesk(category);
 if(panel.hidden)return;
 const sel=document.getElementById("resValue"),last=sel.value;
 const keys=[...new Map(items.map(dimensions).filter(Boolean).map(d=>[d.join("x"),d])).values()].sort((a,b)=>b[0]*b[1]-a[0]*a[1]||b[0]-a[0]);
 const sig=keys.map(d=>d.join("x")).join("|");
 if(sel.dataset.sig===sig)return;sel.dataset.sig=sig;sel.replaceChildren(new Option("Todos",""));
 for(const [w,h] of keys)sel.add(new Option(w+" × "+h+" ("+(w*h/1e6).toFixed(2)+" MP)",w+"x"+h));
 sel.value=keys.some(d=>d.join("x")===last)?last:"";
}
function visibleDeskItems(){return filtered(deskScope(data,$("filter").value).filter(v=>bvSourceGate(tab?.url,v)),$("filter").value,$("search").value,listHidden());}
function syncDeskSelection(){
 const all=document.getElementById("selectAllDesk");
 if(!all)return;
 const shown=visibleDeskItems(),count=shown.filter(v=>selected.has(v.url)).length;const allDetected=filtered(deskScope(data,$("filter").value),$("filter").value,$("search").value,listHidden()).length;
 all.disabled=!shown.length;all.checked=shown.length>0&&count===shown.length;all.indeterminate=count>0&&count<shown.length;
 $("selectionCount").textContent=count+" / "+shown.length+" selecionados"+(allDetected>shown.length?" · "+(allDetected-shown.length)+" somente referência":"")+(selected.size>count?" ("+(selected.size-count)+" fora do filtro)":"");
 $("quickBatch").disabled=!count||submitting;$("queueDesk").disabled=!count||submitting;
}

async function showDocument(v){
 if(!bvSourceGate(tab?.url,v)||!confirm("Tenho autorização para ler esta cópia direta do documento."))return;
 close();playing=v;document.body.classList.add("playing");$("previewPanel").hidden=false;
 $("playerHeading").textContent="Documento";$("playerTitle").textContent=v.title;$("playerMeta").textContent=info(v);
 const output=$("documentPreview");output.hidden=false;output.textContent="Carregando documento…";
 try{
  const r=await fetch(v.url,{credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)});
  if(!r.ok||!/^text\/(plain|csv|markdown)(;|$)/i.test(r.headers.get("content-type")||""))throw Error("Prévia de texto não disponível para este formato.");
  const reader=r.body.getReader();const chunks=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>1024*1024){await reader.cancel();throw Error("Documento muito grande para prévia.");}chunks.push(value);}}finally{reader.releaseLock();}
  const txt=await new Blob(chunks).text();if(playing===v)output.textContent=txt;
 }catch(e){if(playing===v)output.textContent=e.message+" Use Baixar para a cópia autorizada.";}
}
function showBatchStatus(text){const el=document.getElementById("batchStatus");if(!el)return;el.hidden=false;el.textContent=text;}
async function refreshBatchStatus(storage){
 const last=storage["bv:lastBatch"];if(!last||last.state!=="active")return;
 if(last.total===0){showBatchStatus("Nenhum novo arquivo no lote · "+(last.rejected||0)+" recusados · "+(last.duplicates||0)+" já na fila.");return;}
 const response=await api.runtime.sendMessage({type:"queueStatus",tabId:tab?.id});const jobs=(response?.jobs||[]).filter(j=>j.batchId===last.id);
 const records=Object.entries(storage).filter(([k,v])=>k.startsWith("bv:download:")&&v?.batchId===last.id).map(([,v])=>v);
 const rows=await Promise.all(records.map(async r=>{try{const [d]=await api.downloads.search({id:r.id});return {d,r}}catch{return {d:null,r}}}));
 const completed=rows.filter(({d,r})=>d?.state==="complete"&&!["html","type","empty","short","missing"].includes(inspectTransfer(d,r.label))).length;
 const interrupted=rows.filter(({d,r})=>d?.state==="interrupted"||(d?.state==="complete"&&["html","type","empty","short","missing"].includes(inspectTransfer(d,r.label))));
 const failed=jobs.filter(j=>["failed","uncertain"].includes(j.state));
 const running=rows.filter(({d})=>d?.state==="in_progress").length;
 const waiting=Math.max(0,last.total-completed-interrupted.length-failed.length-running);
 const error=failed[0]?.error||interrupted[0]?.d?.error||(interrupted.length?"Arquivo não confirmado pelo navegador.":"");
 showBatchStatus("Lote: "+completed+"/"+last.total+" concluídos · "+running+" baixando · "+waiting+" em fila · "+(failed.length+interrupted.length)+" falhas"+(last.rejected?" · "+last.rejected+" recusados":"")+(last.duplicates?" · "+last.duplicates+" já na fila":"")+(error?" · "+error:""));
}
let deskProgressBusy=false;
async function updateDeskProgress(){
 if(deskProgressBusy)return;deskProgressBusy=true;
 try{
  const storage=await api.storage.local.get(null);await refreshBatchStatus(storage);const records=Object.entries(storage).filter(([key,v])=>key.startsWith("bv:download:")&&v?.id!=null).map(([,v])=>v).sort((a,b)=>b.at-a.at).slice(0,20);
  const rows=await Promise.all(records.map(async r=>{try{const [d]=await api.downloads.search({id:r.id});return d&&d.state==="in_progress"?{r,d}:null;}catch{return null;}}));
  const live=rows.filter(Boolean),panel=$("downloadDesk");panel.hidden=!live.length;panel.replaceChildren();
  for(const {r,d} of live){
   const line=document.createElement("div"),label=document.createElement("small"),progress=document.createElement("progress"),btn=document.createElement("button");
   const known=d.totalBytes>0;label.textContent=(String(r.label).split(/[/\\]/).pop()||"Download")+(known?" · "+Math.floor(d.bytesReceived/d.totalBytes*100)+"%":" · "+Math.round(d.bytesReceived/1024)+" KiB");
   if(known){progress.max=d.totalBytes;progress.value=d.bytesReceived;}else progress.removeAttribute("value");
   btn.textContent=d.paused?"Retomar":"Pausar";btn.onclick=async()=>{try{if(d.paused)await api.downloads.resume(d.id);else await api.downloads.pause(d.id);}catch(e){status(e.message);}await updateDeskProgress();};
   line.append(label,progress,btn);panel.append(line);
  }
 }catch{}finally{deskProgressBusy=false;}
}
document.addEventListener("DOMContentLoaded",()=>{document.body.classList.toggle("wideDesk",new URLSearchParams(location.search).has("sourceTab"));setInterval(updateDeskProgress,1000);updateDeskProgress();});

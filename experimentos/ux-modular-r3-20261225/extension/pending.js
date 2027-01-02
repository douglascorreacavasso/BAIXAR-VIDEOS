function queueEligible(v){const u=urlOf(v?.url);return !!u&&bvSourceGate((v.previewRestricted||v.cachedImage||v.visualQueue)?v.sourcePage:v.sourceOrigin,{url:v.url,kind:v.kind,protected:false,visibleImage:v.visibleImage===true,animatedPreview:v.animatedPreview===true,visibleVideo:v.visibleVideo===true,format:v.format,...bvPreviewProofFields(v),cachedImage:v.cachedImage===true,cacheKey:v.cacheKey})&&(!(v.previewRestricted||v.cachedImage||v.visualQueue)||Number.isInteger(v.sourceTabId)&&typeof v.documentToken==="string"&&(!v.previewRestricted||!v.imageFormat))&&validRelativePath(v.filename)&&(!v.imageFormat||(v.kind==="image"&&["png","jpeg","webp"].includes(v.imageFormat)))&&!/\.(m3u8|mpd|ts|m4s)$/i.test(u.pathname);}
function queuePlan(existing,items,now,makeId){const remaining=existing.filter(j=>j&&j.expires>now),active=remaining.filter(j=>["waiting","starting"].includes(j.state)),terminal=remaining.filter(j=>!["waiting","starting"].includes(j.state)).sort((a,b)=>b.created-a.created).slice(0,1000),jobs=[...active,...terminal],keys=new Set(active.map(j=>j.url+"\n"+j.filename));let activeCount=active.length;const accepted=[],rejected=[],duplicates=[],rejectedCapacity=[],rejectedPolicy=[];for(const v of items){if(!queueEligible(v)){rejected.push(v.index);rejectedPolicy.push(v.index);continue;}const k=v.url+"\n"+v.filename;if(keys.has(k)){duplicates.push(v.index);continue;}if(activeCount>=1000){rejected.push(v.index);rejectedCapacity.push(v.index);continue;}if(!keys.has(k)){jobs.push({id:makeId(),url:v.url,filename:v.filename,sourceOrigin:v.sourceOrigin,kind:v.kind,visibleImage:v.visibleImage===true,animatedPreview:v.animatedPreview===true,visibleVideo:v.visibleVideo===true,format:v.format,sessionOnly:bvSignedImage(v)||v.previewRestricted===true||v.cachedImage===true||v.visualQueue===true,...((v.previewRestricted||v.cachedImage||v.visualQueue)?{...bvPreviewProofFields(v),cachedImage:v.cachedImage===true,visualQueue:v.visualQueue===true,cacheKey:v.cacheKey,sourcePage:v.sourcePage,sourceTabId:v.sourceTabId,documentToken:v.documentToken}:{}),batchId:v.batchId||null,...(v.imageFormat?{imageFormat:v.imageFormat}:{}),created:now,expires:now+86400000,state:"waiting",attempts:0,nextAttemptAt:now});keys.add(k);activeCount++;}accepted.push(v.index);}return {jobs,accepted,rejected,duplicates,rejectedCapacity,rejectedPolicy};}
function queueRecover(jobs,now){return jobs.filter(j=>j&&j.expires>now).map(j=>j.state==="starting"?{...j,state:"uncertain"}:j);}
function queueNext(jobs,now){return jobs.find(j=>j.state==="waiting"&&j.expires>now&&(!j.nextAttemptAt||j.nextAttemptAt<=now))||null;}
function queuePublic(jobs,now){return jobs.filter(j=>j.expires>now).map(({id,filename,state,created,expires,batchId,error,attempts,nextAttemptAt})=>({id,filename,state,created,expires,batchId,error,attempts,nextAttemptAt}));}

const QKEY="bv:pending:v1",QALARM="bv-pending",QSIGNED="bv:pending:signed:v1";let signedMemory=[];
async function getJobs(){const x=(await api.storage.local.get(QKEY))[QKEY];let y=signedMemory;if(api.storage.session){const z=(await api.storage.session.get(QSIGNED))[QSIGNED];y=Array.isArray(z)?z:[];}return [...(Array.isArray(x)?x:[]),...y];}
async function putJobs(jobs){const session=jobs.filter(j=>j.sessionOnly||bvSignedImage(j));const persistent=jobs.filter(j=>!j.sessionOnly&&!bvSignedImage(j));if(api.storage.session)await api.storage.session.set({[QSIGNED]:session});else signedMemory=session;await api.storage.local.set({[QKEY]:persistent});}
function serial(fn){const w=queue.then(fn);queue=w.catch(()=>{});return w;}
async function schedulePending(){if(!await api.alarms.get(QALARM))await api.alarms.create(QALARM,{periodInMinutes:1});}
async function drainPending(){
 let jobs=queueRecover(await getJobs(),Date.now());await putJobs(jobs);
 let slots=await freeSlots();
 while(slots>0){
  const job=queueNext(jobs,Date.now());if(!job)break;
  if(!queueEligible(job)){job.state="failed";await putJobs(jobs);continue;}
  job.state="starting";job.attempts=(job.attempts||0)+1;await putJobs(jobs);
  let id;
  try{
  let page=(job.previewRestricted||job.cachedImage||job.visualQueue)?job.sourcePage:job.sourceOrigin;
  let proofItem={url:job.url,kind:job.kind,protected:false,visibleImage:job.visibleImage===true,animatedPreview:job.animatedPreview===true,visibleVideo:job.visibleVideo===true,format:job.format};
  if(job.previewRestricted||job.cachedImage||job.visualQueue){const source=await freshVisualCandidates(job.sourceTabId,page,job.documentToken);page=source.page;proofItem=source.items.find(x=>x.url===job.url&&bvSourceGate(page,x)&&(!job.previewRestricted||bvObservedPublicPreview(page,x)));if(!proofItem)throw Error("Imagem fora do cache temporario ou pagina alterada; reabra a origem.");proofItem={...proofItem,cachedImage:job.cachedImage||proofItem.cachedImage,visualQueue:job.visualQueue===true};}
  id=await trackedDownload(api,{url:job.url,filename:job.filename,conflictAction:"uniquify",saveAs:false,...(job.imageFormat?{imageFormat:job.imageFormat}:{})},bvOriginProof(page,proofItem),job.batchId);
 }
  catch(e){const now=Date.now(),retryAt=bvTransientError(e,now,job.attempts);job.error=String(e?.message||e).slice(0,180);if(retryAt&&retryAt<job.expires){job.state="waiting";job.nextAttemptAt=retryAt;if(e.httpStatus===429){const origin=urlOf(job.url)?.origin;for(const j of jobs)if(j.state==="waiting"&&urlOf(j.url)?.origin===origin)j.nextAttemptAt=Math.max(j.nextAttemptAt||0,retryAt);} }else job.state="failed";await putJobs(jobs);continue;}
  jobs=jobs.filter(j=>j.id!==job.id);await putJobs(jobs);slots--;
 }
}
async function pendingMessage(m,s){
 const popup=deskSender(s,api.runtime.id,api.runtime.getURL("popup.html"),m.tabId),history=s.url===api.runtime.getURL("history.html");
 if(s.id!==api.runtime.id||(!popup&&!history))return {error:"Invalid sender"};
 if(m.type==="enqueue"){
  if(!popup||!Array.isArray(m.items)||m.items.length>1000||m.consent!==true)return {error:"Invalid request"};if(m.protocol!==BV_QUEUE_PROTOCOL||api.runtime.getManifest().version!==BV_QUEUE_BUILD)return {error:"Versoes diferentes do painel e servico; recarregue a extensao e atualize a pagina."};
  const tab=await api.tabs.get(m.tabId);if(tab.incognito||(!m.visualBatch&&tab.url!==m.page)||urlOf(tab.url)?.origin!==urlOf(m.page)?.origin)return {error:"Page changed or private tab"};
  const source=m.visualBatch?await freshVisualCandidates(m.tabId,m.page,m.documentToken):{page:m.page,items:await freshCandidates(m.tabId,m.page,m.documentToken)};
  const fresh=source.items,plan=admitScanned(m.items,fresh,source.page);const authorized=plan.accepted.map(v=>{const item=fresh.find(x=>x.url===v.url),kind=item.kind;return {...v,sourceOrigin:urlOf(m.page).origin,kind,visibleImage:item.visibleImage===true,animatedPreview:item.animatedPreview===true,visibleVideo:item.visibleVideo===true,format:item.format,...((item.previewRestricted||item.cachedImage||m.visualBatch)?{...bvPreviewProofFields(item),cachedImage:item.cachedImage===true,visualQueue:m.visualBatch===true,cacheKey:item.cacheKey,sourcePage:source.page,sourceTabId:m.tabId,documentToken:m.documentToken}:{}),batchId:typeof m.batchId==="string"&&/^[a-z0-9-]{8,64}$/i.test(m.batchId)?m.batchId:null,...(imageConversionFor(item,m.format)?{imageFormat:imageConversionFor(item,m.format)}:{})};});const r=queuePlan(queueRecover(await getJobs(),Date.now()),authorized,Date.now(),()=>crypto.randomUUID());r.rejected.push(...plan.rejected);r.rejectedPolicy.push(...plan.rejected);await putJobs(r.jobs);
  await schedulePending();setTimeout(wakePending,0);
  return {accepted:r.accepted,rejected:r.rejected,duplicates:r.duplicates,rejectedCapacity:r.rejectedCapacity,rejectedPolicy:r.rejectedPolicy,queueCapacity:1000};
 }
 if(m.type==="queueStatus"&&popup)return {jobs:queuePublic(await getJobs(),Date.now())};
 if(!history)return {error:"Invalid sender"};
 let jobs=queueRecover(await getJobs(),Date.now());
 if(m.type==="queueCancel"){jobs=jobs.filter(j=>j.id!==m.id);await putJobs(jobs);}
 if(m.type==="queueClear"){jobs=[];await putJobs(jobs);}
 if(m.type==="queueRetry"){jobs=jobs.map(j=>j.id===m.id&&["failed","uncertain"].includes(j.state)&&queueEligible(j)?{...j,state:"waiting",attempts:0,nextAttemptAt:Date.now(),error:null}:j);await putJobs(jobs);await drainPending();jobs=await getJobs();}
 return {jobs:queuePublic(jobs,Date.now())};
}
function wakePending(){serial(async()=>{if((await getJobs()).length){await schedulePending();await drainPending();}else if(await api.alarms.get(QALARM)){await api.alarms.clear(QALARM);}}).catch(()=>{});}
api.runtime.onStartup.addListener(wakePending);
api.runtime.onInstalled.addListener(wakePending);
api.alarms.onAlarm.addListener(a=>{if(a.name===QALARM)wakePending();});
api.downloads.onChanged.addListener(d=>{if(d.state?.current==="complete"||d.state?.current==="interrupted")wakePending();});

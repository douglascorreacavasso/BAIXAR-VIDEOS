"use strict";
/* BAIXAR VIDEOS · painel "Streams vistos na rede" (0.5.0).
   Carregado depois do popup.js, sem alterar o fluxo existente. Mostra manifestos HLS/DASH vistos pela
   análise de rede (opcional, por aba, 10 min), analisa sob demanda e entrega o comando da Central HLS.
   Nunca baixa sozinho, não usa cookies nem chaves. */
(function(){
const api=globalThis.browser||globalThis.chrome;const S=globalThis.BVStreams;
if(!api||!S)return;
const box=document.createElement("div");box.id="networkStreams";box.className="panel";box.hidden=true;
const anchor=document.getElementById("networkStats");
if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor.nextSibling);else document.body.append(box);
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
const say=t=>{const s=document.getElementById("status");if(s)s.textContent=t;};
const analyzed=new Map();let current=null;
async function activeTab(){const [t]=await api.tabs.query({active:true,currentWindow:true});return t;}
async function permit(url){
 const u=new URL(url),pattern=u.protocol+"//"+u.hostname+"/*";
 if(await api.permissions.contains({origins:[pattern]}))return true;
 return api.permissions.request({origins:[pattern]});
}
async function analyze(url,kind){
 throw Error("Observacao de rede nao autoriza leitura; use a pagina oficial.");
 if(!await permit(url))throw Error("Acesso ao servidor do stream não autorizado.");
 const r=await fetch(url,{credentials:"omit",cache:"no-store"});
 if(!r.ok)throw Error("Servidor respondeu "+r.status);
 const len=Number(r.headers.get("content-length")||0);if(len>S.MAX_TEXT)throw Error("Manifesto grande demais");
 const text=await r.text();
 return kind==="dash"?S.parseMPD(text):S.parseM3U8(text,url);
}
function copy(text){navigator.clipboard.writeText(text).then(()=>say("Comando da Central HLS copiado."),()=>say(text));}
/* Melhoria aplicada pelo modo Melhorias do RIP: draw tinha 6 níveis de aninhamento → funções com retorno cedo. */
const shortName=url=>{try{const u=new URL(url);return u.hostname+" · "+u.pathname.split("/").pop();}catch{return url;}};
const guarded=fn=>async()=>{try{await fn();}catch(e){say(String(e.message||e));}};
function drawQualities(info,list){
 for(const q of info.variants.slice(0,12)){
  const row=el("div",undefined,"row");row.append(el("span",S.qualityLabel(q)));
  const a=el("button","Analisar esta qualidade");
  a.onclick=guarded(async()=>{
   analyzed.set(q.url,await analyze(q.url,"hls"));
   if(!list.some(x=>x.url===q.url))list.push({url:q.url,kind:"hls",origem:"qualidade"});
   draw(list);
  });
  row.append(a);box.append(row);
 }
}
function drawDetails(s,list){
 const info=analyzed.get(s.url);
 if(!info)return;
 const v=S.verdict(info);
 box.append(el("small",(v.ok?"✓ ":"· ")+v.motivo));
 if(info.kind==="master")drawQualities(info,list);
 if(info.kind==="media")box.append(el("small",info.segments+" segmentos · "+info.duration+" s"+(info.endlist?" · completo":"")));
 if(info.kind==="dash")box.append(el("small",info.representations.slice(0,6).map(r=>(r.height?r.height+"p ":"")+(r.mimeType||"")).join(" | ")));
 if(!v.ok)return;
 const c=el("button","Copiar comando da Central HLS");c.onclick=()=>copy(S.centralCommand(s.url));box.append(c);
}
function drawStream(s,list){
 const row=el("div",undefined,"row");
 row.append(el("span",(s.kind==="dash"?"DASH":"HLS")+" · "+shortName(s.url)));
 const b=el("button","Analisar");
 b.onclick=guarded(async()=>{say("Analisando…");analyzed.set(s.url,await analyze(s.url,s.kind));draw(list);say("");});
 row.append(b);box.append(row);
 drawDetails(s,list);
}
function draw(list){
 box.replaceChildren();
 box.hidden=!list.length;
 if(!list.length)return;
 box.append(el("strong","Streams vistos na rede ("+list.length+")"),el("small"," — achados pela análise de rede; conferir antes de usar."));
 for(const s of list)drawStream(s,list);
}
async function poll(){
 try{
  const t=await activeTab();if(!t?.id)return;
  const r=await api.runtime.sendMessage({type:"bvNetStreams",tabId:t.id,page:t.url});
  if(!r?.active){if(current)draw([]);current=null;return;}
  const list=(r.streams||[]).slice();
  for(const x of current||[])if(x.origem==="qualidade"&&!list.some(y=>y.url===x.url))list.push(x);
  if(JSON.stringify(list.map(x=>x.url))!==JSON.stringify((current||[]).map(x=>x.url))){current=list;draw(list);}
 }catch{}
}
poll();setInterval(poll,2000);
})();

"use strict";
/* 0.7.0 · modelos 3D do Sketchfab pela API oficial.
   Regra: só baixa o que o autor liberou, com a conta da própria pessoa. Quando não está liberado, avisa e
   procura parecidos que estão. Não lê a memória do visualizador nem os arquivos protegidos dele. */
(function(raiz){
const API="https://api.sketchfab.com/v3/";
const uidOk=u=>/^[0-9a-f]{32}$/.test(String(u||""));
async function pedir(caminho,chave,buscar){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try{
  const r=await (buscar||fetch)(API+caminho,{credentials:"omit",signal:c.signal,headers:chave?{Authorization:"Token "+chave}:{}});
  if(r.status===401||r.status===403)throw Error(chave?"O Sketchfab recusou: confira a chave, ou este modelo não está liberado para a sua conta.":"O Sketchfab pediu login.");
  if(r.status===404)throw Error("Modelo não encontrado: é privado ou foi removido.");
  if(r.status===429)throw Error("O Sketchfab pediu para esperar um pouco antes de tentar de novo.");
  if(!r.ok)throw Error("O Sketchfab respondeu com erro "+r.status+".");
  return await r.json();
 }catch(e){if(e?.name==="AbortError")throw Error("O Sketchfab demorou demais para responder.");throw e;}finally{clearTimeout(t);}
}
function ficha(m){
 const fotos=[...(m?.thumbnails?.images||[])].filter(x=>/^https:/.test(x?.url||"")).sort((a,b)=>a.width-b.width);
 return {uid:String(m?.uid||""),nome:String(m?.name||"Modelo 3D").slice(0,200),autor:String(m?.user?.displayName||m?.user?.username||"").slice(0,120),
  licenca:String(m?.license?.label||"").slice(0,80),licencaUrl:/^https?:/.test(m?.license?.url||"")?m.license.url:"",liberado:m?.isDownloadable===true,
  foto:(fotos.find(x=>x.width>=200)||fotos[fotos.length-1])?.url||"",pagina:"https://sketchfab.com/3d-models/"+(uidOk(m?.uid)?m.uid:"")};
}
async function ler(uid,buscar){if(!uidOk(uid))throw Error("Endereço de modelo inválido.");return ficha(await pedir("models/"+uid,"",buscar));}
/* Tira do título o que não ajuda a busca (números, "low poly", "free"...). */
function termos(nome){
 const fora=/^(the|and|with|for|of|a|an|de|da|do|com|para|low|high|poly|lowpoly|free|download|model|modelo|3d|game|ready|pbr|rigged|animated|v\d*)$/i;
 const p=String(nome||"").replace(/[_\-./|()[\]]+/g," ").split(/\s+/).filter(w=>w.length>1&&!/^\d+$/.test(w)&&!fora.test(w));
 return (p.length?p:String(nome||"").split(/\s+/)).slice(0,4);
}
async function parecidos(nome,uid,buscar){
 const t=termos(nome);
 for(let n=t.length;n>0;n--){
  const r=await pedir("search?type=models&downloadable=true&sort_by=-relevance&count=12&q="+encodeURIComponent(t.slice(0,n).join(" ")),"",buscar);
  const l=(r?.results||[]).map(ficha).filter(m=>uidOk(m.uid)&&m.uid!==uid&&m.liberado);
  if(l.length)return {busca:t.slice(0,n).join(" "),itens:l.slice(0,6)};
 }
 return {busca:t.join(" "),itens:[]};
}
/* Endereços temporários (5 min) que o Sketchfab entrega à conta da pessoa. */
async function arquivos(uid,chave,buscar){
 if(!uidOk(uid))throw Error("Endereço de modelo inválido.");
 if(!chave)throw Error("Falta a chave da sua conta do Sketchfab.");
 const r=await pedir("models/"+uid+"/download",chave,buscar),out=[];
 for(const [k,ext,rot] of [["glb","glb","GLB"],["gltf","zip","glTF (zip)"],["usdz","usdz","USDZ"]])if(/^https:/.test(r?.[k]?.url||""))out.push({formato:rot,ext,url:r[k].url,bytes:Number(r[k].size)||null});
 if(!out.length)throw Error("O Sketchfab não ofereceu nenhum arquivo para este modelo.");
 return out;
}
const credito=m=>'"'+m.nome+'" ('+m.pagina+") por "+m.autor+(m.licenca?" · licença "+m.licenca+(m.licencaUrl?" ("+m.licencaUrl+")":""):"");
const T={ler,parecidos,arquivos,ficha,termos,credito,uidOk};
if(typeof module==="object"&&module.exports)module.exports=T;else raiz.BVModelos=T;
})(globalThis);

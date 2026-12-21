"use strict";
/* BAIXAR VIDEOS 0.6.0 · baixador HLS dentro do navegador (sem programa externo).
   Lê a playlist da qualidade escolhida, baixa os segmentos (4 por vez, 3 tentativas), junta num Blob
   (.ts, ou .mp4 quando a playlist é fMP4 com #EXT-X-MAP) e entrega ao gerenciador de downloads.
   Regra do projeto: playlist com chave (#EXT-X-KEY) é recusada; nada de cookies nem cabeçalhos extras. */
(async function(){
const api=globalThis.browser||globalThis.chrome,S=globalThis.BVStreams;
const $=id=>document.getElementById(id),log=t=>{$("log").textContent+=t+"\n";};
const q=new URLSearchParams(location.search),url=q.get("u"),nome=S.safeName(q.get("t")||"video");
let cancel=false;$("cancelar").onclick=()=>{cancel=true;$("estado").textContent="Cancelado.";};
$("nome").textContent=nome;
async function get(u,bin){for(let i=1;i<=3;i++){if(cancel)throw Error("cancelado");try{const r=await fetch(u,{credentials:"omit",cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);return bin?new Uint8Array(await r.arrayBuffer()):await r.text();}catch(e){if(i===3)throw e;await new Promise(r=>setTimeout(r,600*i));}}}
try{
 if(!/^https?:\/\//.test(url||""))throw Error("Endereço inválido");
 if(q.get("r")&&globalThis.BVReferer)await BVReferer.useReferer(url,q.get("r"));
 const pl=S.mediaSegments(await get(url),url);
 if(pl.encryption!=="NONE")throw Error("Playlist cifrada ("+pl.encryption+"): o BAIXAR VIDEOS não usa chaves (regra do projeto).");
 if(pl.byterange)throw Error("Segmentos por byte-range ainda não são suportados.");
 if(!pl.segments.length)throw Error("Playlist sem segmentos.");
 log(pl.segments.length+" segmentos · "+Math.round(pl.duration/60)+" min · formato "+pl.ext.toUpperCase());
 const parts=new Array(pl.segments.length);let feitos=0,bytes=0,next=0;
 const bar=$("barra");bar.max=pl.segments.length;
 async function worker(){while(next<pl.segments.length&&!cancel){const i=next++;parts[i]=await get(pl.segments[i],true);feitos++;bytes+=parts[i].length;bar.value=feitos;$("estado").textContent=feitos+"/"+pl.segments.length+" segmentos · "+S.formatBytes(bytes);}}
 await Promise.all([1,2,3,4].map(worker));
 if(cancel)return;
 if(pl.map){parts.unshift(await get(pl.map,true));log("inicialização fMP4 incluída");}
 const blob=new Blob(parts,{type:pl.ext==="mp4"?"video/mp4":"video/mp2t"});
 const href=URL.createObjectURL(blob);
 await api.downloads.download({url:href,filename:"BAIXAR VIDEOS/"+nome+"."+pl.ext,saveAs:false});
 $("estado").textContent="✔ Pronto: "+S.formatBytes(blob.size)+" enviado para Downloads/BAIXAR VIDEOS."+(pl.ext==="ts"?" Para MP4 use Ferramentas → Conversor.":"");
 setTimeout(()=>URL.revokeObjectURL(href),120000);
}catch(e){$("estado").textContent="✖ "+String(e.message||e);log(String(e.stack||e));}
})();

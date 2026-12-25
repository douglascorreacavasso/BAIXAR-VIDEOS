"use strict";
/* 0.7.0 · painel "Modelos 3D" do popup. */
(function(){
const M=globalThis.BVModelos;if(!M||!document.getElementById("list"))return;
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
const say=t=>{document.getElementById("status").textContent=t;};
const box=el("section",undefined,"panel hunter");box.id="modelPanel";box.hidden=true;
document.getElementById("deskHeader").after(box);
const vistos=new Map();let desenhado="";
const chave=async()=>String((await api.storage.local.get("bvSketchfabKey")).bvSketchfabKey||"");
const abrir=u=>api.tabs.create({url:u});
const tamanho=b=>b?" · "+(b/1048576).toFixed(1)+" MB":"";
async function baixar(m,onde){
 onde.replaceChildren(el("small","Pedindo os arquivos ao Sketchfab…"));
 try{
  const lista=await M.arquivos(m.uid,await chave());onde.replaceChildren();
  for(const a of lista){const b=el("button","↓ "+a.formato+tamanho(a.bytes),"primary");b.onclick=async()=>{
   try{const nome=safe(m.nome,"Modelo 3D",70);
    await trackedDownload(api,{url:a.url,filename:"BAIXAR VIDEOS/Modelos 3D/"+nome+"."+a.ext,saveAs:false,conflictAction:"uniquify"});
    await api.downloads.download({url:"data:text/plain;charset=utf-8,"+encodeURIComponent(M.credito(m)),filename:"BAIXAR VIDEOS/Modelos 3D/"+nome+" - credito.txt",saveAs:false,conflictAction:"uniquify"});
    say("Download iniciado. O crédito do autor vai em um arquivo de texto ao lado.");}catch(e){say(String(e.message||e));}
  };onde.append(b);}
 }catch(e){onde.replaceChildren(el("small",String(e.message||e),"hunterNote"));}
}
function pedirChave(m,onde){
 onde.replaceChildren(el("small","O Sketchfab só entrega o arquivo para quem tem conta. Copie a sua chave (API token) em Configurações › Senha e API do Sketchfab e cole aqui. Ela fica só neste navegador."));
 const i=el("input");i.type="password";i.autocomplete="off";i.setAttribute("aria-label","Chave do Sketchfab");
 const g=el("button","Guardar e baixar","primary");g.onclick=async()=>{const v=i.value.trim();if(!v)return;await api.storage.local.set({bvSketchfabKey:v});i.value="";baixar(m,onde);};
 const p=el("button","Abrir minhas configurações");p.onclick=()=>abrir("https://sketchfab.com/settings/password");
 onde.append(i,g,p);
}
function linha(m){
 const r=el("div",undefined,"hunterRow"),e=el("div"),extra=el("div",undefined,"row");
 if(m.foto){const f=el("img",undefined,"modelThumb");f.src=m.foto;f.alt="";f.referrerPolicy="no-referrer";r.append(f);}
 e.append(el("strong",m.nome),el("small",["de "+m.autor,m.licenca].filter(Boolean).join(" · ")));
 const b=el("div",undefined,"row"),ver=el("button","Abrir");ver.onclick=()=>abrir(m.pagina);
 if(m.liberado){const d=el("button","↓ Baixar","primary");d.onclick=async()=>{(await chave())?baixar(m,extra):pedirChave(m,extra);};b.append(d);}
 else{e.append(el("small","O autor não liberou o download deste modelo.","hunterNote"));
  const s=el("button","Procurar parecidos liberados","primary");s.onclick=async()=>{s.disabled=true;extra.replaceChildren(el("small","Procurando…"));
   try{const q=await M.parecidos(m.nome,m.uid);extra.replaceChildren();if(!q.itens.length)extra.append(el("small","Não achei nenhum parecido liberado."));else{const c=el("div");c.append(el("small",'Liberados pelos autores, busca por "'+q.busca+'":'),...q.itens.map(linha));extra.append(c);}}
   catch(x){extra.replaceChildren(el("small",String(x.message||x),"hunterNote"));}finally{s.disabled=false;}};b.append(s);}
 b.append(ver);e.append(b,extra);r.append(e);return r;
}
async function atualizar(){
 const ids=data?.sketchfab||[],filtro=document.getElementById("filter").value;
 box.hidden=!ids.length||!["all","model"].includes(filtro);const sig=ids.join();if(sig===desenhado)return;desenhado=sig;
 box.replaceChildren(el("strong","Modelos 3D nesta pagina"),el("small","Abra a oferta oficial para revisar licenca e autorizar download."));
 for(const id of ids){if(!/^[a-f0-9]{32}$/i.test(id))continue;const b=el("button","Abrir oferta oficial");b.onclick=()=>abrir("https://sketchfab.com/3d-models/"+id);box.append(b);}
}
new MutationObserver(()=>atualizar().catch(()=>{})).observe(document.getElementById("count"),{childList:true,characterData:true,subtree:true});
document.getElementById("filter").addEventListener("change",()=>atualizar().catch(()=>{}));atualizar().catch(()=>{});
})();

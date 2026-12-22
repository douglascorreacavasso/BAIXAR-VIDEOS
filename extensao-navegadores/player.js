"use strict";
/* Reprodutor em aba própria (botão "Abrir" do reprodutor): HLS com hls.js, arquivo direto no <video>. */
(function(){
const q=new URLSearchParams(location.search),url=q.get("u")||"",v=document.getElementById("v");
if(window.BVAcoes)document.getElementById("ctl").append(BVAcoes.controles(v));
document.getElementById("nome").textContent=q.get("t")||"Vídeo";
if(!/^https?:\/\//i.test(url)){document.getElementById("estado").textContent="Endereço inválido.";return;}
if(/\.m3u8(\?|$)/i.test(url)&&!v.canPlayType("application/vnd.apple.mpegurl")&&window.Hls&&Hls.isSupported()){const h=new Hls({enableWorker:false});h.loadSource(url);h.attachMedia(v);h.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)document.getElementById("estado").textContent="Erro do reprodutor: "+d.details;});}
else v.src=url;
})();

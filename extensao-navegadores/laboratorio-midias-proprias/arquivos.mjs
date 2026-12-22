const $=id=>document.getElementById(id),video=$('preview'),sel=$('select'),files=$('files'),play=$('play'),save=$('copy');
let selected=[],url=null,chosen=null;
const accepted=Object.freeze({webm:'video/webm',mp4:'video/mp4'});
function release(){
 video.pause();video.removeAttribute('src');video.load();
 if(url)URL.revokeObjectURL(url);url=null;chosen=null;play.disabled=save.disabled=true;
}
function switchTo(i){
 release();
 const item=selected[i];if(!item)return;
 const {file,type}=item;
 chosen=file;url=URL.createObjectURL(file.slice(0,file.size,type));video.src=url;play.disabled=false;
 $('status').textContent='Arquivo selecionado: '+file.name+'.';
}
function ingest(list){
 release();sel.replaceChildren();selected=[];
 for(const file of Array.from(list).slice(0,12)){
  const ext=file.name.split('.').at(-1).toLowerCase(),type=Object.hasOwn(accepted,ext)?accepted[ext]:null;
  if(type&&(!file.type||file.type===type)&&file.size>0&&file.size<=250000000){
   const item=document.createElement('option');item.value=String(selected.length);item.textContent=file.name;
   selected.push({file,type});sel.append(item);
  }
 }
 sel.disabled=!selected.length;$('count').textContent=selected.length+' arquivos';$('status').textContent='Sem arquivo selecionado.';
 if(selected.length)switchTo(0);
 if(list.length>selected.length)$('status').textContent+=(list.length-selected.length)+' arquivo(s) ignorado(s) por tipo, tamanho ou limite.';
}
files.onchange=()=>ingest(files.files);sel.onchange=()=>switchTo(Number(sel.value));
$('clear').onclick=()=>{files.value='';ingest([])};
play.onclick=()=>video.play().catch(()=>{$('status').textContent='Não foi possível reproduzir este arquivo.'});
video.onloadeddata=()=>{if(url&&video.currentSrc===url)save.disabled=false};
video.onerror=()=>{if(url&&video.currentSrc===url){save.disabled=true;play.disabled=true;$('status').textContent='O navegador não conseguiu decodificar o arquivo.'}};
save.onclick=()=>{
 if(!chosen||!url||save.disabled)return;
 const a=document.createElement('a');a.href=url;a.download=chosen.name;a.click();
};
addEventListener('pagehide',release);

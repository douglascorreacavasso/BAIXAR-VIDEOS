const entries=Object.freeze([['azul.webm','Faixa azul'],['verde.webm','Faixa verde']]);
const $=i=>document.getElementById(i), video=$('preview'),sel=$('files'),download=$('download');
if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'){
 $('status').textContent='Esta bancada só abre via HTTP em 127.0.0.1.';
}else{
 for(const [name,label] of entries){const item=document.createElement('option');item.value=name;item.textContent=label;sel.append(item)}
 $('count').textContent=entries.length+' arquivos próprios declarados';
 function sync(){
  const item=entries.find(([name])=>name===sel.value);if(!item){download.removeAttribute('href');video.removeAttribute('src');return}
  const file='./fixtures/'+item[0];video.src=file;download.href=file;download.download=item[0];
  $('status').textContent='Selecionado: '+item[1]+'. Nenhuma página externa analisada.';
 }
 sel.onchange=sync;sync();
 $('browser').onchange=()=>$('diagnostic').textContent=$('browser').selectedIndex
  ?'Opera GX escolhido. Compatibilidade real e extensão instalada ainda não verificadas.'
  :'Chromium escolhido. Não usa extensão, perfil ou histórico.';
 video.onerror=()=>{$('status').textContent='Arquivo fixture indisponível ou formato não suportado.';download.removeAttribute('href')};
}

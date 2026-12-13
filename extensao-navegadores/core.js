function urlOf(s){try{const u=new URL(s);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u:null;}catch{return null;}}
function decodeName(s){try{return decodeURIComponent(s);}catch{return s;}}
function basename(s){return decodeName(urlOf(s)?.pathname.split('/').pop()||'');}
function suffix(s){return (String(s||'').match(/\.([a-z0-9]{1,10})$/i)?.[1]||'').toLowerCase();}
function ext(s){return suffix(basename(s));}
function typeFor(e){if(/^(mp4|webm|ogv|mov|m4v|mkv)$/.test(e))return 'video';if(/^(mp3|wav|ogg|m4a|flac|aac)$/.test(e))return 'audio';if(/^(png|jpe?g|gif|webp|avif|svg|bmp|tiff?|ico|heic)$/.test(e))return 'image';if(/^(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|csv|tsv|txt|epub|md|json|xml|zip|rar|7z|tar|gz|tex|ipynb|py|js|css|sql|html?|c|cpp|java|log)$/.test(e))return 'file';return null;}
function kind(s,explicit=false,hint=''){if(!urlOf(s))return null;return typeFor(ext(s))||typeFor(suffix(hint))||(explicit?'file':null);}
function safe(s,f='Arquivo'){let n=String(s??'').normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().replace(/^[. ]+|[. ]+$/g,'').slice(0,85).replace(/[. ]+$/g,'');return !n||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(n)?f:n;}
function areaParts(area){const parts=Array.isArray(area)?area:String(area||'').split(/\s*>\s*/);const a=parts.filter(x=>String(x).trim()).map(x=>safe(x,'Geral')).slice(0,5);return a.length?a:['Geral'];}
function fileTitle(url,hint,label){const base=basename(url);return String(hint||'').trim()|| (typeFor(suffix(base))?base:'') || String(label||'').trim() || base || 'Arquivo';}
function pathFor(root,area,title,k,url,hint=''){const e=k==='text'?'txt':ext(url)||suffix(hint);let n=safe(title);if(e&&!n.toLowerCase().endsWith('.'+e))n=safe(n.slice(0,74))+'.'+e;return [safe(root,'BAIXAR VIDEOS'),...areaParts(area),({video:'Videos',audio:'Audios',image:'Imagens',file:'Documentos',text:'Textos'})[k]||'Arquivos',n].join('/');}
function sameType(a,b){const x=ext(a.url)||suffix(a.hint),y=ext(b.url)||suffix(b.hint);return a.kind===b.kind&&(!x||x===y);}

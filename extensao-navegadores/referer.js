"use strict";
/* BAIXAR VIDEOS 0.6.0 · Referer da página para o servidor do vídeo.
   Players como o Panda só entregam a playlist para quem diz vir do site autorizado (Referer/Origin).
   Regra de sessão do declarativeNetRequest que vale SÓ para requisições feitas por esta extensão
   (initiatorDomains = id da extensão) e SÓ para o domínio do vídeo. Some ao fechar o navegador. */
(function(root){
const api=root.browser||root.chrome;
function ruleId(host){let h=7;for(const c of host)h=(h*31+c.charCodeAt(0))%2000000000;return h+1;}
async function useReferer(mediaUrl,pageUrl){
 try{
  if(!api?.declarativeNetRequest?.updateSessionRules)return false;
  const m=new URL(mediaUrl),p=new URL(pageUrl);if(!/^https?:$/.test(p.protocol))return false;
  const id=ruleId(m.hostname);
  await api.declarativeNetRequest.updateSessionRules({removeRuleIds:[id],addRules:[{id,priority:1,
   action:{type:"modifyHeaders",requestHeaders:[{header:"referer",operation:"set",value:p.origin+"/"},{header:"origin",operation:"set",value:p.origin}]},
   condition:{requestDomains:[m.hostname],initiatorDomains:[api.runtime.id],resourceTypes:["xmlhttprequest","other","media"]}}]});
  return true;
 }catch{return false;}
}
root.BVReferer={useReferer,ruleId};
})(globalThis);

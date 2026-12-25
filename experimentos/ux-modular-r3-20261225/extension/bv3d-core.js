/* Mesa 3D: apenas fontes declaradas/arquivos autorizados. Sem captura de rede ou viewer. */
(function(root,factory){const m=factory();if(typeof module==="object"&&module.exports)module.exports=m;else root.BV3D=m;})(globalThis,()=>{
"use strict";
const MAX=32*1024*1024, MAX_JSON=2*1024*1024, formats=new Set(["glb","gltf","obj","usdz","zip"]);
const text=(x,n=256)=>typeof x==="string"?x.trim().slice(0,n):"";
const fail=x=>{throw Error(x);};
function web(v){try{const u=new URL(v);if(u.username||u.password||!["http:","https:"].includes(u.protocol))return null;return u;}catch{return null;}}
function local(u){return !!u&&["localhost","127.0.0.1","[::1]"].includes(u.hostname);}
function sketch(u){return !!u&&(u.hostname==="sketchfab.com"||u.hostname==="www.sketchfab.com");}
function sketchID(u){return sketch(u)?(u.pathname.match(/^\/3d-models\/[^\/]*?([0-9a-f]{32})\/?$/i)?.[1]||null):null;}
function ext(path){return text(path.split(".").pop(),12).toLowerCase();}
function provider(page,metadata){
 const u=web(page);if(!u)return {state:"unknown",note:"Página não suportada."};
 const id=sketchID(u);
 if(id){
  // Only a validated public metadata reply, never arbitrary DOM text, may set availability.
  const verified=metadata&&metadata.uid===id&&typeof metadata.isDownloadable==="boolean"&&metadata.source==="sketchfab-public-data";
  const base={provider:"Sketchfab",id,title:verified?text(metadata.name):"Modelo Sketchfab",creator:verified?text(metadata.creator):"",license:verified?text(metadata.license):"",official:"https://sketchfab.com/3d-models/"+id};
  if(!verified)return {...base,state:"viewer-only",note:"Modelo identificado; disponibilidade não confirmada. Use a página oficial."};
  if(!metadata.isDownloadable)return {...base,state:"viewer-only",note:"O autor não liberou o download."};
  return {...base,state:"export-requires-login",note:"Download oficial disponível: autenticação e licença exigidas."};
 }
 if(sketch(u))return {provider:"Sketchfab",state:"viewer-only",note:"Use a página oficial do modelo."};
 return {provider:local(u)?"Aplicação local":"Site / provedor desconhecido",state:"unknown",note:"Visualização não comprova autorização. Use a opção oficial de exportação e informe o provedor/plano."};
}
function offer(page,item){
 const p=web(page),u=web(item?.url);
 if(!p||!u||sketch(p)||sketch(u)||item?.offered!==true||item?.visible!==true||item?.download!==true)return null;
 if(p.origin!==u.origin||u.hash||u.search||(!local(u)&&u.protocol!=="https:"))return null;
 const f=ext(u.pathname);if(!formats.has(f)||!text(item.license)||!text(item.creator))return null;
 // Actual fetch is allowed only in a user's explicitly owned local app. Other sites stay official handoff.
 const direct=local(p)&&item.owned===true;
 return {id:u.href,url:u.href,kind:f,title:text(item.title)||u.pathname.split("/").pop(),license:text(item.license),creator:text(item.creator),state:direct?"authorized-original":"export-official-link",note:direct?"Arquivo declarado pelo produtor local. Confirmar autorização antes de baixar.":"Link de exportação declarado. Abra no site e confirme os direitos."};
}
function index(page,items,meta){return {provider:provider(page,meta),offers:(Array.isArray(items)?items:[]).slice(0,40).map(x=>offer(page,x)).filter(Boolean).filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i)};}
const asBytes=b=>b instanceof Uint8Array?b:new Uint8Array(b);
const getText=(b,max=MAX_JSON)=>{if(b.length>max)fail("Texto muito grande");return new TextDecoder("utf-8",{fatal:true}).decode(b);};
function safeMember(s){
 if(typeof s!=="string"||!s||s.length>400||/[\\\x00-\x1f:]/.test(s)||s.startsWith("/")||s.split("/").includes(".."))return false;
 return !/\.(exe|dll|msi|bat|cmd|ps1|py|sh|js|html|vbs|scr|jar|com|lnk)$/i.test(s);
}
function internalURI(uri){
 // No external resource or executable in the verifier. Inline binary/images only.
 if(typeof uri!=="string"||!/^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpeg|webp));base64,[A-Za-z\d+/]*={0,2}$/.test(uri))return null;
 const raw=uri.slice(uri.indexOf(",")+1);return Math.floor(raw.length*3/4)-(raw.endsWith("==")?2:raw.endsWith("=")?1:0);
}
function gltfDoc(d,binSize=null){
 if(!d||typeof d!=="object"||!/^2(?:\.\d+)?$/.test(String(d.asset?.version)))fail("glTF 2 inválido");
 const bufs=d.buffers||[], views=d.bufferViews||[], access=d.accessors||[], meshes=d.meshes||[], images=d.images||[];
 if(!Array.isArray(bufs)||!Array.isArray(views)||!Array.isArray(access)||!Array.isArray(meshes)||!Array.isArray(images)||!meshes.length)fail("Estrutura glTF inválida");
 if(bufs.length>256||views.length>100000||access.length>100000||meshes.length>10000||images.length>4096)fail("Estrutura excede limites");
 const lengths=bufs.map((x,i)=>{
  if(!Number.isSafeInteger(x.byteLength)||x.byteLength<0||x.byteLength>MAX)fail("Buffer inválido");
  if(x.uri!==undefined){const z=internalURI(x.uri);if(z===null||z<x.byteLength)fail("Dependência externa ou buffer inválido: importe pacote oficial completo.");}
  else if(i!==0||binSize===null||binSize<x.byteLength||binSize-x.byteLength>3)fail("Buffer ausente/incompleto");
  return x.byteLength;
 });
 views.forEach(x=>{const off=x.byteOffset??0; if(!Number.isInteger(x.buffer)||lengths[x.buffer]===undefined||!Number.isSafeInteger(off)||off<0||!Number.isSafeInteger(x.byteLength)||x.byteLength<0||off+x.byteLength>lengths[x.buffer])fail("bufferView fora dos limites");});
 const types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
 access.forEach(a=>{
  if(a.sparse||!Number.isInteger(a.bufferView)||!views[a.bufferView])fail("Accessor sparse/sem buffer não homologado");
  const v=views[a.bufferView],size=types[a.type]*sizes[a.componentType],off=a.byteOffset??0,stride=v.byteStride??size;
  if(!Number.isSafeInteger(a.count)||a.count<=0||!Number.isSafeInteger(size)||!Number.isSafeInteger(off)||off<0||!Number.isSafeInteger(stride)||stride<size||off+(a.count-1)*stride+size>v.byteLength)fail("Accessor fora dos limites");
 });
 images.forEach(x=>{if(x.uri!==undefined){if(internalURI(x.uri)===null)fail("Imagem externa não resolvida");}else if(!views[x.bufferView])fail("Imagem sem buffer");});
 let vertices=0,triangles=0,primitiveCount=0,bounds=null;
 for(const mesh of meshes){if(!Array.isArray(mesh.primitives))fail("Mesh inválida");for(const p of mesh.primitives){
  if((p.mode??4)!==4||p.extensions?.KHR_draco_mesh_compression)fail("Primitiva ou compressão não homologada");
  const pos=access[p.attributes?.POSITION];if(!pos||pos.type!=="VEC3"||pos.componentType!==5126)fail("POSITION inválido");
  for(const v of Object.values(p.attributes))if(!access[v])fail("Atributo sem accessor");
  const count=p.indices===undefined?pos.count:access[p.indices]?.count;if(!count||count%3)fail("Triângulos incompletos");
  if(p.indices!==undefined){const a=access[p.indices];if(a.type!=="SCALAR"||![5121,5123,5125].includes(a.componentType))fail("Índices inválidos");}
  vertices+=pos.count;triangles+=count/3;primitiveCount++;
  if(Array.isArray(pos.min)&&Array.isArray(pos.max)&&[...pos.min,...pos.max].length===6&&[...pos.min,...pos.max].every(Number.isFinite)&&pos.min.every((v,i)=>v<=pos.max[i])){if(!bounds)bounds={min:[...pos.min],max:[...pos.max]};else for(let i=0;i<3;i++){bounds.min[i]=Math.min(bounds.min[i],pos.min[i]);bounds.max[i]=Math.max(bounds.max[i],pos.max[i]);}}
  if(vertices>1000000||triangles>1000000)fail("Limite geométrico");
 }}
 return {state:"verified-import",vertices,triangles,primitiveCount,images:images.length,bounds,note:"Estrutura e referências internas verificadas. Contagens de accessors, não certificação geométrica total."};
}
function glb(b){
 if(b.length<20)fail("GLB curto");const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==b.length)fail("Cabeçalho GLB inválido");
 let i=12,doc=null,bin=null,chunk=0;
 while(i<b.length){if(i+8>b.length)fail("Chunk incompleto");const n=v.getUint32(i,true),type=v.getUint32(i+4,true);i+=8;if(n%4||i+n>b.length)fail("Chunk fora dos limites");const c=b.slice(i,i+n);i+=n;
  if(chunk===0&&type===0x4e4f534a)doc=JSON.parse(getText(c).trim());
  else if(chunk===1&&type===0x004e4942)bin=c.length;else fail("Chunk não homologado");chunk++;
 }
 return gltfDoc(doc,bin);
}
function obj(b){
 const src=getText(b,MAX),verts=[];let faces=0,mtl=false;
 for(const line of src.split(/\r?\n/)){const a=line.trim().split(/\s+/);if(a[0]==="v"){const nums=a.slice(1,4).map(Number);if(nums.length!==3||!nums.every(Number.isFinite))fail("Vértice OBJ inválido");verts.push(nums);}
  if(a[0]==="f"){if(a.length!==4)fail("Apenas faces triangulares homologadas");for(const x of a.slice(1)){const z=Number(x.split("/")[0]);if(!Number.isInteger(z)||z<=0||z>verts.length)fail("Índice OBJ inválido");}faces++;}
  if(a[0]==="mtllib"){if(!safeMember(a.slice(1).join(" ")))fail("Referência MTL insegura");mtl=true;}
  if(["call","csh","include"].includes(a[0]))fail("Comando OBJ não admissível");
 }
 if(!verts.length||!faces)fail("OBJ sem malha");if(mtl)fail("Material externo: importe pacote oficial completo");
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const v of verts)for(let j=0;j<3;j++){min[j]=Math.min(v[j],min[j]);max[j]=Math.max(v[j],max[j]);}
 return {state:"verified-import",vertices:verts.length,triangles:faces,bounds:{min,max},note:"OBJ triangular sem dependências."};
}
function archive(b){
 if(b.length<22)fail("ZIP curto");const v=new DataView(b.buffer,b.byteOffset,b.byteLength);if(v.getUint32(0,true)!==0x04034b50)fail("ZIP inválido");let end=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===b.length){end=i;break;}
 if(end<0||v.getUint16(end+4,true)||v.getUint16(end+6,true))fail("ZIP multi-disco/EOCD inválido");
 const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),start=v.getUint32(end+16,true);
 if(count===0||count>512||start+size!==end||v.getUint16(end+8,true)!==count)fail("ZIP64/central inválido");
 let off=start,expanded=0,files=new Set();
 for(let i=0;i<count;i++){if(off+46>end||v.getUint32(off,true)!==0x02014b50)fail("Central inválida");const n=v.getUint16(off+28,true),e=v.getUint16(off+30,true),c=v.getUint16(off+32,true),flags=v.getUint16(off+8,true),expandedLen=v.getUint32(off+24,true),compressedLen=v.getUint32(off+20,true),localOff=v.getUint32(off+42,true);if(off+46+n+e+c>end||flags&1||localOff+30>start||v.getUint32(localOff,true)!==0x04034b50)fail("ZIP inválido/criptografado");const name=getText(b.slice(off+46,off+46+n),4096);
 if(!safeMember(name)||files.has(name)||expandedLen>MAX||expandedLen>Math.max(compressedLen,1)*100)fail("ZIP caminho/expansão inseguro");files.add(name);expanded+=expandedLen;if(expanded>MAX)fail("ZIP expansão excede limite");off+=46+n+e+c;}
 if(off!==end)fail("Central inconsistente");return {state:"archive-review",members:[...files],note:"Central ZIP/USDZ verificada superficialmente. Sem descompressão, CRC ou validação do modelo. Revisão manual obrigatória."};
}
async function hash(b){const d=await globalThis.crypto.subtle.digest("SHA-256",asBytes(b));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function inspect(name,bytes,mime=""){
 const b=asBytes(bytes),f=ext(text(name,512));if(!formats.has(f)||b.length===0||b.length>MAX)fail("Formato/tamanho não admitido");
 if(/text\/html|javascript|x-msdownload|executable/i.test(mime))fail("Tipo incompatível");
 const info=f==="glb"?glb(b):f==="gltf"?gltfDoc(JSON.parse(getText(b))):f==="obj"?obj(b):archive(b);
 return {...info,format:f,bytes:b.length,sha256:await hash(b)};
}
return {MAX,web,local,sketchID,provider,offer,index,inspect,hash,safeMember};
});

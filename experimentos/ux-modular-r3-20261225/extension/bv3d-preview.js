/* Candidate R12: bounded original static GLB preview, no network/DOM parsing of assets. */
(function(root){
"use strict";
const MAXV=50000, MAXT=20000, fail=s=>{throw Error(s);};
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const norm=v=>{const l=Math.hypot(...v);if(!Number.isFinite(l)||l<1e-9)fail("Normal ou face degenerada");return v.map(x=>x/l);};
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const mul=(a,s)=>a.map(x=>x*s);
const rot=(v,q)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));};
function parse(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<28||b.length>32*1048576)fail("GLB fora dos limites");
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==b.length)fail("Cabeçalho GLB inválido");
 const j=dv.getUint32(12,true),k=20+j;if(j>2*1048576||j%4||k+8>b.length||dv.getUint32(16,true)!==0x4e4f534a)fail("Chunk JSON inválido");
 const len=dv.getUint32(k,true),offset=k+8;if(len%4||offset+len!==b.length||dv.getUint32(k+4,true)!==0x004e4942)fail("BIN inválido");
 const d=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b.subarray(20,k)).trim());
 if(d.asset?.version!=="2.0"||d.buffers?.length!==1||d.buffers[0].uri!==undefined||!Number.isSafeInteger(d.buffers[0].byteLength)||d.buffers[0].byteLength<0||d.buffers[0].byteLength>len||len-d.buffers[0].byteLength>3)fail("Prévia requer um BIN interno");
 if(d.extensionsUsed?.length||d.extensionsRequired?.length||d.extensions||d.images?.length||d.textures?.length||d.animations?.length||d.skins?.length)fail("Prévia estática sem texturas, extensões, rig ou animação");
 const views=d.bufferViews,acc=d.accessors,meshes=d.meshes,nodes=d.nodes,scenes=d.scenes,scene=scenes?.[d.scene??0];
 if(!Array.isArray(views)||!Array.isArray(acc)||!Array.isArray(meshes)||!Array.isArray(nodes)||!Array.isArray(scene?.nodes)||!scene.nodes.length)fail("Cena explícita necessária");
 function read(id,type,ct){
   const a=acc[id],v=views[a?.bufferView],sz=ct===5126||ct===5125?4:ct===5123?2:1,components=type==="VEC3"?3:type==="VEC2"?2:1;
   if(!Number.isInteger(id)||!a||!v||a.type!==type||a.componentType!==ct||a.sparse||a.normalized||!Number.isInteger(a.count)||a.count<1||a.count>MAXT*3||v.buffer!==0||a.extensions||v.extensions)fail("Accessor da prévia incompatível");
   const start=v.byteOffset??0,rel=a.byteOffset??0,stride=v.byteStride??sz*components;
   if(![start,rel,stride,v.byteLength].every(Number.isSafeInteger)||start<0||rel<0||v.byteLength<0||start+v.byteLength>d.buffers[0].byteLength||stride<sz*components||stride>252||stride%sz||(start+rel)%sz||rel+(a.count-1)*stride+sz*components>v.byteLength)fail("Accessor excede BIN");
   const out=[];
   for(let i=0;i<a.count;i++){
      const row=[];for(let c=0;c<components;c++){const x=offset+start+rel+i*stride+c*sz;
        const value=ct===5126?dv.getFloat32(x,true):ct===5125?dv.getUint32(x,true):ct===5123?dv.getUint16(x,true):dv.getUint8(x);
        if(!Number.isFinite(value))fail("Atributo não finito");row.push(value);}
      out.push(components===1?row[0]:row);
   }return out;
 }
 let vertexCount=0,triangleCount=0,normalCount=0,uvCount=0;const tris=[],points=[],seen=new Set(),materialColors=[];
 for(const id of scene.nodes){
    if(!Number.isInteger(id)||seen.has(id))fail("Nó repetido/inválido");seen.add(id);const n=nodes[id];
    if(!n||n.children?.length||n.matrix||n.skin!==undefined||n.weights||n.extensions||!Number.isInteger(n.mesh))fail("Prévia requer nós de malha planos com TRS");
    const tr=n.translation??[0,0,0],s=n.scale??[1,1,1],q=n.rotation??[0,0,0,1];
    if(!finite(tr,3)||!finite(s,3)||s[0]<=0||s[0]!==s[1]||s[0]!==s[2]||!finite(q,4)||Math.abs(Math.hypot(...q)-1)>1e-4)fail("TRS não homologado");
    const m=meshes[n.mesh];if(!m?.primitives?.length||m.weights||m.extensions)fail("Malha da prévia inválida");
    for(const p of m.primitives){
      if((p.mode??4)!==4||p.targets||p.extensions||!p.attributes||Object.keys(p.attributes).some(x=>!["POSITION","NORMAL","TEXCOORD_0"].includes(x)))fail("Apenas triângulos estáticos POSITION/NORMAL/UV0");
      const count=acc[p.attributes.POSITION]?.count;
      if(!Number.isInteger(count)||count>MAXV-vertexCount)fail("Limite da prévia: 50 mil vértices");
      const pos=read(p.attributes.POSITION,"VEC3",5126);vertexCount+=pos.length;
      const normals=p.attributes.NORMAL===undefined?null:read(p.attributes.NORMAL,"VEC3",5126);
      const uv=p.attributes.TEXCOORD_0===undefined?null:read(p.attributes.TEXCOORD_0,"VEC2",5126);
      if(normals&&normals.length!==pos.length||uv&&uv.length!==pos.length)fail("Contagem de atributos inconsistente");
      if(normals)normalCount+=normals.length;if(uv)uvCount+=uv.length;
      let idx;if(p.indices===undefined)idx=pos.map((_,i)=>i);
      else{const c=acc[p.indices]?.componentType;if(![5121,5123,5125].includes(c))fail("Índice não homologado");idx=read(p.indices,"SCALAR",c);}
      if(idx.length%3||idx.length/3>MAXT-triangleCount||idx.some(i=>i>=pos.length))fail("Índice fora da malha ou limite de 20 mil triângulos");
      const mat=p.material===undefined?{}:d.materials?.[p.material];if(!mat||mat.extensions||mat.normalTexture||mat.occlusionTexture||mat.emissiveTexture||mat.emissiveFactor?.some(x=>x!==0)||mat.alphaMode&&mat.alphaMode!=="OPAQUE")fail("Material da prévia não homologado");
      const pbr=mat.pbrMetallicRoughness??{},color=pbr.baseColorFactor??[.72,.72,.8,1];
      if(pbr.baseColorTexture||pbr.metallicRoughnessTexture||!finite(color,4)||color.some(x=>x<0||x>1)||color[3]!==1)fail("Apenas baseColorFactor opaco sem textura");
      const colors=color.slice(0,3);materialColors.push(colors);const wp=pos.map(v=>add(rot(mul(v,s[0]),q),tr));
      if(wp.some(v=>!finite(v,3)))fail("Coordenada transformada inválida");for(const v of wp)points.push(v);
      const wn=normals&&normals.map(v=>norm(rot(v,q)));
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2],v=[wp[a],wp[b],wp[c]],face=norm(cross(sub(v[1],v[0]),sub(v[2],v[0])));
        const avg=wn?add(add(wn[a],wn[b]),wn[c]):face;const normal=Math.hypot(...avg)>1e-9?norm(avg):face;
        tris.push({v,normal,color:colors});triangleCount++;
      }
    }
 }
 if(!tris.length)fail("Sem triângulos");
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const p of points)for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]);max[i]=Math.max(max[i],p[i]);}
 const center=min.map((x,i)=>x/2+max[i]/2),span=Math.max(...max.map((x,i)=>x-min[i]));if(!Number.isFinite(span)||span<=0)fail("Dimensão inválida");
 for(const t of tris)t.v=t.v.map(v=>mul(sub(v,center),1/span));
 return {tris,receipt:{vertices:vertexCount,triangles:triangleCount,normals:normalCount,uv:uvCount,baseColors:materialColors,bounds:{min,max},mode:"canvas2d-static-flat-color"}};
}
function mount(canvas,model){
 const ctx=canvas.getContext("2d");if(!ctx)fail("Canvas indisponível");
 let yaw=.55,pitch=.3,drag=null;
 function turn(v){const [x,y,z]=v,a=x*Math.cos(yaw)+z*Math.sin(yaw),b=-x*Math.sin(yaw)+z*Math.cos(yaw);return[a,y*Math.cos(pitch)-b*Math.sin(pitch),y*Math.sin(pitch)+b*Math.cos(pitch)];}
 function draw(){
    const w=canvas.width,h=canvas.height,zoom=Math.min(w,h)*.68;
    ctx.clearRect(0,0,w,h);
    const faces=model.tris.map(t=>{const v=t.v.map(turn),n=turn(t.normal);return{v,z:v.reduce((a,b)=>a+b[2],0)/3,color:t.color,light:.58+.42*Math.abs(n[2])};}).sort((a,b)=>a.z-b.z);
    for(const f of faces){ctx.beginPath();f.v.forEach(([x,y],i)=>{const a=w/2+x*zoom,b=h/2-y*zoom;if(i===0)ctx.moveTo(a,b);else ctx.lineTo(a,b);});ctx.closePath();ctx.fillStyle="rgb("+f.color.map(x=>Math.round(255*x*f.light)).join(",")+")";ctx.fill();ctx.strokeStyle="rgba(22,20,40,.35)";ctx.lineWidth=.6;ctx.stroke();}
 }
 function move(dy,dp=0){yaw+=dy;pitch=Math.max(-1.5,Math.min(1.5,pitch+dp));draw();}
 const reset=()=>{yaw=.55;pitch=.3;draw();};
 canvas.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener("pointermove",e=>{if(!drag)return;move((e.clientX-drag[0])*.015,(e.clientY-drag[1])*.015);drag=[e.clientX,e.clientY];});
 canvas.addEventListener("pointerup",()=>drag=null);canvas.addEventListener("pointercancel",()=>drag=null);
 canvas.addEventListener("keydown",e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowRight"?.3:-.3);}});
 draw();return {move,reset};
}
root.BV3DPreview={parse,mount};
})(globalThis);

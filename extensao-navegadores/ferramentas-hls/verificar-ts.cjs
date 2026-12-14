"use strict";
const fs=require("node:fs/promises"),{createHash}=require("node:crypto"),path=require("node:path");
const PACKET=188,CHUNK=PACKET*1024;
function checkPackets(buffer,length){
 if(length%PACKET!==0)return false;
 for(let i=0;i<length;i+=PACKET)if(buffer[i]!==0x47||(buffer[i+3]&0xc0)!==0)return false;
 return true;
}
async function verifyLocal(file,expected=null){
 if(path.extname(file).toLowerCase()!==".ts")throw Error("Informe um arquivo TS local");
 if(expected!==null&&!/^[a-f0-9]{64}$/i.test(expected))throw Error("SHA-256 esperado invalido");
 const handle=await fs.open(file,"r");
 try{
  const before=await handle.stat({bigint:true});
  if(!before.isFile())throw Error("Destino nao e arquivo regular");
  const hash=createHash("sha256"),buffer=Buffer.alloc(CHUNK);
  let bytes=0,packets=0,valid=true,carry=0;
  while(true){
   const {bytesRead}=await handle.read(buffer,carry,buffer.length-carry,null);
   if(!bytesRead)break;
   hash.update(buffer.subarray(carry,carry+bytesRead));bytes+=bytesRead;
   const total=carry+bytesRead,whole=total-total%PACKET;
   if(!checkPackets(buffer,whole))valid=false;
   packets+=whole/PACKET;
   carry=total-whole;
   if(carry)buffer.copy(buffer,0,whole,total);
  }
  const after=await handle.stat({bigint:true});
  if(before.size!==after.size||before.mtimeNs!==after.mtimeNs||before.ctimeNs!==after.ctimeNs||BigInt(bytes)!==after.size)throw Error("Arquivo mudou durante a verificacao");
  const sha256=hash.digest("hex");
  const structureOk=valid&&carry===0&&packets>=3;
  const hashMatch=expected===null?null:sha256===expected.toLowerCase();
  return {status:structureOk&&hashMatch!==false?"ok":"invalid",bytes,packets,structureOk,sha256,hashMatch};
 }finally{await handle.close();}
}
module.exports={verifyLocal,checkPackets};
if(require.main===module){
 const [file,expected,...rest]=process.argv.slice(2);
 if(!file||rest.length){console.error("Uso: node verificar-ts.cjs arquivo.ts [SHA256]");process.exitCode=2;}
 else verifyLocal(file,expected??null).then(r=>{console.log(JSON.stringify(r,null,2));if(r.status!=="ok")process.exitCode=1;}).catch(()=>{console.error(JSON.stringify({status:"failed",message:"Nao foi possivel verificar o arquivo ou os parametros"}));process.exitCode=1;});
}

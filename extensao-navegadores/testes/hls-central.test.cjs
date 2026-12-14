"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const folder=path.join(__dirname,"..","ferramentas-hls");
const menu=fs.readFileSync(path.join(folder,"CENTRAL_HLS.bat"),"utf8");
for(const name of ["ABRIR_HLS.bat","VERIFICAR_TS.bat","CONVERTER_MP4.bat","VERIFICAR_AMBIENTE.ps1","README.md"]){
 assert.ok(fs.existsSync(path.join(folder,name)),name);
 assert.ok(menu.includes(name),name);
}
for(const label of ["MENU","HLS","VERIFY","CONVERT","CHECK","DOC"])assert.match(menu,new RegExp("^:"+label+"\\r?$","m"));
assert.match(menu,/choice \/C 123450/);
const converter=fs.readFileSync(path.join(folder,"converter-mp4.cjs"),"utf8");
assert.ok(converter.includes('fs.open(temporary,"r+")'));
console.log("18 central distribution and Windows fsync regression assertions passed");

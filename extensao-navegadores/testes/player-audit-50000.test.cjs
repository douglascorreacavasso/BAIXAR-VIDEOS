"use strict";
const fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"..","core.js"),"utf8");
const api=new Function(src+"\nreturn {playerObservation,frameDiagnosticReport,frameAccessSummary,frameDiagnosis,frameResolutionChange,framePlaybackChange,sameFrameSelection,validThumbnailJpeg,admitThumbnailResponses,pruneThumbnailState};")();
function runAudit(a,cycles=50000){
 let state=0x4b314e23,checks=0;
 const scores=Array(30).fill(0);
 function next(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state;}
 function ok(i,condition,cycle){if(!condition)throw Error("cycle="+cycle+" criterion="+(i+1)+" seed="+state);scores[i]++;checks++;}
 for(let i=0;i<cycles;i++){
  const n=next(),w=[0,640,1280,1920][(n>>>4)%4],h=[0,360,720,1080][(n>>>4)%4];
  const marked=!!(n&1),video=(n>>>1)%3,audio=(n>>>3)%2,restricted=(n>>>6)%2,hls=(n>>>7)%5,dash=(n>>>10)%2,blob=(n>>>11)%2,downloadLinks=(n>>>12)%3;
  const embedded=(n>>>14)%3;
  const m={video,audio,restricted,hls,dash,blob,downloadLinks,width:w,height:h,position:i%616,duration:615,playing:(n>>>17)%2,limited:!!(n&0x80000),secret:"private-marker"};
  const scan={embedded,inspection:{type:marked?"external":"region"}};
  const report=a.frameDiagnosticReport(m,i,"0.4.18"),o=a.playerObservation(scan,report);
  const expected=marked&&(video||audio)?restricted?"restricted":hls&&dash?"mixed":hls?"hls":dash?"dash":blob?"blob":"media":null;
  ok(0,o.external===Math.max(embedded,marked?1:0),i);
  ok(1,o.marked===marked,i);
  ok(2,o.video===(marked?video:0),i);
  ok(3,o.audio===(marked?audio:0),i);
  ok(4,o.protocol===expected,i);
  ok(5,!!o.resolution===Boolean(marked&&video===1&&w>0&&h>0),i);
  ok(6,!o.resolution||o.resolution[0]===w&&o.resolution[1]===h,i);
  ok(7,o.downloadLinks===(marked&&expected!=="restricted"?downloadLinks:0),i);
  ok(8,o.limited===Boolean(marked&&m.limited),i);
  ok(9,!JSON.stringify(report).includes("private-marker"),i);
  ok(10,report.metadata.position===m.position,i);
  ok(11,report.metadata.duration===615,i);
  ok(12,report.version==="0.4.18",i);
  ok(13,report.classification===a.frameDiagnosis(report.metadata),i);
  ok(14,report.access===a.frameAccessSummary(report.metadata),i);
  ok(15,report.metadata.width===w,i);
  const malformed=a.playerObservation({inspection:{type:"external"}},{metadata:{video:1,hls:1}});
  ok(16,malformed.protocol==="hls",i);
  ok(17,a.playerObservation({inspection:{type:"external"}},{metadata:{video:-1,audio:"1",hls:1}}).protocol===null,i);
  const one={documentId:"a",video:1,width:1920,height:1080,position:10,at:0};
  const two={...one,width:1280,height:720,position:11,at:5000};
  ok(18,a.frameResolutionChange(one,two)?.to[1]===720,i);
  ok(19,a.frameResolutionChange({...one,video:2},two)===null,i);
  ok(20,a.frameResolutionChange(one,{...two,documentId:"b"})===null,i);
  ok(21,a.framePlaybackChange(one,two)==="advanced",i);
  const selection={origin:"o",path:"/p",revision:i,page:"page",token:"t"};
  ok(22,a.sameFrameSelection(selection,{...selection}),i);
  ok(23,!a.sameFrameSelection(selection,{...selection,revision:i+1}),i);
  ok(24,!a.sameFrameSelection(selection,{...selection,token:"other"}),i);
  ok(25,a.validThumbnailJpeg("data:image/jpeg;base64,AAAA"),i);
  ok(26,!a.validThumbnailJpeg("data:image/png;base64,AAAA"),i);
  const requested=["a"],eligible=new Set(["a"]);
  ok(27,a.admitThumbnailResponses([{url:"b",jpeg:"data:image/jpeg;base64,AAAA"}],requested,eligible).size===0,i);
  const cache=new Map([["a",1],["b",2]]),attempts=new Map([["b",1]]);
  a.pruneThumbnailState([{url:"a",kind:"video",protected:false},{url:"b",kind:"video",protected:true}],cache,attempts);
  ok(28,cache.has("a")&&!cache.has("b")&&!attempts.has("b"),i);
  ok(29,a.frameDiagnosticReport(m,NaN,"0.4.18")===null,i);
 }
 return {cycles,criteria:30,assertions:checks,failures:0,seed:"0x4b314e23",scores};
}
const result=runAudit(api);console.log(JSON.stringify(result));

import assert from 'node:assert/strict';
import {elsaYokePoint,elsaSkirtPoint,elsaDressFabricPixels,elsaCorsetPoint,elsaDressEmbroidery} from '../world/elsa-costume-admin.js';
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
function verify(check){
 const profile=[[.0,0,0],[.105,0,0],[.15,.30,.275],[.22,.485,.445],[.32,.595,.55],[.45,.665,.61],[.53,.68,.624],[.58,.671,.622],[.64,.642,.608],[.69,.632,.603],[.73,.65,.616],[.78,.718,.654],[.83,.803,.716],[.88,.866,.756],[.93,.914,.783]];
 const sample=(y,a)=>{let k=1;while(k<profile.length-1&&y>profile[k][0])k++;const l=profile[k-1],h=profile[k],t=clamp((y-l[0])/(h[0]-l[0]),0,1);return [lerp(l[1],h[1],t)*Math.sin(a),y,lerp(l[2],h[2],t)*Math.cos(a)];};
 let minY=Infinity,maxYoke=-Infinity;
 for(let j=0;j<=128;j++)for(let i=0;i<=64;i++){const u=j/128,v=i/64;for(const outer of [false,true]){
  const p=elsaSkirtPoint(sample,u,v,outer),old=elsaSkirtPoint(sample,u,v,outer,true);
  check(p.every(Number.isFinite)&&p[1]>=.011,'finite above ground');minY=Math.min(minY,p[1]);
  if(i===64)check(p[1]<old[1],'longer hem');
 }const q=elsaYokePoint(sample,u,v);check(q.every(Number.isFinite)&&q[1]<=.884,'yoke below face');maxYoke=Math.max(maxYoke,q[1]);}
 const oldGap=2*Math.abs(elsaSkirtPoint(sample,0,1,true,true)[0]),newGap=2*Math.abs(elsaSkirtPoint(sample,0,1,true)[0]);check(newGap<oldGap*.55,'narrowed slit');
 return {minY,maxYoke,oldGap,newGap};
}
console.log(verify(assert.ok));

function verifyPalette(check){
 const result=[];
 for(const compact of [true,false]){
  const a=elsaDressFabricPixels(compact,'corset'),b=elsaDressFabricPixels(compact,'skirt');let seamDiff=0,maxVertical=0,minRed=255,maxRed=0;
  for(let x=0;x<a.W;x++)for(let c=0;c<3;c++)seamDiff=Math.max(seamDiff,Math.abs(a.data[((a.H-1)*a.W+x)*4+c]-b.data[((b.H-1)*b.W+x)*4+c]));
  for(const q of [a,b])for(let y=0;y<q.H;y++)for(let x=0;x<q.W;x++){const k=(y*q.W+x)*4;minRed=Math.min(minRed,q.data[k]);maxRed=Math.max(maxRed,q.data[k]);if(y>0)for(let c=0;c<3;c++)maxVertical=Math.max(maxVertical,Math.abs(q.data[k+c]-q.data[k-4*q.W+c]));check(q.data[k+3]===255,'opaque satin');}
  check(seamDiff===0,'matching waist RGB');check(minRed>=110&&maxRed<=147&&maxVertical<=3,'subtle gradient without dots');
  result.push({compact,seamDiff,maxVertical,minRed,maxRed});
 }return result;
}
console.log(verifyPalette(assert.ok));

function verifyStraightDress(check){
 const profile=[[.0,0,0],[.105,0,0],[.15,.30,.275],[.22,.485,.445],[.32,.595,.55],[.45,.665,.61],[.53,.68,.624],[.58,.671,.622],[.64,.642,.608],[.69,.632,.603],[.73,.65,.616],[.78,.718,.654],[.83,.803,.716],[.88,.866,.756],[.93,.914,.783]];
 const sample=(y,a)=>{let k=1;while(k<profile.length-1&&y>profile[k][0])k++;const l=profile[k-1],h=profile[k],t=clamp((y-l[0])/(h[0]-l[0]),0,1);return [lerp(l[1],h[1],t)*Math.sin(a),y,lerp(l[2],h[2],t)*Math.cos(a)];};
 let maxSeam=0,minHem=Infinity,maxYoke=0,minYokeClearance=Infinity;
 for(let j=0;j<=128;j++){
  const u=j/128,p=elsaCorsetPoint(sample,u,1),q=elsaYokePoint(sample,u,1);
  check(Math.abs(p[1]-.715)<1e-10,'straight neckline');check(q[1]<=.7340001,'lower shoulder');
  if(Math.cos(u*TAU)>.5){minYokeClearance=Math.min(minYokeClearance,p[1]-q[1]);check(q[1]<p[1],'front underlayer hidden');}maxYoke=Math.max(maxYoke,q[1]);
  for(let i=0;i<=64;i++){const v=i/64,inner=elsaSkirtPoint(sample,u,v,false),outer=elsaSkirtPoint(sample,u,v,true);check(inner.every(Number.isFinite)&&outer.every(Number.isFinite),'finite geometry');minHem=Math.min(minHem,inner[1]);}
 }
 for(let i=0;i<=128;i++){const v=i/128,a=elsaSkirtPoint(sample,0,v,false),b=elsaSkirtPoint(sample,1,v,false);maxSeam=Math.max(maxSeam,Math.hypot(...a.map((x,k)=>x-b[k])));}
 check(maxSeam<1e-10,'closed underskirt seam');check(minHem>.011,'hem above ground');
 return {maxSeam,minHem,maxYoke,minYokeClearance,neckline:.715};
}
console.log(verifyStraightDress(assert.ok));

function verifyDecoration(check){
 const out=[];
 for(const W of [256,512])for(const kind of ['corset','skirt','sleeve']){
  const data=new Uint8Array(W*W*4);for(let i=0;i<data.length;i+=4){data[i]=111;data[i+1]=190;data[i+2]=222;data[i+3]=255;}
  const count=elsaDressEmbroidery(data,W,W,kind);
  let changed=0;for(let i=0;i<data.length;i+=4){if(data[i]!==111)changed++;check(data[i+3]===255,'no transparent skin gaps');}
  check(changed>W*W*.008&&changed<W*W*.24,'sparse readable embroidery');
  for(let i=(W-1)*W*4;i<data.length;i+=4)check(data[i]===111&&data[i+1]===190,'waist gradient preserved');
  out.push({W,kind,coverage:changed/(W*W),count});
 }return out;
}
console.log(verifyDecoration(assert.ok));

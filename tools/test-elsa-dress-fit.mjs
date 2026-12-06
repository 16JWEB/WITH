import assert from 'node:assert/strict';
import {elsaYokePoint,elsaSkirtPoint} from '../world/elsa-costume-admin.js';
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

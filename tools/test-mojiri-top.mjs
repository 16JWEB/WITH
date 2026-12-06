import assert from 'node:assert/strict';
import {MOJIRI_TOP,mojiriTopPanels,sleevePlan,clothPixels,shirtHem,jacketHem} from '../world/mojiri-top-admin.js';
function verify(check){
 const profile=[[.105,0,0],[.15,.30,.275],[.22,.485,.445],[.32,.595,.55],[.45,.665,.61],[.53,.68,.624],[.58,.671,.622],[.64,.642,.608],[.69,.632,.603],[.73,.65,.616],[.78,.718,.654],[.83,.803,.716]];
 const sample=(y,a)=>{let k=1;while(k<profile.length-1&&y>profile[k][0])k++;const lo=profile[k-1],hi=profile[k],t=(y-lo[0])/(hi[0]-lo[0]);return [(lo[1]+t*(hi[1]-lo[1]))*Math.sin(a),y,(lo[2]+t*(hi[2]-lo[2]))*Math.cos(a)];};
 const result=[];
 for(const compact of [true,false]){
  const panels=mojiriTopPanels(sample,compact);
  let triangles=0;
  for(const {positions:p,indices:i,uv,name} of panels){
   check(p.every(Number.isFinite)&&uv.every(Number.isFinite)&&uv.length===p.length/3*2,name+' attributes');
   check(i.every(x=>Number.isInteger(x)&&x>=0&&x<p.length/3),name+' indices');
   for(let k=0;k<i.length;k+=3){
    const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];
    check(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10,name+' triangle');
   }
   triangles+=i.length/3;
  }
  result.push({compact,panels:panels.length,triangles});
 }
 const p=[0,0,0],idx=[],rows=32,segs=24,stride=25;
 for(let r=1;r<rows;r++)for(let j=0;j<=segs;j++){const a=j/segs*Math.PI*2;p.push(.13*Math.cos(a),-.5*r/rows,.13*.88*Math.sin(a));}
 p.push(0,-.5,0);
 for(let j=0;j<segs;j++)idx.push(0,1+j+1,1+j);
 for(let i=0;i<rows-2;i++)for(let j=0;j<segs;j++){const a=1+i*stride+j;idx.push(a,a+1,a+stride,a+1,a+stride+1,a+stride);}
 const plan=sleevePlan(p,idx);
 check(plan.bodyCount>0&&plan.cuffCount>0&&plan.indices.every(i=>-p[i*3+1]<=plan.cut+1e-6),'sleeve coverage');
 check(plan.positions.length===p.length&&plan.uv.length===p.length/3*2,'original vertex correspondence');
 for(const i of new Set(plan.indices))check(plan.positions[i*3+1]===p[i*3+1]&&Math.hypot(plan.positions[i*3],plan.positions[i*3+2])>=Math.hypot(p[i*3],p[i*3+2])-1e-9,'radial fit');
 check(clothPixels(true,64).length===64*64*4,'plaid texture');
 return {result,sleeveTriangles:plan.indices.length/3,cuffTriangles:plan.cuffCount/3};
}
assert.equal(MOJIRI_TOP.slot,'top');
console.log(verify(assert.ok));

for(let i=0;i<=360;i++){const a=i/180*Math.PI,s=shirtHem(a),j=jacketHem(a);assert.ok(s<.385&&j>.30&&s-j>=.0259&&s-j<=.0321,'blazer slightly longer than shirt while exposing shorts');}

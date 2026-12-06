import assert from 'node:assert/strict';
import {MOJIRI_BOTTOM,shortsPanels,shortsLegPlan,fabricPixels} from '../world/mojiri-bottom-admin.js';
function verify(check){
 const profile=[[.105,0,0],[.15,.30,.275],[.22,.485,.445],[.32,.595,.55],[.45,.665,.61]];
 const sample=(y,a)=>{let k=1;while(k<profile.length-1&&y>profile[k][0])k++;const l=profile[k-1],h=profile[k],t=(y-l[0])/(h[0]-l[0]);return [(l[1]+t*(h[1]-l[1]))*Math.sin(a),y,(l[2]+t*(h[2]-l[2]))*Math.cos(a)];};
 const result=[];
 function valid(d){
  const p=d.positions,i=d.indices;
  check(p.every(Number.isFinite)&&d.uv.every(Number.isFinite)&&d.uv.length===p.length/3*2,'finite mesh attributes');
  check(i.every(v=>Number.isInteger(v)&&v>=0&&v<p.length/3),'valid indices');
  for(let k=0;k<i.length;k+=3){const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];check(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10,'nondegenerate triangles');}
 }
 for(const compact of [true,false]){
  const parts=shortsPanels(sample,compact);for(const p of parts)valid(p);
  result.push({compact,panels:parts.length,triangles:parts.reduce((n,p)=>n+p.indices.length/3,0)});
 }
 // Reconstruct exact neutral V3 leg vertex and weight layout.
 const p=[],idx=[],si=[],sw=[],pr=[[0,0],[.08,.135],[.28,.146],[.45,.139],[.65,.128],[.76,.118],[.86,.103],[.94,.074],[1,0]];
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function vertex(x,y,z){p.push(x,-y,z);const a=ease((y-.175+.085)/.17),b=ease((y-.325+.065)/.13);si.push(0,1,2,0);sw.push(1-a,a*(1-b),a*b,0);}
 vertex(0,0,0);
 for(let i=1;i<32;i++){const t=i/32;let k=1;while(k<pr.length-1&&t>pr[k][0])k++;const [a,r0]=pr[k-1],[b,r1]=pr[k],q=(t-a)/(b-a),r=Math.sqrt((1-q)*r0*r0+q*r1*r1),toe=.036*ease((t-.58)/.42);for(let j=0;j<=24;j++){const a=j/24*Math.PI*2;vertex(Math.cos(a)*r,t*.43,Math.sin(a)*r*1.02+toe);}}
 vertex(0,.43,.036);
 for(let j=0;j<24;j++)idx.push(0,1+j+1,1+j);
 for(let i=0;i<30;i++)for(let j=0;j<24;j++){const a=1+i*25+j;idx.push(a,a+1,a+25,a+1,a+26,a+25);}
 for(let j=0;j<24;j++){const a=1+30*25+j;idx.push(a,a+1,p.length/3-1);}
 for(const side of [-1,1]){
  const d=shortsLegPlan(p,idx,si,sw,side);valid(d);
  check(d.bodyCount>0&&d.cuffCount>0&&d.hemCount===144,'folded hems');
  check(d.indices.length===d.bodyCount+d.cuffCount+d.hemCount,'material groups');
  for(let i=0;i<d.positions.length/3;i++){
   const original=i<501?i:476+i-501;
   for(let k=0;k<4;k++)check(d.skinWeights[i*4+k]===sw[original*4+k]&&d.skinIndices[i*4+k]===si[original*4+k],'source skin weights preserved');
   check(Math.abs(d.skinWeights.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)-1)<1e-8,'normalized weights');
  }
  check(d.cut<.43&&d.cut>.23,'bare lower leg');
  result.push({side,legTriangles:d.indices.length/3});
 }
 check(fabricPixels(64).length===64*64*4,'fabric atlas');
 return result;
}
assert.equal(MOJIRI_BOTTOM.slot,'bottom');
console.log(verify(assert.ok));

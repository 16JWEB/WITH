import assert from 'node:assert/strict';
import {MOJIRI_FEET,mojiriFootPlan,mojiriRibPixels} from '../world/mojiri-feet-admin.js';
function verify(check){
 const p=[],si=[],sw=[],pr=[[0,0],[.08,.135],[.28,.146],[.45,.139],[.65,.128],[.76,.118],[.86,.103],[.94,.074],[1,0]];
 const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function vertex(x,y,z){p.push(x,-y,z);const a=ease((y-.175+.085)/.17),b=ease((y-.325+.065)/.13);si.push(0,1,2,0);sw.push(1-a,a*(1-b),a*b,0);}
 vertex(0,0,0);
 for(let i=1;i<32;i++){const t=i/32;let k=1;while(k<pr.length-1&&t>pr[k][0])k++;const [a,r0]=pr[k-1],[b,r1]=pr[k],q=(t-a)/(b-a),r=Math.sqrt((1-q)*r0*r0+q*r1*r1),toe=.036*ease((t-.58)/.42);for(let j=0;j<=24;j++){const a=j/24*Math.PI*2;vertex(Math.cos(a)*r,t*.43,Math.sin(a)*r*1.02+toe);}}
 vertex(0,.43,.036);
 const results=[];
 for(const compact of [true,false]){
  const d=mojiriFootPlan(p,si,sw,compact),v=d.positions,idx=d.indices;
  check(v.every(Number.isFinite)&&d.uv.every(Number.isFinite)&&d.colors.every(Number.isFinite),'finite attributes');
  check(idx.every(i=>Number.isInteger(i)&&i>=0&&i<v.length/3),'valid indices');
  check(d.sockCount+d.shoeCount+d.soleCount===idx.length&&d.sockCount>0&&d.shoeCount>0&&d.soleCount>0,'material groups');
  for(let i=0;i<v.length/3;i++){
   const original=i<d.cap?d.sourceStart+i:i===d.cap?776:d.sourceStart+i-d.inner;
   check(v[3*i+1]===p[3*original+1],'source vertex height preserved');
   for(let k=0;k<4;k++)check(d.skinWeights[4*i+k]===sw[4*original+k]&&d.skinIndices[4*i+k]===si[4*original+k],'source skinning preserved');
   check(Math.abs(d.skinWeights.slice(4*i,4*i+4).reduce((a,b)=>a+b,0)-1)<1e-8,'normalized skinning');
  }
  check(v[3*d.cap]===p[776*3]&&v[3*d.cap+1]===p[776*3+1]&&v[3*d.cap+2]===p[776*3+2],'sole contact pole unchanged');
  for(let k=0;k<idx.length;k+=3){
   const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3,u=[v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]],w=[v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]];
   check(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-10,'nondegenerate triangles');
  }
  results.push({compact,vertices:v.length/3,triangles:idx.length/3,neutralSoleY:v[3*d.cap+1]});
 }
 check(mojiriRibPixels(64).length===64*64*4,'mobile rib atlas');
 return results;
}
assert.equal(MOJIRI_FEET.slot,'feet');
console.log(verify(assert.ok));

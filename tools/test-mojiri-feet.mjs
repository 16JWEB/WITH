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
   const original=d.sourceIds[i],dy=v[3*i+1]-p[3*original+1];
   check(dy<=1e-9&&dy>=-.00300001,'limited sole clearance');
   for(let k=0;k<4;k++)check(d.skinWeights[4*i+k]===sw[4*original+k]&&d.skinIndices[4*i+k]===si[4*original+k],'source skinning preserved');
  }
  check(Math.abs(v[3*d.cap+1]+.433)<1e-8,'sole covers original pole');
  check(d.first===22&&d.shoeStart===26,'shorter socks and shoes');
  const edges=new Map();
  const weld=i=>i===d.cap?i:i>=d.inner?d.inner+(i-d.inner)%24:Math.floor(i/25)*25+i%25%24;
  for(let k=0;k<idx.length;k+=3){
   const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3,u=[v[b]-v[a],v[b+1]-v[a+1],v[b+2]-v[a+2]],w=[v[c]-v[a],v[c+1]-v[a+1],v[c+2]-v[a+2]];
   check(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-10,'nondegenerate triangles');
   const tri=idx.slice(k,k+3).map(weld);
   for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');edges.set(key,(edges.get(key)||0)+1);}
  }
  let boundary=0;
  for(const [key,n] of edges){check(n===1||n===2,'manifold edges');if(n===1){const [a,b]=key.split(':').map(Number);check(a>=d.inner&&b>=d.inner,'only sock collar may have boundary');boundary++;}}
  check(boundary===24,'closed sole and seam');
  results.push({compact,triangles:idx.length/3,openSoleEdges:0,sockGap:.43*(d.first-20)/32,soleClearance:.003});
 }
 return results;
}
assert.equal(MOJIRI_FEET.slot,'feet');
assert.equal(mojiriRibPixels(64).length,64*64*4);
console.log(verify(assert.ok));

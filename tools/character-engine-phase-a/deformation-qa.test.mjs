import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {skinMath,createSkinBinding} from './skin-binding.mjs';
import {dualQuaternionMath,createDualSkinBinding} from './dual-skinning.mjs';
import {deformationQA} from './deformation-qa.mjs';
function verifyQA(make){
 const q=make();let n=0,maxL1=0;
 const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<=1000;i++){
  const t=i/1000,inf=[{joint:"a",weight:t*.6},{joint:"b",weight:t*.4},{joint:"c",weight:(1-t)*.7},{joint:"d",weight:(1-t)*.3}];
  for(const bits of [8,16]){
   const a=q.quantize(inf,bits);maxL1=Math.max(maxL1,a.l1Error);
   check(a.packed.reduce((s,v)=>s+v.value,0)===a.budget,"exact integer partition");
   check(a.decoded.every(v=>v.weight>0)&&Math.abs(a.decoded.reduce((s,v)=>s+v.weight,0)-1)<1e-9,"normalized decoded");
   check(a.l1Error<=inf.length/a.budget+1e-9,"error bound");
   check(JSON.stringify(a.packed)===JSON.stringify(q.quantize([...inf].reverse(),bits).packed),"deterministic order");
  }
 }
 const a=[[0,0,0],[1,0,0],[0,1,0],[0,0,0]],b=a.map(v=>[-v[1]+3,v[0]+2,v[2]+1]);
 const s=q.shapeMetrics(a,b,{edges:[[0,1],[0,2]],triangles:[[0,1,2]],seams:[[0,3]]});
 check(s.edge.min===1&&s.triangle.min===1&&s.seam.maxGapM===0,"rigid shape");
 const c=q.shapeMetrics(a,[[0,0,0],[0,0,0],[0,0,0],[.1,0,0]],{edges:[[0,1]],triangles:[[0,1,2]],seams:[[0,3]]});
 check(c.edge.collapsed===1&&c.triangle.collapsed===1&&c.seam.overTolerance===1,"collapse and seam");
 check(q.compare(a,a).maxM===0,"identity comparison");
 return {checks:n,maxL1};
}
const qa=deformationQA(),pure=verifyQA(deformationQA),skin=skinMath(),dq=dualQuaternionMath();let n=pure.checks;
const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),w=s.forward(),binding=createDualSkinBinding(s,skin,dq),lbs=createSkinBinding(s,skin),points=[];
 for(const side of ['L','R'])for(let i=0;i<=100;i++){
  const t=i/100,p=w['forearm'+side].position.map((x,k)=>x+(k===1?.02:0));
  points.push(binding.bindPoint({position:p,influences:[{joint:'upperArm'+side,weight:1-t},{joint:'forearm'+side,weight:t}]}));
 }
 const pose={forearmL:[Math.sin(.6),0,0,Math.cos(.6)],forearmR:[Math.sin(.5),0,0,Math.cos(.5)]};
 const quantized=points.map(p=>({...p,influences:qa.quantize(p.influences,8).decoded}));
 const a=binding.deform(points,pose).map(v=>v.position),b=binding.deform(quantized,pose).map(v=>v.position),c=lbs.deform(points,pose),e=qa.compare(a,b),l=qa.compare(c,lbs.deform(quantized,pose));
 check(e.maxM<.001,'DQS 8 bit sampled error');
 check(l.maxM<.001,'LBS 8 bit sampled error');
 const rest=binding.deform(quantized).map(v=>v.position);
 check(qa.compare(points.map(p=>p.position),rest).maxM<1e-9,'rest invariant');
 console.log(id,'DQ 8bit max/rms m:',e.maxM,e.rmsM,'LBS max m:',l.maxM);
}
console.log('A05f QA assertions:',n,'pure:',pure);

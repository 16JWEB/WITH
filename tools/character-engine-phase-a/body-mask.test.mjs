import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {createBodyMask} from './body-mask.mjs';
function verifyMask(make){
 const joints=[{id:"root",parent:null},{id:"pelvis",parent:"root"},{id:"spine",parent:"pelvis"},{id:"clavicleL",parent:"spine"},{id:"handL",parent:"clavicleL"},{id:"index1L",parent:"handL"},{id:"thighL",parent:"pelvis"},{id:"footL",parent:"thighL"}],s={order:joints.map(j=>j.id)},q=x=>[0,0,Math.sin(x/2),Math.cos(x/2)],interp={slerp:(a,b,t)=>q(2*Math.atan2(b[2],b[3])*t),lerp:(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)};
 const m=make({joints},s,interp),a={pose:Object.fromEntries(s.order.map(j=>[j,q(0)])),root:[1,2,3]},b={pose:Object.fromEntries(s.order.map(j=>[j,q(.8)])),root:[4,5,6]};
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<=360;i++){
  const t=i/360,mask=m.compile({groups:["armL"],weights:{handL:t},exclude:["index1L"]}),r=m.blend(a,b,{mask,weight:t});
  check(r.pose.footL[2]===0,"lower preserved");check(r.pose.index1L[2]===0,"exclude");check(Math.abs(r.pose.handL[2]-Math.sin(.4*t*t))<1e-12,"weighted hand");check(r.root[0]===1,"root preserved");
 }
 return n;
}
let n=verifyMask(createBodyMask);const check=(v,s)=>{assert.ok(v,s);n++;},q=x=>[0,0,Math.sin(x/2),Math.cos(x/2)],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),m=createBodyMask(d,s,motionInterpolation()),a={pose:Object.fromEntries(s.order.map(j=>[j,q(0)])),root:[.1,0,.2]},b={pose:Object.fromEntries(s.order.map(j=>[j,q(.5)])),root:[.3,0,.4]};
 const mask=m.compile({groups:['armL'],exclude:['index2L'],weights:{handL:.5}});
 const r=m.blend(a,b,{mask});check(r.root[0]===a.root[0],'root preserved');check(r.pose.index2L[2]===0&&r.pose.index2R[2]===0,'excluded and opposite digits');check(Math.abs(r.pose.handL[2]-q(.25)[2])<1e-10,'weighted wrist');
 const w=s.forward(r.pose,r.root),old=s.forward(a.pose,a.root);
 for(const j of m.groups.lower)check(dist(w[j].position,old[j].position)<1e-10,'unchanged lower body');
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(dist(w[j.id].position,w[j.parent].position)-Math.hypot(...j.offset))<1e-8,'native bone lengths');
 check(m.groups.ears.length===(id==='usagi'?6:0),'ear mask');check(m.groups.tail.length===(id==='usagi'?2:0),'tail mask');
 const sparse={...b,pose:{...b.pose}};delete sparse.pose.index1L;
 assert.throws(()=>m.blend(a,sparse,{mask}));n++;
 const v=m.blend(a,sparse,{mask,missingPolicy:'preserve-base'});check(v.missing.includes('index1L')&&v.pose.index1L[2]===0,'missing retained');
}
console.log('A08c mask assertions:',n);

import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {adaptationMath,createCharacterAdaptation} from './character-adaptation.mjs';
function verifyAdaptation(make){
 const m={qnorm:q=>{const n=Math.hypot(...q);return q.map(v=>v/n);},dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len:a=>Math.hypot(...a),sub:(a,b)=>a.map((v,i)=>v-b[i]),scale:(a,k)=>a.map(v=>v*k)};
 const q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)],interp={slerp:(a,b,t)=>q(2*Math.atan2(b[2],b[3])*180/Math.PI*t)},g=make(m,interp);let n=0;
 const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<180;i++){
  const a=g.bounded(q(0),q(i),.8,10);
  check(Math.abs(a.deltaDeg-Math.min(i*.8,10))<1e-8,"bounded rotation");
  check(Math.abs(g.angle(q(i),q(i).map(x=>-x)))<1e-8,"sign invariant");
  check(a.deltaDeg<=10+1e-8,"hard cap");
 }
 const before={joints:{hand:{positionM:0,rotationDeg:0}},penetration:.001},opts={positionTolerance:.003,rotationTolerance:1,penetrationTolerance:.002};
 check(g.gate(before,{joints:{hand:{positionM:.002,rotationDeg:.5}},penetration:.002},opts),"accepted");
 check(!g.gate(before,{joints:{hand:{positionM:.004,rotationDeg:.5}},penetration:0},opts),"position reject");
 check(!g.gate(before,{joints:{hand:{positionM:0,rotationDeg:2}},penetration:0},opts),"rotation reject");
 check(!g.gate(before,{joints:before.joints,penetration:.003},opts),"penetration reject");
 return n;
}
const m=ikMath(),math=adaptationMath(m,motionInterpolation());let n=verifyAdaptation(adaptationMath);const check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),r=createCharacterAdaptation(d,s,b,math,m);
 const pose={index2L:q(20),upperArmL:q(30)},root=[.1,0,.2];
 const faithful=r.apply({pose,root,requests:[{joint:'upperArmL',rotation:q(50)}]});
 check(faithful.pose.upperArmL===pose.upperArmL&&faithful.reports[0].reason==='faithful-core-protected','faithful unchanged');
 const expressive=r.apply({pose,root,mode:'expressive',requests:[{joint:'upperArmL',rotation:q(60),maxDeg:10}],positionTolerance:0,rotationTolerance:0});
 check(!expressive.reports[0].accepted,'strict endpoint guard');
 check(expressive.pose.index2L===pose.index2L,'digit retained');
 const allow=r.apply({pose,root,mode:'expressive',requests:[{joint:'upperArmL',rotation:q(60),maxDeg:5}],protectedJoints:[]});
 check(allow.reports[0].accepted&&allow.reports[0].deltaDeg<=5+1e-7,'explicit expressive adaptation');
 check(allow.root.every((v,i)=>v===root[i]),'root preserved');
 if(id==='usagi'){
  const a=r.apply({pose,root,requests:[{joint:'ear1L',rotation:q(30),maxDeg:8},{joint:'tail1',rotation:q(20),maxDeg:5}]});
  check(a.reports.every(x=>x.accepted),'extension motion allowed');check(a.reports[0].deltaDeg<=8+1e-7,'ear bound');
  check(a.pose.index2L===pose.index2L&&a.pose.upperArmL===pose.upperArmL,'core preserved');
 }else{assert.throws(()=>r.apply({requests:[{joint:'ear1L',rotation:q(10)}]}));n++;}
 check(!allow.meshVerified&&!allow.styleQualityVerified,'scope');
}
console.log('A07e adaptation assertions:',n);

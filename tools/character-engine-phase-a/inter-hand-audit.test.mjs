import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {auditHandPairs,createInterHandAudit} from './inter-hand-audit.mjs';
import {createInteractionGrasp} from './interaction-grasp.mjs';
function verifyPairs(audit){
 const distance=(a,b,c,d)=>Math.hypot(...a.map((x,i)=>x-c[i])),sphere=(id,x,r)=>({id,a:[x,0,0],b:[x,0,0],radius:r});
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<=720;i++){
  const x=i/1000,r=audit([sphere("palm",0,.02)],[sphere("palm",x,.03)],distance,.001);
  check(Math.abs(r.maxPenetrationM-Math.max(0,.05-x))<1e-12,"overlap");
  check(Math.abs(r.minGapM-(x-.05))<1e-12,"signed gap");
  check(r.withinTolerance===(x>=.049),"threshold");
  check(r.checked===1&&!r.meshVerified,"scope");
 }
 return n;
}
let n=verifyPairs(auditHandPairs);const m=ikMath(),g=handGeometryMath(),check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),h=createHandControls(id),f=createFingerSolver(d,s,h,g),audit=createInterHandAudit({def:d,skeleton:s,fingers:f,controls:h,geometry:g,m});
 const rest=audit.audit();check(rest.checked===256&&rest.withinTolerance,'rest separated');
 const l=audit.capsules('L',{},[0,0,0]);const overlap=auditHandPairs(l,l,g.segmentDistance);
 check(!overlap.withinTolerance&&overlap.maxPenetrationM>0,'overlapping palms and digits');
 const shifted=audit.audit({root:[1,2,3]});check(Math.abs(shifted.minGapM-rest.minGapM)<1e-10,'translation invariant');
 console.log(id,'A09c2 pairs',rest.checked,'overlap fixture mm',overlap.maxPenetrationM*1000);
}
// Isolate eligibility behavior from geometric feasibility.
const I=[0,0,0,1],object={position:[0,0,0],rotation:I,capsule:{a:[0,0,0],b:[0,.1,0],radius:.02}},requests=['L','R'].map(side=>({side,anchor:{position:[0,0,0],rotation:I}}));
const deps={m,reach:{solve:({pose,root})=>({pose,root,stanceWithinTolerance:true})},grip:{solve:side=>({joints:{['index2'+side]:I},fingerContactReached:true,palmContactReached:true,proxyCollisionWithinTolerance:true,after:{gaps:{},maxObjectOverlap:0,maxSelfPenetration:0}})},frames:{compose:(a,b)=>b,resolve:r=>({contact:r.object}),measure:()=>({positionM:0,rotationDeg:0})},skeleton:{forward:()=>({handL:{},handR:{}})}};
check(!createInteractionGrasp(deps).solve({object,requests}).allProxyGraspsReady,'dual audit required');
for(const withinTolerance of [true,false]){
 const r=createInteractionGrasp({...deps,interHand:{audit:()=>({withinTolerance})}}).solve({object,requests});
 check(r.allProxyGraspsReady===withinTolerance,'mutual gate');check(!r.attachmentAuthorized,'no physical attachment');
}
console.log('A09c2 inter-hand assertions:',n);

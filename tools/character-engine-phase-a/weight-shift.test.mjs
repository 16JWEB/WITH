import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
import {balanceMath,createBalanceEstimator} from './balance-estimator.mjs';
import {balancePriority,createWeightShift} from './weight-shift.mjs';
function verifyPriority(fn){
 let n=0;const check=(v,msg)=>{if(!v)throw Error(msg);n++;};
 const b={locks:[0,0],caps:[.005,.005],penetrationCap:.005,cost:1};
 for(let i=0;i<101;i++){
 const v=i/100;
 check(fn({locks:[.003,.004],penetration:.002,supportValid:true,cost:v*.9},b),"valid improvement");
 check(!fn({locks:[.003,.006],penetration:0,supportValid:true,cost:0},b),"lock priority");
 check(!fn({locks:[0,0],penetration:.006,supportValid:true,cost:0},b),"floor priority");
 check(!fn({locks:[0,0],penetration:0,supportValid:false,cost:0},b),"support validity");
 check(!fn({locks:[0,0],penetration:0,supportValid:true,cost:1+v},b),"no objective regression");
 }
 return n;
}
let n=verifyPriority(balancePriority);const m=ikMath(),geo=balanceMath(),check=(v,msg)=>{assert.ok(v,msg);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),body=createBodyControls(id),hand=createHandControls(id),a=createLimbIK(d,s,m),l=createConstrainedIK(d,s,a,body,hand,m),full=createFullBodyIK(d,s,l,body,m,(side,j,q)=>projectHandDelta(side,j,q,m,hand)),est=createBalanceEstimator(d,s,m,geo),shift=createWeightShift(d,s,full,body,est,m);
 const pose={index2L:[0,0,.3,Math.sqrt(.91)]},w=s.forward(pose),p=d.proportions,locks={};
 for(const side of ['L','R']){const f=w['foot'+side];locks[side]={ankle:f.position,rotation:f.rotation,sole:[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>m.add(f.position,m.rotate(f.rotation,v)))};}
 const r=shift.solve({pose,locks:{L:locks.L},maxRootShift:.14,iterations:5,limbIterations:8});
 check(r.cost<=r.initialCost+1e-9,'nonincrease');
 check(r.after.support.signedMarginM>=r.before.support.signedMarginM-1e-9,'margin improvement');
 check(r.lockResiduals.L<=.005+1e-9,'lock priority');
 check(r.rootShift<=.14+1e-9,'root bound');
 check(r.pose.index2L===pose.index2L,'finger preservation');
 check(r.costTrace.every((v,i,a)=>!i||v<=a[i-1]+1e-10),'trace');
 check(!r.dynamicBalanceVerified,'not dynamics');
 const f=s.forward(r.pose,r.root);
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(f[j.id].position,f[j.parent].position))-m.len(j.offset))<1e-8,'length invariant');
 const air=shift.solve({pose,locks:{}});check(air.status==='unsupported'&&air.rootShift===0,'no invented support');
 const stable=shift.solve({pose,locks,iterations:1,limbIterations:2});check(stable.lockWithinTolerance&&stable.status==='inside-support','stable two feet');
 assert.throws(()=>shift.solve({pose,locks:{L:{...locks.L,sole:[[10,0,0],[10,0,0]]}}}));n++;
 console.log(id,'single support margin before/after:',r.before.support.signedMarginM,r.after.support.signedMarginM,'foot residual:',r.lockResiduals.L);
}
console.log('A04c weight shift assertions:',n);

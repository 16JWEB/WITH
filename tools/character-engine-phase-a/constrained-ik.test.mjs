import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {projectHandDelta,createConstrainedIK} from './constrained-ik.mjs';
const m=ikMath(),I=[0,0,0,1],aa=(a,d)=>[...a.map(v=>v*Math.sin(d*Math.PI/360)),Math.cos(d*Math.PI/360)];
let checks=0,maxKnown=0;
const check=(v,msg)=>{assert.ok(v,msg);checks++;},same=(a,b)=>Math.abs(m.dot(m.qnorm(a),m.qnorm(b)))>1-1e-8;
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),body=createBodyControls(id),hand=createHandControls(id),analytic=createLimbIK(def,s,m),ik=createConstrainedIK(def,s,analytic,body,hand,m);
 for(const side of ['L','R']){
  for(let i=0;i<30;i++){
   const f=-5+i*5,w=-70+i*5;
   const q=hand.pose(side,{forearm:[f,-60+i*4],wrist:[w,-20+i*2,-6+i*.4]}).joints;
   for(const j of ['forearm','hand']){
    check(same(q[j+side],projectHandDelta(side,j,q[j+side],m,hand)),'hand roundtrip');
    check(same(q[j+side],projectHandDelta(side,j,q[j+side].map(v=>-v),m,hand)),'quaternion sign');
   }
  }
  for(const limb of ['arm','leg']){
   const [a,b,c]=(limb==='arm'?['upperArm','forearm','hand']:['thigh','shin','foot']).map(n=>n+side);
   const root=[.3,.2,-.4],prior={root:aa([0,1,0],20),index2L:aa([0,0,1],20)};
   for(const angle of [20,45,70]){
    const known={...prior,[a]:body.constrain(a,aa(body.rules[a].u,angle*.3)).q,[b]:limb==='arm'?hand.pose(side,{forearm:[angle,0]}).joints[b]:body.constrain(b,aa(body.rules[b].u,angle)).q};
    const w=s.forward(known,root),target=w[c].position,pole=w[b].position;
    const r=ik.solve({side,limb,target,pole,pose:known,root,endRotation:w[c].rotation});
    maxKnown=Math.max(maxKnown,r.targetResidual);check(r.targetReached&&r.targetResidual<1e-7,'known feasible target');
    check(r.orientationReached,'known orientation');
    const moved=ik.solve({side,limb,target,pole,pose:prior,root,iterations:30});
    check(moved.cost<=moved.initialCost+1e-10,'objective nonincrease');
    check(moved.pose.index2L===prior.index2L,'finger channel preserved');
    check(same(moved.pose[a],body.constrain(a,moved.pose[a]).q),'upper limit');
    check(same(moved.pose[b],limb==='arm'?projectHandDelta(side,'forearm',moved.pose[b],m,hand):body.constrain(b,moved.pose[b]).q),'lower limit');
    const actual=s.forward(moved.pose,root);
    check(Math.abs(moved.targetResidual-m.len(m.sub(actual[c].position,target)))<1e-9,'honest residual');
    for(const j of def.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(actual[j.id].position,actual[j.parent].position))-m.len(j.offset))<1e-8,'bone lengths');
   }
   const far=ik.solve({side,limb,target:[100,100,100],pole:[0,1,0],pose:prior,root,iterations:3});
   check(!far.geometricallyReachable&&!far.targetReached&&far.targetResidual>1,'unreachable reported');
   check(far.limitsApplied&&!far.meshVerified,'verification scope');
  }
 }
}
console.log('A03b constrained IK assertions:',checks,'known target max residual m:',maxKnown);

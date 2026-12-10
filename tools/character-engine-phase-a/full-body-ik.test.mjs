import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
const m=ikMath(),I=[0,0,0,1],aa=(a,d)=>[...a.map(v=>v*Math.sin(d*Math.PI/360)),Math.cos(d*Math.PI/360)];
let checks=0,maxResidual=0;
const check=(v,msg)=>{assert.ok(v,msg);checks++;},same=(a,b)=>Math.abs(m.dot(m.qnorm(a),m.qnorm(b)))>1-1e-8;
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),body=createBodyControls(id),hand=createHandControls(id),analytic=createLimbIK(d,s,m),limb=createConstrainedIK(d,s,analytic,body,hand,m),project=(side,n,q)=>projectHandDelta(side,n,q,m,hand),ik=createFullBodyIK(d,s,limb,body,m,project);
 const pose={index2L:aa([0,0,1],20),root:aa([0,1,0],15)},root=[.1,.2,-.1],w=s.forward(pose,root),shift=[.03,.02,-.04];
 const tasks=[];
 for(const side of ['L','R'])for(const limb of ['arm','leg']){
  const b=(limb==='arm'?'forearm':'shin')+side,c=(limb==='arm'?'hand':'foot')+side;
  tasks.push({side,limb,target:m.add(w[c].position,shift),pole:m.add(m.add(w[b].position,shift),[0,0,.1]),endRotation:w[c].rotation});
 }
 const r=ik.solve({targets:tasks,pose,root,shared:[],maxRootShift:.1,postureWeight:0,iterations:3,limbIterations:6});
 check(r.allTargetsReached,'four translated targets '+id);
 check(r.rootShift<=.1+1e-10,'bounded root');
 check(r.cost<=r.initialCost+1e-10,'objective');
 check(r.costTrace.every((v,i,a)=>!i||v<=a[i-1]+1e-12),'monotone');
 check(r.pose.index2L===pose.index2L,'digit preserved');
 check(!r.balanceVerified&&!r.collisionVerified&&!r.meshVerified,'verification boundary');
 for(const t of Object.values(r.residuals)){maxResidual=Math.max(maxResidual,t.positionM);check(t.positionM<.005,'position residual');}
 const changed=tasks.map(t=>({...t,target:t.limb==='arm'?m.add(t.target,[0,.07,.03]):t.target,endRotation:null,weight:t.limb==='leg'?5:1}));
 const b=ik.solve({targets:changed,pose,root,maxRootShift:.04,iterations:3,limbIterations:6});
 check(b.cost<=b.initialCost+1e-10,'shared objective');
 check(b.rootShift<=.04+1e-10,'shared root bound');
 const final=s.forward(b.pose,b.root);
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(final[j.id].position,final[j.parent].position))-m.len(j.offset))<1e-8,'length invariant');
 for(const n of b.limitScope){
  const q=b.pose[n],side=n.endsWith('L')?'L':'R';
  const p=n.startsWith('forearm')?project(side,'forearm',q):n.startsWith('hand')?project(side,'hand',q):body.constrain(n,q).q;
  check(same(q,p),'bounded channel '+n);
 }
 for(const t of changed){const end=(t.limb==='arm'?'hand':'foot')+t.side;check(Math.abs(m.len(m.sub(final[end].position,t.target))-b.residuals[t.limb+t.side].positionM)<1e-9,'honest global residual');}
 const far=ik.solve({targets:[{...tasks[0],target:[100,100,100]}],pose,root,shared:[],iterations:1,limbIterations:2});
 check(!far.allTargetsReached&&far.residuals[tasks[0].limb+tasks[0].side].positionM>1,'unreachable');
 assert.throws(()=>ik.solve({targets:[tasks[0],tasks[0]]}));checks++;
 assert.throws(()=>ik.solve({targets:tasks,shared:['index2L']}));checks++;
}
console.log('A03c full-body IK checks:',checks,'translated max residual m:',maxResidual);

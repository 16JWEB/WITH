import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {balanceMath,createBalanceEstimator} from './balance-estimator.mjs';
import {createWeightShift} from './weight-shift.mjs';
import {contactTransferMath,createContactRetargeter} from './retarget-contact.mjs';
function verifyTransfer(make){
 const m=make();let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  const y=i/100-1,p=[[.3,y,.4],[.7,y+.1,.6]],a=m.anchor(p,0);
  check(Math.abs(a.points[0][1])<1e-10,"floor");check(Math.abs(a.points[1][1]-.1)<1e-10,"geometry");
  const h=m.transition(a.points,"planted",[[9,9,9],[8,8,8]],0);check(h.phase==="held"&&JSON.stringify(h.lock)===JSON.stringify(a.points),"held");
  check(m.transition(h.lock,"missing",p,0).lock===null,"unknown");
  check(m.transition(h.lock,"released",p,0).lock===null,"released");
  check(Math.abs(m.transition(h.lock,"planted",p,1,{reset:true}).lock[0][1]-1)<1e-10,"reset");
 }
 const opts={tolerance:.005,rootShift:.1,maxRootShift:.12,penetrationBefore:0,penetrationAfter:0};
 check(m.gate({a:.001},{a:.004},opts),"within tolerance");
 check(!m.gate({a:.001},{a:.02},opts),"regression");
 check(!m.gate({a:.001},{a:.001},{...opts,rootShift:.13}),"root cap");
 return n;
}
let n=verifyTransfer(contactTransferMath);const m=ikMath(),check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),h=createHandControls(id),a=createLimbIK(d,s,m),ik=createConstrainedIK(d,s,a,b,h,m),project=(side,j,q)=>projectHandDelta(side,j,q,m,h),full=createFullBodyIK(d,s,ik,b,m,project);
 const joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?project(j.at(-1),j.startsWith('hand')?'hand':'forearm',q):b.constrain(j,q).q;
 const contact=createBodyContact(d,s,m,contactGeometry(),createContactTracker,joint),est=createBalanceEstimator(d,s,m,balanceMath()),weight=createWeightShift(d,s,full,b,est,m),r=createContactRetargeter({targetSkeleton:s,bodyContact:contact,weightShift:weight,m});
 const pose={index2L:[0,0,Math.sin(.15),Math.cos(.15)]};
 const f=r.step({time:0,pose,contacts:{footL:'planted',footR:'planted'},iterations:2,balance:false});
 check(f.phases.footL==='acquired'&&f.allContactsReached,'initial stance');
 const g=r.step({time:.05,pose,root:[.025,.015,.01],contacts:{footL:'planted',footR:'planted'},iterations:5,balance:true});
 check(g.phases.footL==='held'&&JSON.stringify(g.locks)===JSON.stringify(f.locks),'held');
 check(g.after.footL<=.005&&g.after.footR<=.005,'foot residual');
 check(g.rootShiftM<=.12+1e-9,'root cap');
 check(g.pose.index2L===pose.index2L,'fingers retained');
 const u=r.step({time:.1,pose,contacts:{footL:'released'},balance:false});
 check(u.phases.footL==='released'&&u.phases.footR==='unknown'&&Object.keys(u.locks).length===0,'release missing');
 const c=r.step({time:.15,pose,root:[.1,0,0],contacts:{footL:'planted'},balance:false});check(c.phases.footL==='acquired','new anchor');
 const cut=r.step({time:.2,pose,root:[.2,0,0],contacts:{footL:'planted'},cut:true,balance:false});check(cut.discontinuity&&cut.phases.footL==='acquired','cut resets');
 const hand=r.step({time:.25,pose,contacts:{palmL:'planted'},maxRootShift:.02,iterations:2,balance:true});
 check(hand.balanceResult===null&&hand.rootShiftM<=.02+1e-9,'non-foot budget');
 check(!hand.meshVerified&&!hand.sourceContactAccuracyVerified,'scope');
 console.log(id,'locked feet residual m:',g.after.footL,g.after.footR,'balance:',g.balanceResult);
}
console.log('A07d contact retarget assertions:',n);

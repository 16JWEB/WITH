import assert from 'node:assert/strict';
import {createContactTracker,createFootContactEngine} from './foot-contact.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
function verifyTracker(make){
 let count=0;const check=(v,msg)=>{if(!v)throw Error(msg);count++;};
 const t=make({enterSeconds:.05,releaseSeconds:.04}),s=(time,x=0,y=0,confidence=null,floorY=0)=>t.step({time,ankle:[x,.08+y,0],rotation:[0,0,0,1],sole:[[x,y,-.03],[x,y,.12]],confidence,floorY});
 check(s(0).phase==="airborne","first sample");
 check(s(.01).phase==="candidate","candidate");
 check(s(.07).phase==="planted","dwell");
 const locked=s(.09,.035);check(locked.locked&&locked.lock.ankle[0]===0,"lock resists drift");
 locked.lock.ankle[0]=99;check(s(.1,.04).lock.ankle[0]===0,"defensive lock copy");
 check(s(.12,.04,.1).phase==="releasing","release candidate");
 check(s(.14,.04,0).phase==="planted","release hysteresis");
 check(s(.16,.04,.1).phase==="releasing","release restart");
 check(!s(.21,.04,.1).locked,"release dwell");
 check(s(.5,0,0,1).discontinuity,"gap reset");
 check(s(.56,0,0,1).locked,"explicit contact");
 check(s(.57,0,0,.1).phase==="releasing","confidence release");
 check(!s(.63,0,0,.1).locked,"confidence exit");
 t.reset();check(s(0,0,0,1).phase==="candidate","reset permits seek");
 check(s(.06,0,0,1).locked,"relock");
 check(s(.07,0,.2,1,.2).discontinuity,"floor changes reset");
 let rejected=false;try{s(.07)}catch{rejected=true}check(rejected,"duplicate time rejected");
 for(const hz of [30,60,120]){
  t.reset();let r;for(let i=0;i<=Math.ceil(hz*.12);i++)r=s(i/hz,0,0,1);
  check(r.locked,"frame rate independent contact");
 }
 return count;
}
let n=verifyTracker(createContactTracker),maxSlip=0;
const m=ikMath(),check=(v,msg)=>{assert.ok(v,msg);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),body=createBodyControls(id),hand=createHandControls(id),a=createLimbIK(d,s,m),limb=createConstrainedIK(d,s,a,body,hand,m),full=createFullBodyIK(d,s,limb,body,m,(side,j,q)=>projectHandDelta(side,j,q,m,hand));
 const engine=createFootContactEngine(d,s,full,m,{enterSeconds:.04,releaseSeconds:.03});
 const confidence={L:1,R:1},pose={index2L:[0,0,.3,Math.sqrt(.91)]};
 let r=engine.step({time:0,pose,confidence});
 check(r.phase==='unsupported','dwell');
 r=engine.step({time:.05,pose,confidence});
 check(r.phase==='double-support','both feet locked');
 const drift=[.025,0,.018];
 r=engine.step({time:.08,pose,root:drift,confidence,maxRootShift:.07});
 check(r.phase==='double-support','drift remains planted');
 for(const side of ['L','R']){
  maxSlip=Math.max(maxSlip,r.diagnostics[side].horizontalSlipM);
  check(r.diagnostics[side].horizontalSlipM<.005,'slip reduced');
  check(r.diagnostics[side].floorPenetrationM<.005,'floor residual');
 }
 check(r.pose.index2L===pose.index2L,'preserve hand');
 check(!r.balanceVerified&&!r.meshVerified,'explicit scope');
 r=engine.step({time:.1,pose,confidence:{L:1,R:0}});
 check(r.contacts.R.phase==='releasing','right release');
 r=engine.step({time:.15,pose,confidence:{L:1,R:0}});
 check(r.phase==='single-support','single support');
 r=engine.step({time:.17,pose,root:[0,.2,0],confidence:{L:0,R:0}});
 r=engine.step({time:.22,pose,root:[0,.2,0],confidence:{L:0,R:0}});
 check(r.phase==='unsupported','airborne');
 engine.reset();check(engine.step({time:0,pose,confidence}).phase==='unsupported','reset');
}
console.log('A04a checks:',n,'max synthetic locked slip m:',maxSlip);

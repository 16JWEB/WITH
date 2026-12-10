import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {handGeometryMath} from './finger-solver.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {projectHandDelta} from './constrained-ik.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {capsuleOverlap,createBodyCollision} from './body-collision.mjs';
function verifyOverlap(overlap){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 // Independent analytic distance for parallel segments, same interval along X.
 const distance=(a,b,c,d)=>Math.hypot(a[1]-c[1],a[2]-c[2]);
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,sep=i/1000,a={a:[0,0,0],b:[1,0,0],radius:.15},b={a:[0,sep*Math.cos(t),sep*Math.sin(t)],b:[1,sep*Math.cos(t),sep*Math.sin(t)],radius:.1};
  const r=overlap(a,b,distance);
  check(Math.abs(r.gap-(sep-.25))<1e-10,"signed gap");
  check(Math.abs(r.penetration-Math.max(0,.25-sep))<1e-10,"penetration");
  check(Math.abs(overlap(b,a,distance).gap-r.gap)<1e-10,"symmetry");
 }
 return n;
}
const m=ikMath(),g=handGeometryMath();let n=verifyOverlap(capsuleOverlap);const check=(v,s)=>{assert.ok(v,s);n++;};
const a={a:[-1,0,0],b:[1,0,0],radius:.1},b={a:[0,-1,0],b:[0,1,0],radius:.2};
check(Math.abs(capsuleOverlap(a,b,g.segmentDistance).penetration-.3)<1e-9,'crossing capsules');
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),body=createBodyControls(id),hand=createHandControls(id),project=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?projectHandDelta(j.at(-1),j.startsWith('hand')?'hand':'forearm',q,m,hand):body.constrain(j,q).q;
 const contact=createBodyContact(d,s,m,contactGeometry(),createContactTracker,project),c=createBodyCollision(d,s,m,g,contact,project);
 const aa=(a,deg)=>[...a.map(v=>v*Math.sin(deg*Math.PI/360)),Math.cos(deg*Math.PI/360)];
 const pose={index2L:[0,0,.3,Math.sqrt(.91)],upperArmL:aa([0,0,1],130),upperArmR:aa([0,0,1],-130)};
 const before=c.diagnose({pose}),moved=c.diagnose({pose,root:[.3,1,-.2]});
 check(before.maxPenetration>0.002,'deliberate head/arm collision');
 check(before.capsules.length===(id==='usagi'?18:15),'capsules');
 check(before.checked+before.excludedPairs===before.capsules.length*(before.capsules.length-1)/2,'pair accounting');
 check(Math.abs(before.maxPenetration-moved.maxPenetration)<1e-9,'translation invariance');
 const samples=contact.sample({pose}),locks={footL:samples.footL.points,footR:samples.footR.points};
 const r=c.solve({pose,locks,active:['upperArmL','upperArmR','forearmL','forearmR'],iterations:8});
 check(r.after.energy<=r.before.energy+1e-10,'energy monotone');
 check(r.after.maxPenetration<=r.before.maxPenetration+1e-10,'max monotone');
 check(r.contactResiduals.footL<=.005&&r.contactResiduals.footR<=.005,'foot anchors');
 check(r.floorPenetrationM<=r.floorCap+1e-9,'floor cap');
 check(r.pose.index2L===pose.index2L,'digit retained');
 const final=s.forward(r.pose);
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(final[j.id].position,final[j.parent].position))-m.len(j.offset))<1e-8,'bone lengths');
 check(!r.meshVerified&&!r.continuousCollisionVerified&&!r.forceVerified,'scope');
 console.log(id,'collision energy before/after:',r.before.energy,r.after.energy,'max penetration m:',r.before.maxPenetration,r.after.maxPenetration);
}
console.log('A04f collision assertions:',n);

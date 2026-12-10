import assert from 'node:assert/strict';
import {createSecondaryHandCorrection,secondaryCorrectionAllowed,objectContactNonRegression,createObjectContactAudit,auditSampledInterval} from './secondary-hand-correction.mjs';
import {createObjectAttachment} from './object-attachment.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {createGripSolver,gripMath} from './grip-solver.mjs';
import {createInterHandAudit} from './inter-hand-audit.mjs';
function verifyCorrectionPolicy(check){
 for(let j=1;j<=360;j++){
  const d=j/1000,b={positionM:d,rotationDeg:10,primaryPositionM:0,primaryRotationDeg:0,footDriftM:0,floorPenetrationM:0,mutualPenetrationM:0},a={...b,positionM:d/2,rotationDeg:5};
  check(secondaryCorrectionAllowed(b,a),"improving candidate");
  check(!secondaryCorrectionAllowed(b,{...a,primaryPositionM:.001}),"primary guard");
  check(!secondaryCorrectionAllowed(b,{...a,footDriftM:.001}),"foot guard");
  check(!secondaryCorrectionAllowed(b,{...a,floorPenetrationM:.001}),"floor guard");
  check(!secondaryCorrectionAllowed(b,{...a,mutualPenetrationM:.001}),"mutual guard");
  check(!secondaryCorrectionAllowed(b,{...a,rotationDeg:11}),"orientation nonregression");
  check(!secondaryCorrectionAllowed(b,b),"no equal candidate");
 }
}
let n=0;const check=(v,msg)=>{assert.ok(v,msg);n++};
function verifyObjectGuard(check){
 for(let j=1;j<=360;j++){
  const x=j/10000,b={penetrations:{palm:0,thumb:x},gaps:{index:x,palm:x}},a={penetrations:{palm:0,thumb:x/2},gaps:{index:x/2,palm:x}};
  check(objectContactNonRegression(b,a),"safe improvement");
  check(!objectContactNonRegression(b,{...a,penetrations:{...a.penetrations,palm:x/10}}),"local penetration regression rejected");
  check(!objectContactNonRegression(b,{...a,gaps:{...a.gaps,palm:x*2}}),"contact loss rejected");
  check(objectContactNonRegression(b,b),"unchanged allowed");
  let rejected=false;try{objectContactNonRegression(b,{...a,gaps:{index:x}})}catch{rejected=true;}
  check(rejected,"missing evidence rejected");
 }
}
verifyCorrectionPolicy(check);
function verifyIntervalPolicy(check){
 for(let j=1;j<=360;j++){
  const steps=2*(1+j%16),cap=j/1000;
  const safe=auditSampledInterval({steps,sample:f=>cap*f,accept:x=>x<=cap});
  check(safe.withinSampledLimits&&safe.checked===steps,"safe interval");
  const hidden=auditSampledInterval({steps,sample:f=>4*f*(1-f)*cap,accept:x=>x<cap*.99});
  check(!hidden.withinSampledLimits&&hidden.firstRejectedFraction>0&&hidden.firstRejectedFraction<1,"interior violation");
  const end=auditSampledInterval({steps,sample:f=>f,accept:x=>x<1});
  check(!end.withinSampledLimits&&end.firstRejectedFraction===1,"endpoint checked");
  check(!safe.continuousCollisionVerified&&!hidden.continuousCollisionVerified,"discrete scope");
  let failed=false;try{auditSampledInterval({steps,sample:f=>f,accept:()=>null})}catch{failed=true}
  check(failed,"missing audit evidence rejected");
 }
}
verifyObjectGuard(check);
verifyIntervalPolicy(check);
const m=ikMath(),frames=createInteractionFrames(m),I=[0,0,0,1];
for(const id of ['male','female','usagi']){
 const def=createProfile(id),skeleton=createSkeleton(def),body=createBodyControls(id),hand=createHandControls(id);
 const ik=createConstrainedIK(def,skeleton,createLimbIK(def,skeleton,m),body,hand,m);
 const joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?projectHandDelta(j.at(-1),j.startsWith('hand')?'hand':'forearm',q,m,hand):body.constrain(j,q).q;
 const bodyContact=createBodyContact(def,skeleton,m,contactGeometry(),createContactTracker,joint);
 const geometry=handGeometryMath(),fingers=createFingerSolver(def,skeleton,hand,geometry);
 const interHand=createInterHandAudit({def,skeleton,fingers,controls:hand,geometry,m});
 const grip=createGripSolver(def,skeleton,hand,fingers,geometry,gripMath());
 const objectAudit=createObjectContactAudit({frames,interHand,geometry,grip,math:gripMath()});
 const attachmentEngine=createObjectAttachment({frames,skeleton});
 const engine=createSecondaryHandCorrection({attachmentEngine,frames,skeleton,ik,bodyContact,interHand,m,objectAudit});
 for(const side of ['L','R']){
  const secondarySide=side==='L'?'R':'L',pose={},root=[0,0,0],object={position:[0,1,.1],rotation:I},ready={status:'proxy-ready',graspReady:true};
  const graspResult={pose,root,reports:{L:ready,R:ready},allProxyGraspsReady:true,reach:{stanceWithinTolerance:true},mutual:{withinTolerance:true},objectFrame:object};
  const bound=attachmentEngine.start({objectId:id,object,side,secondarySide,pose,root,mode:'synthetic-preview',graspResult,requireObjectEvidence:true});
  const attachment=bound.attachment;
  check(bound.state==='preview-bound','synthetic dual fixture');
  const unchanged=engine.solve({attachment,pose,root});
  check(unchanged.attempts===0&&unchanged.pose===pose&&unchanged.secondaryWithinTolerance,'no redundant correction');
  // Disturb only secondary arm from its calibrated rest pose; primary target remains fixed.
  const disturbed={['upperArm'+secondarySide]:[0,0,Math.sin(.09),Math.cos(.09)]};
  const result=engine.solve({attachment,pose:disturbed,root,iterations:12});
  check(result.attempts===3,'bounded pole candidates');
  check(result.after.positionM<=result.before.positionM+1e-9&&result.after.rotationDeg<=result.before.rotationDeg+1e-7,'secondary nonregression');
  check(result.after.primaryPositionM<1e-9&&result.after.primaryRotationDeg<1e-7&&result.after.footDriftM<1e-9,'primary and feet protected');
  check(result.after.floorPenetrationM<=result.before.floorPenetrationM+1e-9&&result.after.mutualPenetrationM<=result.before.mutualPenetrationM+1e-9,'collision proxy nonregression');
  check(Object.keys(result.pose).every(j=>['upperArm','forearm','hand'].some(k=>j===k+secondarySide)),'ownership');
  check(!result.attachmentAuthorized&&!result.objectCollisionVerified&&!result.meshVerified,'scope');
  // Authored test capsule near the secondary wrist, not proof of a physical grasp.
  const wrist=skeleton.forward(pose,root)['hand'+secondarySide].position;
  const center=frames.compose(frames.inverse(object),{position:wrist,rotation:I}).position;
  const localCapsule={a:m.add(center,[0,0,-.03]),b:m.add(center,[0,0,.03]),radius:def.proportions.digit*.28};
  const contactDigits={L:['index','middle'],R:['index','middle']};
  const guarded=engine.solve({attachment,pose:disturbed,root,iterations:12,localCapsule,contactDigits});
  check(guarded.objectAudit.enabled&&guarded.objectAudit.before.checked===32,'all palm/digit proxies');
  check(Object.keys(guarded.objectAudit.after.gaps).length===6,'all requested contact samples');
  check(objectContactNonRegression(guarded.objectAudit.before,guarded.objectAudit.after),'per proxy nonregression');
  check(guarded.after.primaryPositionM<1e-9&&guarded.after.footDriftM<1e-9,'guarded primary and feet');
  check(!guarded.objectCollisionVerified&&!guarded.meshVerified,'discrete audit only');
  check(!result.objectAudit.enabled,'legacy optional audit scope');
  const path=engine.solve({attachment,pose:disturbed,root,iterations:12,pathSteps:8});
  check(path.pathAudit.enabled&&path.pathAudit.steps===8,'path requested');
  check(path.pathAudit.candidates.length>0,'actual FK path inspected');
  check(path.pathAudit.candidates.every(x=>x.checked<=8&&!x.continuousCollisionVerified),'bounded sampled evidence');
  check(path.after.primaryPositionM<1e-9&&path.after.footDriftM<1e-9,'path primary and feet');
  check(path.after.positionM<=path.before.positionM+1e-9,'path correction nonregression');
  check(!path.pathAudit.continuousCollisionVerified&&!path.attachmentAuthorized,'no continuous or physical claim');
  const guardedPath=engine.solve({attachment,pose:disturbed,root,iterations:12,pathSteps:8,localCapsule,contactDigits});
  check(objectContactNonRegression(guardedPath.objectAudit.before,guardedPath.objectAudit.after),'object guard retained');
  check(guardedPath.pathAudit.enabled,'guarded path policy enabled');
  console.log('A09d5 sampled path fixture',JSON.stringify({profile:id,side,accepted:path.accepted,afterMm:path.after.positionM*1000,path:path.pathAudit,objectGuardedAccepted:guardedPath.accepted,objectGuardedPath:guardedPath.pathAudit}));
  console.log('A09d4 object guard fixture',JSON.stringify({profile:id,side,accepted:guarded.accepted,rejected:guarded.objectAudit.rejectedCandidates,beforeMm:guarded.before.positionM*1000,afterMm:guarded.after.positionM*1000,overlapBeforeMm:guarded.objectAudit.before.maxPenetrationM*1000,overlapAfterMm:guarded.objectAudit.after.maxPenetrationM*1000,gapBeforeMm:guarded.objectAudit.before.maxGapM*1000,gapAfterMm:guarded.objectAudit.after.maxGapM*1000,withinTolerance:guarded.secondaryWithinTolerance}));
  console.log('A09d3 secondary fixture',JSON.stringify({profile:id,side,accepted:result.accepted,beforeMm:result.before.positionM*1000,afterMm:result.after.positionM*1000,beforeDeg:result.before.rotationDeg,afterDeg:result.after.rotationDeg,withinTolerance:result.secondaryWithinTolerance,primaryMm:result.after.primaryPositionM*1000,footMm:result.after.footDriftM*1000}));
 }
}
console.log('A09d3 policy and FK assertions:',n);

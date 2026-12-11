import {graspEvidenceMatches} from './grasp-evidence.mjs';
// A09d7: sampled dual-grasp contact evidence; no physical or continuous collision authorization.
export function evaluateMovingGrasp(metrics,{penetrationTolerance,gapTolerance,mutualTolerance=.001,positionTolerance=.005,rotationToleranceDeg=3}){
 const keys=["objectPenetrationM","selfPenetrationM","gapM","mutualPenetrationM","secondaryPositionM","secondaryRotationDeg"];
 if(!keys.every(k=>Number.isFinite(metrics[k])&&metrics[k]>=0)||![penetrationTolerance,gapTolerance,mutualTolerance,positionTolerance,rotationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0)||typeof metrics.palmFacing!=="boolean")throw Error("invalid moving grasp evidence");
 const limits=[penetrationTolerance,penetrationTolerance,gapTolerance,mutualTolerance,positionTolerance,rotationToleranceDeg];
 const failures=keys.filter((k,i)=>metrics[k]>limits[i]+1e-12);
 if(!metrics.palmFacing)failures.push("palmFacing");
 return {withinTolerance:failures.length===0,failures};
}
export function createMovingGraspAudit({def,attachmentEngine,objectAudit,frames,grip,fingers,interHand}){
 const I=[0,0,0,1],p=def.proportions;
 if(!Number.isFinite(p?.digit)||p.digit<=0)throw Error("invalid digit scale");
 function audit({attachment,localCapsule,contactDigits,frames:sequence,positionTolerance=.005,rotationToleranceDeg=3}={}){
  if(!attachment?.secondarySide||!Array.isArray(sequence)||sequence.length<2||sequence.length>600||sequence.some((x,i)=>!Number.isFinite(x?.time)||x.time<0||(i>0&&x.time<=sequence[i-1].time)||!x.pose||!Array.isArray(x.root)||x.root.length!==3||!x.root.every(Number.isFinite)))throw Error("invalid moving grasp sequence");
  if(attachment.graspEvidence&&!graspEvidenceMatches(attachment.graspEvidence,{capsule:localCapsule,contactDigits}))throw Error("moving grasp evidence mismatch");
  const limits={penetrationTolerance:p.digit*.02,gapTolerance:p.digit*.15,positionTolerance,rotationToleranceDeg};
  const samples=sequence.map(f=>{
   const attached=attachmentEngine.sample({attachment,pose:f.pose,root:f.root,positionTolerance,rotationToleranceDeg});
   const object=attached.object,contact=objectAudit.audit({object,localCapsule,contactDigits,pose:f.pose,root:f.root});
   const capsule={a:frames.compose(object,{position:localCapsule.a,rotation:I}).position,b:frames.compose(object,{position:localCapsule.b,rotation:I}).position,radius:localCapsule.radius};
   const palms=["L","R"].map(side=>grip.palm(side,f.pose,f.root,capsule));
   const self=["L","R"].map(side=>fingers.metrics(fingers.geometry(side,f.pose,f.root)).maxPenetration);
   const mutual=interHand.audit({pose:f.pose,root:f.root});
   const metrics={objectPenetrationM:contact.maxPenetrationM,selfPenetrationM:Math.max(...self),gapM:contact.maxGapM,mutualPenetrationM:mutual.maxPenetrationM,secondaryPositionM:attached.secondaryResidual.positionM,secondaryRotationDeg:attached.secondaryResidual.rotationDeg,palmFacing:palms.every(x=>x.normalAlignment!==null&&x.normalAlignment>=.7)};
   return {time:f.time,metrics,...evaluateMovingGrasp(metrics,limits),object,checkedObjectProxies:contact.checked,checkedMutualPairs:mutual.checked};
  });
  const firstFailure=samples.find(s=>!s.withinTolerance)??null;
  return {samples,shapeEvidenceMatched:!!attachment.graspEvidence,checked:samples.length,withinSampledTolerance:firstFailure===null,firstFailure,limits,attachmentAuthorized:false,physicalVerified:false,continuousCollisionVerified:false,meshVerified:false};
 }
 return {audit};
}

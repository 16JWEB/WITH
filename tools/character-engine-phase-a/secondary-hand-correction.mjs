// A09d5 uses the existing A06 shortest-arc quaternion interpolation.
import {motionInterpolation} from './motion-sampler.mjs';
// A09d3: guarded secondary-arm IK for synthetic preview; no physical authorization.
export function secondaryCorrectionAllowed(before,after,{positionEps=1e-9,rotationEps=1e-7}={}){
 const keys=["positionM","rotationDeg","primaryPositionM","primaryRotationDeg","footDriftM","floorPenetrationM","mutualPenetrationM"];
 if(!keys.every(k=>[before[k],after[k]].every(x=>Number.isFinite(x)&&x>=0))||![positionEps,rotationEps].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid correction metrics");
 return after.primaryPositionM<=positionEps&&after.primaryRotationDeg<=rotationEps&&after.footDriftM<=positionEps&&after.floorPenetrationM<=before.floorPenetrationM+positionEps&&after.mutualPenetrationM<=before.mutualPenetrationM+positionEps&&after.positionM<=before.positionM+positionEps&&after.rotationDeg<=before.rotationDeg+rotationEps&&(after.positionM<before.positionM-positionEps||after.rotationDeg<before.rotationDeg-rotationEps);
}
// A09d4: independent capsule audit for explicitly supplied object shape.
export function objectContactNonRegression(before,after,epsilon=1e-9){
 if(!Number.isFinite(epsilon)||epsilon<0)throw Error("invalid contact epsilon");
 for(const field of ["penetrations","gaps"]){
  const a=before?.[field],b=after?.[field];
  if(!a||!b||Object.keys(a).length===0||Object.keys(a).length!==Object.keys(b).length||Object.keys(a).some(k=>!Object.hasOwn(b,k)||![a[k],b[k]].every(x=>Number.isFinite(x)&&x>=0)))throw Error("incomplete object contact audit");
  if(Object.keys(a).some(k=>b[k]>a[k]+epsilon))return false;
 }
 return true;
}
export function createObjectContactAudit({frames,interHand,geometry,grip,math}){
 const I=[0,0,0,1],digits=["thumb","index","middle","ring","pinky"];
 function audit({object,localCapsule,pose={},root=[0,0,0],contactDigits}={}){
  const local=math.capsule(localCapsule);
  if(!contactDigits||!["L","R"].every(side=>Array.isArray(contactDigits[side])&&contactDigits[side].length&&new Set(contactDigits[side]).size===contactDigits[side].length&&contactDigits[side].every(d=>digits.includes(d))))throw Error("explicit contact digits required");
  const o={a:frames.compose(object,{position:local.a,rotation:I}).position,b:frames.compose(object,{position:local.b,rotation:I}).position,radius:local.radius};
  const penetrations={},gaps={};
  for(const side of ["L","R"]){
   const capsules=interHand.capsules(side,pose,root);
   for(const c of capsules)penetrations[side+":"+c.id]=Math.max(0,c.radius+o.radius-geometry.segmentDistance(c.a,c.b,o.a,o.b));
   const palm=grip.palm(side,pose,root,o);
   gaps[side+":palm"]=Math.abs(palm.surfaceGap);
   for(const d of contactDigits[side]){
    const c=capsules.find(c=>c.id===d+"3");
    if(!c)throw Error("missing distal proxy");
    gaps[side+":"+d]=Math.abs(math.gap(c.b,c.radius,o));
   }
  }
  if(!Object.values(penetrations).concat(Object.values(gaps)).every(Number.isFinite))throw Error("nonfinite audit");
  return {penetrations,gaps,checked:Object.keys(penetrations).length,maxPenetrationM:Math.max(...Object.values(penetrations)),maxGapM:Math.max(...Object.values(gaps)),meshVerified:false};
 }
 return {audit};
}
// Bounded sampled interval audit; not continuous collision detection.
export function auditSampledInterval({steps=8,sample,accept}={}){
 if(!Number.isInteger(steps)||steps<2||steps>64||typeof sample!=="function"||typeof accept!=="function")throw Error("invalid interval audit");
 let checked=0,firstRejectedFraction=null;
 for(let i=1;i<=steps;i++){
  const fraction=i/steps,value=sample(fraction);
  checked++;
  const allowed=accept(value);
  if(typeof allowed!=="boolean")throw Error("missing interval evidence");
  if(!allowed){firstRejectedFraction=fraction;break;}
 }
 return {withinSampledLimits:firstRejectedFraction===null,checked,steps,firstRejectedFraction,continuousCollisionVerified:false};
}
export function createSecondaryHandCorrection({attachmentEngine,frames,skeleton,ik,bodyContact,interHand,m,objectAudit=null}){
 const I={position:[0,0,0],rotation:[0,0,0,1]},interp=motionInterpolation();
 function solve({attachment,pose={},root=[0,0,0],floorY=0,iterations=12,positionTolerance=.005,rotationToleranceDeg=3,localCapsule=null,contactDigits=null,pathSteps=0}={}){
  if(!attachment?.secondarySide||!m.finite(root,3)||!Number.isFinite(floorY)||!Number.isInteger(iterations)||iterations<1||iterations>60||![positionTolerance,rotationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid secondary correction");
  if(!Number.isInteger(pathSteps)||pathSteps<0||pathSteps===1||pathSteps>64)throw Error("invalid path sample budget");
  if((localCapsule!==null)!==(contactDigits!==null)||(localCapsule!==null&&!objectAudit))throw Error("object audit requires shape, digits and implementation");
  const side=attachment.secondarySide,owned=new Set(["upperArm"+side,"forearm"+side,"hand"+side]),args={attachment,root,positionTolerance,rotationToleranceDeg};
  const initial=attachmentEngine.sample({...args,pose}),w=skeleton.forward(pose,root);
  const target=frames.compose(initial.object,frames.inverse(attachment.secondaryRelative));
  const baseContact=bodyContact.sample({pose,root,floorY});
  function metrics(q,sample){
   const contacts=bodyContact.sample({pose:q,root,floorY}),primary=frames.measure(sample.object,I,initial.object);
   const floorPenetrationM=Math.max(...Object.values(contacts).map(x=>x.penetration));
   const footDriftM=Math.max(...["footL","footR"].flatMap(k=>contacts[k].points.map((v,i)=>m.len(m.sub(v,baseContact[k].points[i])))));
   const mutual=interHand.audit({pose:q,root});
   return {...sample.secondaryResidual,primaryPositionM:primary.positionM,primaryRotationDeg:primary.rotationDeg,footDriftM,floorPenetrationM,mutualPenetrationM:mutual.maxPenetrationM};
  }
  const audit=(q,sample)=>localCapsule===null?null:objectAudit.audit({object:sample.object,localCapsule,pose:q,root,contactDigits});
  const before=metrics(pose,initial),objectBefore=audit(pose,initial);
  let best={pose,sample:initial,metrics:before,objectAudit:objectBefore},attempts=0,accepted=0,rejectedObject=0,pathChecks=[];
  if(!initial.agreement){
   const elbow=w["forearm"+side].position;
   for(const offset of [[0,0,.1],[0,-.1,0],[0,0,-.1]]){
    attempts++;
    const candidate=ik.solve({side,limb:"arm",target:target.position,endRotation:target.rotation,pole:m.add(elbow,offset),pose,root,iterations});
    // Copy only the explicitly owned secondary-arm joints.
    const q={...pose};
    for(const j of owned){if(candidate.pose[j]!==undefined)q[j]=candidate.pose[j];}
    const sample=attachmentEngine.sample({...args,pose:q}),v=metrics(q,sample);
    const objectAfter=audit(q,sample);
    if(objectAfter&&(!objectContactNonRegression(objectBefore,objectAfter)||!objectContactNonRegression(best.objectAudit,objectAfter))){rejectedObject++;continue;}
    if(secondaryCorrectionAllowed(best.metrics,v)&&v.floorPenetrationM<=before.floorPenetrationM+1e-9&&v.mutualPenetrationM<=before.mutualPenetrationM+1e-9){
     if(pathSteps){
      const path=auditSampledInterval({steps:pathSteps,sample:f=>{
       const mid={...pose};
       for(const j of owned)mid[j]=interp.slerp(pose[j]??I.rotation,q[j]??I.rotation,f);
       const sm=attachmentEngine.sample({...args,pose:mid});
       return {metrics:metrics(mid,sm),objectAudit:audit(mid,sm)};
      },accept:x=>x.metrics.primaryPositionM<=1e-9&&x.metrics.primaryRotationDeg<=1e-7&&x.metrics.footDriftM<=1e-9&&x.metrics.floorPenetrationM<=before.floorPenetrationM+1e-9&&x.metrics.mutualPenetrationM<=before.mutualPenetrationM+1e-9&&(!objectBefore||objectContactNonRegression(objectBefore,x.objectAudit))});
      pathChecks.push({candidate:attempts,...path});
      if(!path.withinSampledLimits)continue;
     }
     best={pose:q,sample,metrics:v,objectAudit:objectAfter};accepted++;
    }
   }
  }
  return {pose:best.pose,root:[...root],sample:best.sample,before,after:best.metrics,attempts,accepted,target,pathAudit:{enabled:pathSteps>0,steps:pathSteps,candidates:pathChecks,continuousCollisionVerified:false},objectAudit:{enabled:objectBefore!==null,before:objectBefore,after:best.objectAudit,rejectedCandidates:rejectedObject},secondaryWithinTolerance:best.sample.agreement,attachmentAuthorized:false,physicalVerified:false,objectCollisionVerified:false,meshVerified:false};
 }
 return {solve};
}

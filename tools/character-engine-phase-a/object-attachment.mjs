import {freezeGraspEvidence,graspEvidenceMatches} from './grasp-evidence.mjs';
// A09d1: single-hand rigid synthetic preview binding; never physical authorization.
// A09d2: explicit primary-hand ownership and secondary-hand agreement.
export function attachmentAgreement(positionM,rotationDeg,positionTolerance=.005,rotationToleranceDeg=3){
 if(![positionM,rotationDeg,positionTolerance,rotationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid attachment residual");
 return positionM<=positionTolerance&&rotationDeg<=rotationToleranceDeg;
}
export function createObjectAttachment({frames,skeleton}){
 const identity={position:[0,0,0],rotation:[0,0,0,1]};
 const copy=f=>({position:[...f.position],rotation:[...f.rotation]});
 const validSide=s=>s==="L"||s==="R";
 const validId=s=>typeof s==="string"&&s.trim().length>0;
 const freezeFrame=f=>Object.freeze({position:Object.freeze([...f.position]),rotation:Object.freeze([...f.rotation])});
 function start({objectId,object,side,pose={},root=[0,0,0],mode,graspResult,secondarySide=null,requireObjectEvidence=false}={}){
  if(!validId(objectId)||!validSide(side)||mode!=="synthetic-preview"||typeof requireObjectEvidence!=="boolean"||(secondarySide!==null&&(!validSide(secondarySide)||secondarySide===side)))throw Error("invalid attachment request");
  // Proxy readiness is not physical authorization. Only an explicit preview request may bind.
  const report=graspResult?.reports?.[side];
  if(!graspResult?.allProxyGraspsReady||report?.status!=="proxy-ready"||report.graspReady!==true||Object.keys(graspResult.reports).length!==(secondarySide?2:1)||(secondarySide&&(graspResult.reports[secondarySide]?.status!=="proxy-ready"||graspResult.reports[secondarySide]?.graspReady!==true||graspResult.mutual?.withinTolerance!==true))||graspResult.reach?.stanceWithinTolerance!==true||graspResult.mutual?.withinTolerance===false)
   return {state:"rejected",reason:"single-hand proxy gate unmet",attachment:null,attachmentAuthorized:false,physicalVerified:false};
  // Use the exact solved pose/root rather than a potentially unrelated caller pose.
  if(pose!==graspResult.pose||root!==graspResult.root)return {state:"rejected",reason:"pose/root must be the solved snapshot",attachment:null,attachmentAuthorized:false,physicalVerified:false};
  const hand=skeleton.forward(pose,root)["hand"+side],world=frames.compose(object,identity);
  if(requireObjectEvidence||graspResult.objectFrame){
   const evidence=graspResult.objectFrame;
   if(!evidence||!attachmentAgreement(...Object.values(frames.measure(world,identity,evidence)),1e-9,1e-7))
    return {state:"rejected",reason:"object frame evidence mismatch",attachment:null,attachmentAuthorized:false,physicalVerified:false};
  }
  let graspEvidence=null;
  if(graspResult.graspEvidence){
   const e=graspResult.graspEvidence;
   if(!object.capsule||!graspEvidenceMatches(e,{capsule:object.capsule,contactDigits:e.contactDigits}))return {state:"rejected",reason:"object shape evidence mismatch",attachment:null,attachmentAuthorized:false,physicalVerified:false};
   graspEvidence=freezeGraspEvidence(e.capsule,e.contactDigits);
  }
  const relative=frames.compose(frames.inverse(hand),world);
  const secondaryRelative=secondarySide?freezeFrame(frames.compose(frames.inverse(skeleton.forward(pose,root)["hand"+secondarySide]),world)):null;
  const attachment=Object.freeze({objectId,side,relative:freezeFrame(relative),secondarySide,secondaryRelative,mode,graspEvidence});
  return {state:"preview-bound",attachment,object:copy(world),attachmentAuthorized:false,physicalVerified:false};
 }
 function sample({attachment,pose={},root=[0,0,0],positionTolerance=.005,rotationToleranceDeg=3}={}){
  if(!attachment||attachment.mode!=="synthetic-preview"||!validId(attachment.objectId)||!validSide(attachment.side))throw Error("invalid preview attachment");
  const hand=skeleton.forward(pose,root)["hand"+attachment.side],object=frames.compose(hand,attachment.relative);
  const reconstructed=frames.compose(frames.inverse(hand),object);
  let secondaryResidual=null,agreement=true;
  if(attachment.secondarySide){
   if(!validSide(attachment.secondarySide)||attachment.secondarySide===attachment.side||!attachment.secondaryRelative)throw Error("invalid secondary attachment");
   const secondaryObject=frames.compose(skeleton.forward(pose,root)["hand"+attachment.secondarySide],attachment.secondaryRelative);
   secondaryResidual=frames.measure(secondaryObject,identity,object);
   agreement=attachmentAgreement(secondaryResidual.positionM,secondaryResidual.rotationDeg,positionTolerance,rotationToleranceDeg);
  }
  return {state:agreement?"preview-bound":"secondary-conflict",objectId:attachment.objectId,object:copy(object),relativeResidual:frames.measure(reconstructed,identity,attachment.relative),secondaryResidual,agreement,attachmentAuthorized:false,physicalVerified:false,collisionVerified:false};
 }
 function release(args){
  const s=sample(args);
  return {...s,state:"released",attachment:null,velocity:null,angularVelocity:null};
 }
 return {start,sample,release};
}

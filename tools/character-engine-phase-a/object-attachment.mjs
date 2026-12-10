// A09d1: single-hand rigid synthetic preview binding; never physical authorization.
export function createObjectAttachment({frames,skeleton}){
 const identity={position:[0,0,0],rotation:[0,0,0,1]};
 const copy=f=>({position:[...f.position],rotation:[...f.rotation]});
 const validSide=s=>s==="L"||s==="R";
 const validId=s=>typeof s==="string"&&s.trim().length>0;
 function start({objectId,object,side,pose={},root=[0,0,0],mode,graspResult}={}){
  if(!validId(objectId)||!validSide(side)||mode!=="synthetic-preview")throw Error("invalid attachment request");
  // Proxy readiness is not physical authorization. Only an explicit preview request may bind.
  const report=graspResult?.reports?.[side];
  if(!graspResult?.allProxyGraspsReady||report?.status!=="proxy-ready"||report.graspReady!==true||Object.keys(graspResult.reports).length!==1||graspResult.reach?.stanceWithinTolerance!==true||graspResult.mutual?.withinTolerance===false)
   return {state:"rejected",reason:"single-hand proxy gate unmet",attachment:null,attachmentAuthorized:false,physicalVerified:false};
  // Use the exact solved pose/root rather than a potentially unrelated caller pose.
  if(pose!==graspResult.pose||root!==graspResult.root)return {state:"rejected",reason:"pose/root must be the solved snapshot",attachment:null,attachmentAuthorized:false,physicalVerified:false};
  const hand=skeleton.forward(pose,root)["hand"+side],world=frames.compose(object,identity);
  const relative=frames.compose(frames.inverse(hand),world);
  const attachment=Object.freeze({objectId,side,relative:Object.freeze({position:Object.freeze([...relative.position]),rotation:Object.freeze([...relative.rotation])}),mode});
  return {state:"preview-bound",attachment,object:copy(world),attachmentAuthorized:false,physicalVerified:false};
 }
 function sample({attachment,pose={},root=[0,0,0]}={}){
  if(!attachment||attachment.mode!=="synthetic-preview"||!validId(attachment.objectId)||!validSide(attachment.side))throw Error("invalid preview attachment");
  const hand=skeleton.forward(pose,root)["hand"+attachment.side],object=frames.compose(hand,attachment.relative);
  const reconstructed=frames.compose(frames.inverse(hand),object);
  return {state:"preview-bound",objectId:attachment.objectId,object:copy(object),relativeResidual:frames.measure(reconstructed,identity,attachment.relative),attachmentAuthorized:false,physicalVerified:false,collisionVerified:false};
 }
 function release(args){
  const s=sample(args);
  return {...s,state:"released",attachment:null,velocity:null,angularVelocity:null};
 }
 return {start,sample,release};
}

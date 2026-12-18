import {bindArrest2Head,loadArrest2Head} from './arrest2-head-track.mjs?v=vroid-dance1';
// Animate the approved skinned VRoid asset in place; never swap its mesh or share PMX local axes.
import {bindHumanoidFirestarter} from './firestarter-motion.mjs?v=vroid-dance1';
import {decodeSharedDance,resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=vroid-dance1';
import {polishMasterPositions} from './arrest2-motion-polish.mjs?v=1';
import {ARREST2_SOURCE} from './arrest2-source-metadata.mjs?v=arrest-support-v004';
import {adminArrestV005Buffer} from './arrest2-knee-v005-admin.mjs?v=1';
import {arrest2HandCue,arrest2FingerAngles,turnArrest2PalmUp,arrest2PalmUpWeight,easeArrest2LeftArmOut,rollArrest2LeftWrist} from './arrest2-quick-fix.mjs?v=hands1821-roll2';

let arrestSource;
async function loadArrest(T){
 arrestSource??=fetch(new URL(ARREST2_SOURCE.asset,import.meta.url)).then(async r=>{
  if(!r.ok)throw Error('체포 공통 원본을 불러올 수 없습니다.');
  const clip=decodeSharedDance(adminArrestV005Buffer(await r.arrayBuffer(),'shared'));
  if(clip.fps!==ARREST2_SOURCE.fps||clip.count!==ARREST2_SOURCE.frames)throw Error('체포 시간축 불일치');
  const support=new Uint8Array(clip.count*3);
  for(const [side,ranges] of ARREST2_SOURCE.contact.entries())for(const [a,b] of ranges){
   for(let k=a;k<b;k++)support[k*3+side]=Math.max(support[k*3+side],Math.round(255*Math.min(1,(k-a+1)/4,(b-k)/4)));
  }
  return {...clip,cuts:ARREST2_SOURCE.cuts,support,positions:polishMasterPositions(T,clip.positions,clip.count)};
 }).catch(e=>{arrestSource=null;throw e;});
 return arrestSource;
}

// A curl uses each actual finger's bind direction and its own palm normal.
function bindHandCues(T,rig){
 const {mapping:m}=resolveDanceSkeleton(rig),names=['Thumb','Index','Middle','Ring','Pinky'];
 const pos=b=>b.getWorldPosition(new T.Vector3()),axisQ=new T.Quaternion();
 const sides=['L','R'].map(side=>{
  const wrist=m['hand'+side],along=pos(m['Middle1'+side]).sub(pos(wrist)).normalize();
  const across=pos(m['Index1'+side]).sub(pos(m['Pinky1'+side])).normalize();
  const inward=(side==='L'?across.clone().cross(along):along.clone().cross(across)).normalize();
  const elbow=m['lowerArm'+side];
  const bindNormal=inward.clone().applyQuaternion(wrist.getWorldQuaternion(new T.Quaternion()).invert());
  const digits=names.map(name=>[1,2,3].map((j,i)=>{
   const bone=m[name+j+side],next=m[name+(j+1)+side],prev=i?m[name+(j-1)+side]:wrist;
   const forward=next?pos(next).sub(pos(bone)):pos(bone).sub(pos(prev));
   const axis=forward.normalize().cross(inward).normalize().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
   return {bone,axis,rest:bone.quaternion.clone()};
  }));
  return {digits,wrist,elbow,bindNormal,upper:m['upperArm'+side]};
 });
 return seconds=>sides.forEach(({digits,wrist,elbow,bindNormal,upper},s)=>{
  if(arrest2PalmUpWeight(seconds))turnArrest2PalmUp(T,wrist,elbow,bindNormal,seconds);
  const cue=arrest2HandCue(seconds,s===0?'left':'right');if(!cue?.weight)return;
  if(cue.pose==='outwardShaka'){
   if(upper&&sides[1].upper)easeArrest2LeftArmOut(T,upper,elbow,wrist,pos(upper).sub(pos(sides[1].upper)),seconds);
   rollArrest2LeftWrist(T,wrist,elbow,seconds);
  }
  const angles=arrest2FingerAngles(cue.pose,cue.promise,cue.grip,{review:true,fromPose:cue.fromPose});
  digits.forEach((chain,i)=>chain.forEach(({bone,axis,rest},j)=>bone.quaternion.slerp(axisQ.setFromAxisAngle(axis,angles[i][j]).premultiply(rest),cue.weight).normalize()));
  rig.updateWorldMatrix(true,true);
 });
}
import {withApprenticeGroundBind} from './apprentice-ground-bind.mjs?v=1';
export async function bindApprenticeArrest(T,rig,floorRoot,{canPlay=()=>true,rootTravel=true}={}){
 const [clip,headTrack]=await Promise.all([loadArrest(T),loadArrest2Head()]);
 if(!canPlay())throw Error('재생 준비 중 취소');
 rig.updateWorldMatrix(true,true);
 const neck=rig.getObjectByName('J_Bip_C_Neck'),neckRest=neck.quaternion.clone();
 const head=bindArrest2Head(T,rig,headTrack);
 const cues=bindHandCues(T,rig),motion=withApprenticeGroundBind(rig,()=>bindHumanoidFirestarter(T,rig,clip,floorRoot,{rootTravel}));
 return {duration:motion.duration,upperBodyRevision:'vroid-source-hand-head1',apply(seconds){motion.apply(seconds);head(seconds);cues(seconds);},dispose(){neck.quaternion.copy(neckRest);motion.dispose();}};
}

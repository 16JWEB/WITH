import {bindDanceAttachments} from './dance-attachments.mjs?v=retarget-421';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {bindDanceFloor} from './dance-surface-constraints.mjs?v=retarget-421';
// One runtime entry point. World, inventory, shop, preview and formation supply
// the selected character's rig and a time from their existing audio clock.
import {SHARED_DANCE_MASTERS} from '../shared-dance-masters.mjs?v=neon-planted-389';
import {assertMeasuredDanceRigBinding} from '../dance-rig-calibration.mjs?v=common-dance-369';
import {ensureDanceRigProfile} from './dance-rig-profiles.mjs?v=retarget-421';
import {loadFirestarterMotion,bindSharedLandmarkPose} from './firestarter-motion.mjs?v=itsme-group-v2-435';
import {withApprenticeGroundBind} from '../apprentice-ground-bind.mjs?v=1';

export async function createDancePose(T,options){
 const {id,characterId,original,canPlay=()=>true}=options;
 if(!canPlay()||!original)throw Error('안무 재생 준비 중 취소');
 const itsme=/^itsme-v2-[A-E]$/.test(id)?await import('./itsme-v2-admin.mjs?v=itsme-group-v2-435'):/^itsme-[A-E]$/.test(id)?await import('./itsme-admin.mjs?v=itsme-group-v2-435'):null;
 const master=itsme?.tracks[id]??(Object.hasOwn(SHARED_DANCE_MASTERS,id)&&SHARED_DANCE_MASTERS[id]);
 if(!master)throw Error('등록되지 않은 공용 안무: '+id);
 const profile=ensureDanceRigProfile(T,characterId,original,options);
 assertMeasuredDanceRigBinding(profile,original);
 const attachments=profile.family==='compact'?null:bindDanceAttachments(T,original,resolveDanceSkeleton(original,profile.mapping).mapping);
 let pose;
 try{
 if(master.rules==='arrest2'){
  const {createArrest2Pose}=await import('./arrest2-world-admin.js?v=retarget-421');
  pose=await createArrest2Pose(T,{overheadReview:false,meshReview:false,...options,parent:options.parent??(profile.family==='compact'?original.parent:original.parent?.parent),canPlay});
 }else if(itsme||master.rules==='firestarter'){
  const clip=itsme?await itsme.motion(id):options.clip??await loadFirestarterMotion();
  if(!canPlay())throw Error('안무 재생 준비 중 취소');
  const bind=()=>bindSharedLandmarkPose(T,{...options,clip});
  pose=profile.contact.mode==='vroid-ground-bind'?withApprenticeGroundBind(original,bind):bind();
 }else{
  const {createDuetPose}=await import('./duet-motion-admin.mjs?v=retarget-421');
  pose=await createDuetPose(T,{...options,canPlay,neonPolish:options.neonPolish===true});
 }
 }catch(error){attachments?.dispose();throw error;}
 if(!canPlay()){pose.dispose();attachments?.dispose();throw Error('안무 재생 준비 중 취소');}
 if(attachments){
  const apply=pose.apply.bind(pose),dispose=pose.dispose.bind(pose);
  pose.apply=t=>{attachments.sync();apply(t);attachments.deform();};
  pose.dispose=()=>{try{dispose();}finally{attachments.dispose();}};
 }
 try{
  const bound=bindDanceFloor(T,pose,options,profile);
  return itsme?itsme.detail(T,bound,await itsme.motion(id),options,profile):bound;
 }
 catch(error){pose.dispose();throw error;}
}

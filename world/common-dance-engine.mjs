// One runtime entry point. World, inventory, shop, preview and formation supply
// the selected character's rig and a time from their existing audio clock.
import {SHARED_DANCE_MASTERS} from './shared-dance-masters.mjs?v=neon-planted-389';
import {assertMeasuredDanceRigBinding} from './dance-rig-calibration.mjs?v=common-dance-369';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {loadFirestarterMotion,bindSharedLandmarkPose} from './firestarter-motion.mjs?v=neon-opening-palms-396';
import {withApprenticeGroundBind} from './apprentice-ground-bind.mjs?v=1';

export async function createDancePose(T,options){
 const {id,characterId,original,canPlay=()=>true}=options;
 if(!canPlay()||!original)throw Error('안무 재생 준비 중 취소');
 const profile=requireDanceRigProfile(characterId),master=Object.hasOwn(SHARED_DANCE_MASTERS,id)&&SHARED_DANCE_MASTERS[id];
 if(!master)throw Error('등록되지 않은 공용 안무: '+id);
 assertMeasuredDanceRigBinding(profile,original);
 let pose;
 if(master.rules==='arrest2'){
  let review=false;
  if(options.adminEarlyPressureReview===true&&characterId==='felix'){
   const {canUseArrestEarlyPressureReview}=await import('./arrest-early-pressure-review-gate.mjs');
   review=canUseArrestEarlyPressureReview();
  }
  const {createArrest2Pose}=review?await import('./arrest2-early-pressure-preview.mjs?v=1'):await import('./arrest2-world-admin.js?v=neon-planted-389');
  pose=await createArrest2Pose(T,{overheadReview:false,meshReview:false,...options,parent:options.parent??(profile.family==='compact'?original.parent:original.parent?.parent),canPlay});
 }else if(master.rules==='firestarter'){
  const clip=options.clip??await loadFirestarterMotion();
  if(!canPlay())throw Error('안무 재생 준비 중 취소');
  const bind=()=>bindSharedLandmarkPose(T,{...options,clip});
  pose=profile.contact.mode==='vroid-ground-bind'?withApprenticeGroundBind(original,bind):bind();
 }else{
  const {createDuetPose}=await import('./duet-motion-admin.mjs?v=public-clones-neon-step-400');
  pose=await createDuetPose(T,{...options,canPlay,neonPolish:options.neonPolish===true});
 }
 if(!canPlay()){pose.dispose();throw Error('안무 재생 준비 중 취소');}
 return pose;
}

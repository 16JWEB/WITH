// JUNI only: same named 67-bone recovery stream, with clearance measured
// on the actual JUNI skinned surface (legacy floor metadata is not geometry proof).
import {createBakedPlayback} from './human-recovery-baked-admin.js';
import {createPalmTurnCandidate} from './juni-palm-turn-admin.js';
import {createSourcePoseRepair} from './juni-firestarter-source-pose-admin.js';
export function createJuniRecovery(T,target,clip){
 const raw=createBakedPlayback(T,target,clip),candidate=createPalmTurnCandidate(T,target,raw),source=createSourcePoseRepair(T,target);
 // A local, opt-in authored repair of the observed 7.90s discontinuity.
 // Preserve both endpoint poses and all other bone rotations; no original-source claim.
 const start=7.80,end=8.00,hand=target.rig.bones.handL;
 candidate.apply(start);const left=hand.quaternion.clone();
 candidate.apply(end);const right=hand.quaternion.clone();
 // Deterministic, centered low-pass on root and lower body only. This is a
 // separate profile candidate; no global playback-rate change, no frame history.
 const lower=[target.group,...['root','pelvis','thighL','thighTwistL','shinL','shinTwistL','footL','toeL','thighR','thighTwistR','shinR','shinTwistR','footR','toeR'].map(n=>target.rig.bones[n])];
 const snapshot=()=>lower.map(n=>({p:n.position.clone(),q:n.quaternion.clone()}));
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function filteredProfilePose(t){
  const w=smooth((t-205/30)/.15)*smooth((335/30-t)/.15);
  if(w<=0)return candidate.apply(t,true);
  // 11 samples, centered +/- 5 source frames. Average quaternions in
  // hemisphere order via slerp, keeping limb lengths and bounded rotations.
  let mean=null,total=0;
  for(let k=-5;k<=5;k++){
   candidate.apply(t+k/30,true);const sample=snapshot(),weight=6-Math.abs(k);
   if(!mean)mean=sample;else for(let j=0;j<mean.length;j++){
    mean[j].p.lerp(sample[j].p,weight/(total+weight));
    mean[j].q.slerp(sample[j].q,weight/(total+weight)).normalize();
   }
   total+=weight;
  }
  const state=candidate.apply(t,true);
  for(let j=0;j<lower.length;j++){lower[j].position.lerp(mean[j].p,w);lower[j].quaternion.slerp(mean[j].q,w).normalize();}
  target.group.updateMatrixWorld(true);target.rig.skeleton.update();
  state.profileFilter=w;
  const heading=n=>{const a=new T.Vector3(0,0,1).applyQuaternion(n.getWorldQuaternion(new T.Quaternion()));return Math.atan2(a.x,a.z)*180/Math.PI;};
  state.pelvisYaw=heading(target.rig.bones.pelvis);state.chestYaw=heading(target.rig.bones.upperChest);state.headYaw=heading(target.rig.bones.head);
  return state;
 }
 // R3 CI: worst left-foot step at frame 334 (0.32866m).
 // Bridge the actual filtered pose to the exact untouched endpoint over
 // the final 13 source intervals rather than letting the correction snap
 // back during the last few frames. Deterministic random access.
 const exitStart=322/30,exitEnd=335/30;
 filteredProfilePose(exitStart);const exitA=snapshot();
 candidate.apply(exitEnd,true);const exitB=snapshot();
 function profilePose(t){
  if(t<=exitStart||t>=exitEnd)return filteredProfilePose(t);
  const state=candidate.apply(t,true),u=(t-exitStart)/(exitEnd-exitStart);
  for(let j=0;j<lower.length;j++){
   lower[j].position.copy(exitA[j].p).lerp(exitB[j].p,u);
   lower[j].quaternion.copy(exitA[j].q).slerp(exitB[j].q,u).normalize();
  }
  target.group.updateMatrixWorld(true);target.rig.skeleton.update();
  const heading=n=>{const a=new T.Vector3(0,0,1).applyQuaternion(n.getWorldQuaternion(new T.Quaternion()));return Math.atan2(a.x,a.z)*180/Math.PI;};
  state.pelvisYaw=heading(target.rig.bones.pelvis);state.chestYaw=heading(target.rig.bones.upperChest);state.headYaw=heading(target.rig.bones.head);
  state.profileExitBridge=true;return state;
 }
 const mesh=target.mesh,p=mesh.geometry.attributes.position,v=new T.Vector3();
 function apply(t,mode='recovery'){
  const sourceMode=mode==='sourcepose',profile=mode==='profileturn'||sourceMode,corrected=mode==='wristturn'||profile;
  const state=profile?profilePose(t):mode==='palmturn'||corrected?candidate.apply(t,false):raw.apply(t);
  if(corrected&&t>start&&t<end){
   const u=(t-start)/(end-start);
   hand.quaternion.copy(left).slerp(right,u).normalize();
   target.group.updateMatrixWorld(true);target.rig.skeleton.update();
   state.phase+=' · 왼손목 연결 보정';state.wristRepair=true;
  }
  if(sourceMode){Object.assign(state,source.apply(t));if(state.sourceWeight>0)state.phase+=' · 실사 방향 보정 R3';}
  let low=Infinity;
  for(let i=0;i<p.count;i++){
   mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(mesh.matrixWorld);
   if(!Number.isFinite(v.x+v.y+v.z))throw Error('Nonfinite JUNI surface');
   low=Math.min(low,v.y);
  }
  const extra=Math.max(0,-low);
  if(extra>0){target.group.position.y+=extra;target.group.updateMatrixWorld(true);target.rig.skeleton.update();}
  return {...state,lift:state.lift+extra,juniClearance:extra,low:low+extra};
 }
 return {apply};
}

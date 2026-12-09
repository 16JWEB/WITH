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
 const mesh=target.mesh,p=mesh.geometry.attributes.position,v=new T.Vector3();
 function apply(t,mode='recovery'){
  const sourceMode=mode==='sourcepose',profile=mode==='profileturn'||sourceMode,corrected=mode==='wristturn'||profile;
  const state=mode==='palmturn'||corrected?candidate.apply(t,profile):raw.apply(t);
  if(corrected&&t>start&&t<end){
   const u=(t-start)/(end-start);
   hand.quaternion.copy(left).slerp(right,u).normalize();
   target.group.updateMatrixWorld(true);target.rig.skeleton.update();
   state.phase+=' · 왼손목 연결 보정';state.wristRepair=true;
  }
  if(sourceMode){Object.assign(state,source.apply(t));if(state.sourceWeight>0)state.phase+=' · 실사 초반 방향 보정 R1';}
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

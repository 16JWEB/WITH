// JUNI only: same named 67-bone recovery stream, with clearance measured
// on the actual JUNI skinned surface (legacy floor metadata is not geometry proof).
import {createBakedPlayback} from './human-recovery-baked-admin.js';
import {createPalmTurnCandidate} from './juni-palm-turn-admin.js';
export function createJuniRecovery(T,target,clip){
 const raw=createBakedPlayback(T,target,clip),candidate=createPalmTurnCandidate(T,target,raw);
 const mesh=target.mesh,p=mesh.geometry.attributes.position,v=new T.Vector3();
 function apply(t,mode='recovery'){
  const state=mode==='palmturn'?candidate.apply(t):raw.apply(t);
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

import assert from 'node:assert/strict';
import * as T from 'three';
import {createConnectedShell} from '../world/human-shell-connected-v1-admin.js';
import {aimFixedBone,fixedBoneCandidates} from '../world/human-dance-fixed-limb-depth-v2-admin.mjs';
// Screen-space candidates, 350-353 inclusive. Mirrored anatomical laterality unverified.
const P=[[[251.95,213.07],[201.27,272.4],[254.57,307.85],[346.98,204.79],[399.15,258.88],[358.5,303.7],[276.76,348.34],[247.99,468.72],[208.36,574.75],[339.09,347.91],[367.28,464.17],[398.53,568.19]],[[254.707,215.337],[202.558,276.423],[254.453,306.925],[346.41,205.233],[400.42,258.96],[367.055,307.965],[283.449,354.194],[244.542,474.704],[211.568,577.763],[339.167,350.603],[371.153,471.956],[401.944,565.073]],[[251.943,216.958],[200.826,276.823],[257.37,309.035],[346.738,206.816],[399.739,259.618],[364.698,310.497],[277.733,353.552],[246.105,472.693],[209.935,571.357],[334.688,350.801],[370.218,475.62],[406.528,573.384]],[[254.619,221.431],[199.242,277.634],[258.61,311.737],[346.761,208.5],[400.814,259.856],[366.529,313.639],[279.237,355.097],[242.248,477.727],[211.099,583.882],[336.609,356.23],[367.692,478.868],[400.965,579.102]]];
const plan=[['upperArmL','forearmL',0,1],['forearmL','handL',1,2],['upperArmR','forearmR',3,4],['forearmR','handR',4,5],['thighL','shinL',6,7],['shinL','footL',7,8],['thighR','shinR',9,10],['shinR','footR',10,11]];
const t=createConnectedShell(T).character(),r=t.rig,b=r.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
try{
 assert.equal(r.skeleton.bones.length,67);assert.equal(t.mesh.skeleton,r.skeleton);
 t.group.updateMatrixWorld(true);
 const rest=r.skeleton.bones.map(x=>[x,x.position.clone(),x.scale.clone(),x.quaternion.clone()]);
 const axes=plan.map(([n,c])=>b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())).applyQuaternion(b[n].getWorldQuaternion(Q()).invert()));
 const lengths=axes.map(x=>x.length());
 // One scale for whole trial. Not calibrated. Deliberately retain nonzero depth.
 const scale=1.08*Math.max(...P.flatMap(p=>plan.map(([, ,a,c],i)=>Math.hypot(p[c][0]-p[a][0],p[c][1]-p[a][1])/lengths[i])));
 let previous=null,maxStep=0,maxLengthError=0,verticesChecked=0;
 for(let s=0;s<=12;s++){
  const k=Math.min(2,Math.floor(s/4)),u=s/4-k;
  const p=P[k].map((v,j)=>v.map((x,h)=>x+(P[k+1][j][h]-x)*u));
  for(const [i,[n,c,a,d]] of plan.entries()){
   const candidates=fixedBoneCandidates(p[d][0]-p[a][0],p[d][1]-p[a][1],scale,lengths[i]);
   assert.equal(candidates.status,'depth_ambiguous');
   // Positive-z hypothesis for mechanical test only; not measured 3D motion.
   aimFixedBone(T,b[n],axes[i],b[n].parent.getWorldQuaternion(Q()),candidates.vectors.at(-1));t.group.updateMatrixWorld(true);
  }
  r.skeleton.update();
  for(const [x,p0,sc,q0] of rest){assert(x.position.equals(p0));assert(x.scale.equals(sc));if(!plan.some(([n])=>n===x.name))assert(x.quaternion.equals(q0));}
  for(const [i,[n,c]] of plan.entries())maxLengthError=Math.max(maxLengthError,Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i]));
  const now=plan.map(([n])=>b[n].quaternion.clone());
  if(previous)maxStep=Math.max(maxStep,...now.map((q,i)=>q.angleTo(previous[i])));
  previous=now;
  const pos=t.mesh.geometry.attributes.position,v=V();
  for(let i=0;i<pos.count;i++){t.mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i));assert(Number.isFinite(v.x+v.y+v.z));verticesChecked++;}
 }
 assert(maxLengthError<1e-6);assert(maxStep<Math.PI/4);
 console.log(JSON.stringify({status:'mechanical_trial_not_choreography',bones:67,sourceFrames:4,samples:13,sampleRate:120,seconds:.1,limbDirections:8,maxLengthError,maxStepDegrees:maxStep*180/Math.PI,verticesChecked,scale,limits:'Uncalibrated positive depth hypothesis; no wrist/palm/finger/foot rotation animation or root motion; no browser or source accuracy validation'}));
}finally{t.dispose();}

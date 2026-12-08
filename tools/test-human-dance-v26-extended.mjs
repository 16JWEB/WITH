import assert from 'node:assert/strict';
import * as T from 'three';
import {createConnectedShell} from '../world/human-shell-connected-v1-admin.js';
import {aimFixedBone,fixedBoneCandidates} from '../world/human-dance-fixed-limb-depth-v2-admin.mjs';
// 350 prior AI control + seven approximate, manually reviewed screen-space anchors.
// 350..378 every four frames. Intervening positions are interpolated, NOT observations.
const P=[[[251.95,213.07],[201.27,272.4],[254.57,307.85],[346.98,204.79],[399.15,258.88],[358.5,303.7],[276.76,348.34],[247.99,468.72],[208.36,574.75],[339.09,347.91],[367.28,464.17],[398.53,568.19]],
[[253.33,218.77],[201.33,285.47],[266.67,308.15],[368,213.44],[397.33,258.79],[358.67,317.49],[268,348.17],[248,460.22],[198.67,601.63],[336,350.84],[362.67,456.22],[396,596.29]],
[[260,217.44],[210.67,268.13],[260,313.49],[366.67,218.77],[384,266.8],[361.33,312.15],[266.67,352.17],[248,442.88],[194.67,566.94],[333.33,346.83],[372,441.55],[410.67,582.95]],
[[260,230.78],[240,286.81],[257.33,344.17],[336,226.78],[341.33,272.13],[329.33,334.83],[264,360.17],[242.67,462.89],[189.33,582.95],[330.67,358.84],[366.67,452.22],[366.67,586.95]],
[[258.67,240.12],[232,298.81],[257.33,345.5],[336,237.45],[340,284.14],[333.33,328.16],[261.33,372.18],[241.33,465.56],[194.67,605.63],[321.33,368.18],[364,454.89],[368,588.29]],
[[241.33,236.11],[194.67,280.14],[244,322.82],[348,238.78],[370.67,289.47],[338.67,328.16],[256,366.84],[237.33,456.22],[196,605.63],[324,364.18],[368,462.89],[370.67,594.96]],
[[230.67,245.45],[188,297.48],[244,332.16],[354.67,245.45],[384,297.48],[336,346.83],[258.67,377.52],[244,477.57],[194.67,622.97],[329.33,376.18],[361.33,470.9],[368,604.29]],
[[240,241.45],[190.67,292.14],[244,329.49],[345.33,244.12],[373.33,294.81],[336,349.5],[257.33,378.85],[246.67,478.9],[198.67,620.3],[329.33,377.52],[362.67,472.23],[369.33,604.29]]];
const plan=[['upperArmL','forearmL',0,1],['forearmL','handL',1,2],['upperArmR','forearmR',3,4],['forearmR','handR',4,5],['thighL','shinL',6,7],['shinL','footL',7,8],['thighR','shinR',9,10],['shinR','footR',10,11]];
const t=createConnectedShell(T).character(),r=t.rig,b=r.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
try {
 assert.equal(r.skeleton.bones.length,67);assert.equal(t.mesh.skeleton,r.skeleton);
 t.group.updateMatrixWorld(true);
 const rest=r.skeleton.bones.map(x=>[x,x.position.clone(),x.scale.clone(),x.quaternion.clone()]);
 const axes=plan.map(([n,c])=>b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())).applyQuaternion(b[n].getWorldQuaternion(Q()).invert()));
 const lengths=axes.map(x=>x.length());
 const scale=1.08*Math.max(...P.flatMap(p=>plan.map(([, ,a,c],i)=>Math.hypot(p[c][0]-p[a][0],p[c][1]-p[a][1])/lengths[i])));
 // Signed depth is unknown. Positive branch is an explicit mechanical hypothesis only.
 let previous=null,maxStep=0,maxLengthError=0,verticesChecked=0;
 for(let s=0;s<=112;s++){
  const k=Math.min(6,Math.floor(s/16)),u=s/16-k;
  const p=P[k].map((v,j)=>v.map((x,h)=>x+(P[k+1][j][h]-x)*u));
  for(const [i,[n,c,a,d]] of plan.entries()){
   const cs=fixedBoneCandidates(p[d][0]-p[a][0],p[d][1]-p[a][1],scale,lengths[i]);assert(cs.vectors.length);
   aimFixedBone(T,b[n],axes[i],b[n].parent.getWorldQuaternion(Q()),cs.vectors.at(-1));t.group.updateMatrixWorld(true);
  }
  r.skeleton.update();
  for(const [x,p0,sc,q0] of rest){assert(x.position.equals(p0));assert(x.scale.equals(sc));if(!plan.some(([n])=>n===x.name))assert(x.quaternion.equals(q0));}
  for(const [i,[n,c]] of plan.entries())maxLengthError=Math.max(maxLengthError,Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i]));
  const now=plan.map(([n])=>b[n].quaternion.clone());if(previous)maxStep=Math.max(maxStep,...now.map((q,i)=>q.angleTo(previous[i])));previous=now;
  const pos=t.mesh.geometry.attributes.position,v=V();for(let i=0;i<pos.count;i++){t.mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i));assert(Number.isFinite(v.x+v.y+v.z));verticesChecked++;}
 }
 assert(maxLengthError<1e-6);assert(maxStep<Math.PI/4);
 console.log(JSON.stringify({status:'mechanical_trial_not_choreography',bones:67,sourceAnchors:8,sourceRange:[350,378],samples:113,sampleRate:120,seconds:28/30,limbDirections:8,maxLengthError,maxStepDegrees:maxStep*180/Math.PI,verticesChecked,scale,limitations:'Interpolated approximate anchors; positive depth hypothesis; no physical laterality, finger/foot/wrist rotation, upper body rotation, root motion, contact, browser or source accuracy validation'}));
}finally{t.dispose();}

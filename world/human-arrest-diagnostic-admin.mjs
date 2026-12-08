// Admin-only diagnostic: eight previously committed approximate source anchors.
import {createConnectedShell} from './human-shell-connected-v1-admin.js';
import {aimFixedBone,fixedBoneCandidates} from './human-dance-fixed-limb-depth-v2-admin.mjs';
const P=[[[251.95,213.07],[201.27,272.4],[254.57,307.85],[346.98,204.79],[399.15,258.88],[358.5,303.7],[276.76,348.34],[247.99,468.72],[208.36,574.75],[339.09,347.91],[367.28,464.17],[398.53,568.19]],[[253.33,218.77],[201.33,285.47],[266.67,308.15],[368,213.44],[397.33,258.79],[358.67,317.49],[268,348.17],[248,460.22],[198.67,601.63],[336,350.84],[362.67,456.22],[396,596.29]],[[260,217.44],[210.67,268.13],[260,313.49],[366.67,218.77],[384,266.8],[361.33,312.15],[266.67,352.17],[248,442.88],[194.67,566.94],[333.33,346.83],[372,441.55],[410.67,582.95]],[[260,230.78],[240,286.81],[257.33,344.17],[336,226.78],[341.33,272.13],[329.33,334.83],[264,360.17],[242.67,462.89],[189.33,582.95],[330.67,358.84],[366.67,452.22],[366.67,586.95]],[[258.67,240.12],[232,298.81],[257.33,345.5],[336,237.45],[340,284.14],[333.33,328.16],[261.33,372.18],[241.33,465.56],[194.67,605.63],[321.33,368.18],[364,454.89],[368,588.29]],[[241.33,236.11],[194.67,280.14],[244,322.82],[348,238.78],[370.67,289.47],[338.67,328.16],[256,366.84],[237.33,456.22],[196,605.63],[324,364.18],[368,462.89],[370.67,594.96]],[[230.67,245.45],[188,297.48],[244,332.16],[354.67,245.45],[384,297.48],[336,346.83],[258.67,377.52],[244,477.57],[194.67,622.97],[329.33,376.18],[361.33,470.9],[368,604.29]],[[240,241.45],[190.67,292.14],[244,329.49],[345.33,244.12],[373.33,294.81],[336,349.5],[257.33,378.85],[246.67,478.9],[198.67,620.3],[329.33,377.52],[362.67,472.23],[369.33,604.29]]];
const plan=[['upperArmL','forearmL',0,1],['forearmL','handL',1,2],['upperArmR','forearmR',3,4],['forearmR','handR',4,5],['thighL','shinL',6,7],['shinL','footL',7,8],['thighR','shinR',9,10],['shinR','footR',10,11]];
export function createArrestDiagnostic(T){
 const target=createConnectedShell(T).character(),r=target.rig,b=r.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 target.group.updateMatrixWorld(true);
 if(r.skeleton.bones.length!==67||target.mesh.skeleton!==r.skeleton)throw Error('67-bone rig mismatch');
 const rest=r.skeleton.bones.map(n=>({n,p:n.position.clone(),s:n.scale.clone(),q:n.quaternion.clone()}));
 const axes=plan.map(([n,c])=>b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())).applyQuaternion(b[n].getWorldQuaternion(Q()).invert()));
 const lengths=axes.map(a=>a.length());
 const scale=1.08*Math.max(...P.flatMap(p=>plan.map(([, ,a,c],i)=>Math.hypot(p[c][0]-p[a][0],p[c][1]-p[a][1])/lengths[i])));
 function apply(f){
  if(!Number.isFinite(f)||f<350||f>378)throw Error('outside diagnostic interval');
  const k=Math.min(6,Math.floor((f-350)/4)),u=(f-350)/4-k,p=P[k].map((v,j)=>v.map((x,h)=>x+(P[k+1][j][h]-x)*u));
  for(const {n,q} of rest)n.quaternion.copy(q);
  target.group.position.set(0,0,0);target.group.updateMatrixWorld(true);
  for(const [i,[n,c,a,d]] of plan.entries()){
   const cs=fixedBoneCandidates(p[d][0]-p[a][0],p[d][1]-p[a][1],scale,lengths[i]);
   if(!cs.vectors.length)throw Error('inconsistent projected limb');
   aimFixedBone(T,b[n],axes[i],b[n].parent.getWorldQuaternion(Q()),cs.vectors.at(-1));target.group.updateMatrixWorld(true);
  }
  r.skeleton.update();
  const lengthError=Math.max(...plan.map(([n,c],i)=>Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i])));
  if(rest.some(({n,p,s})=>!n.position.equals(p)||!n.scale.equals(s)))throw Error('rest offsets changed');
  return {frame:f,lengthError,anchor:Number.isInteger((f-350)/4),activeHands:0,activeFeet:0};
 }
 return {target,segments:[[350,378]],apply,dispose:target.dispose};
}

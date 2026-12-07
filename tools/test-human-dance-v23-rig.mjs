import assert from 'node:assert/strict';
import * as T from 'three';
import {createConnectedShell} from '../world/human-shell-connected-v1-admin.js';
import {aimFixedBone,fixedBoneCandidates} from '../world/human-dance-fixed-limb-depth-v2-admin.mjs';
// Frame 350 model-world vector estimates, rounded; physical sides, depth and twist unverified.
// This is a single-pose integration test, not an approved dance.
const source={
 L:{limbs:[[.09799,.1501,.01244],[-.09469,.1341,-.12352],[.03376,.41915,-.06488],[.11421,.30116,.13431]],
 thumb:[[-.02407,-.01958,-.00707],[-.02636,-.00726,-.01694],[-.01968,-.00004,-.0134]],index:[[-.0222,-.00992,-.00717],[-.02425,-.00109,.01089],[-.01701,-.00001,.00645]],middle:[[-.03116,-.00864,-.00924],[-.02288,.00148,.00581],[-.02052,-.00362,.01683]],ring:[[-.02913,-.00439,-.00024],[-.01876,-.00084,.00446],[-.01628,-.00165,.00962]],pinky:[[-.01697,.00096,.00069],[-.01077,-.00331,-.00131],[-.00464,-.00053,-.00371]]},
 R:{limbs:[[-.10173,.19151,.02829],[.13508,.11536,-.09829],[-.05312,.39247,-.01022],[-.08963,.34726,.1116]],
 thumb:[[.02557,.00146,-.00049],[.0206,-.00234,-.01468],[.01919,.0017,-.01109]],index:[[.02558,.00166,-.00324],[.02225,.0014,.01023],[.01919,-.00086,.0064]],middle:[[.03442,.0029,-.00535],[.02287,-.00415,.00583],[.02299,.00574,.01587]],ring:[[.02678,.00224,-.00087],[.02232,.0029,.00243],[.02123,.00422,.0143]],pinky:[[.01806,.00305,.00015],[.01856,.00312,.00346],[.00909,-.00412,.00102]]}};
const target=createConnectedShell(T).character(),rig=target.rig,bs=rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
try{
 assert.equal(rig.skeleton.bones.length,67);assert.equal(target.mesh.skeleton,rig.skeleton);
 const rest=Object.fromEntries(rig.skeleton.bones.map(b=>[b.name,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}]));
 target.group.updateMatrixWorld(true);
 const plan=[];
 for(const s of ['L','R']){
  for(const [i,[a,c]] of [['upperArm','forearm'],['forearm','hand'],['thigh','shin'],['shin','foot']].entries())plan.push([a+s,c+s,source[s].limbs[i]]);
  for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++)plan.push([f+k+s,k<3?f+(k+1)+s:null,source[s][f][k-1]]);
 }
 const localAxes=new Map(),lengths=new Map();
 for(const [name,child] of plan){
  const b=bs[name];assert(b,name);
  // Distal tips have no child bone: use proximal rest axis as a clearly labeled proxy.
  const axis=child?bs[child].getWorldPosition(V()).sub(b.getWorldPosition(V())).applyQuaternion(b.getWorldQuaternion(Q()).invert()):b.position.clone();
  assert(axis.length()>1e-5,name);localAxes.set(name,axis);if(child)lengths.set(name,b.getWorldPosition(V()).distanceTo(bs[child].getWorldPosition(V())));
 }
 let maxAngle=0,maxLenErr=0;
 for(const [name,child,[x,y,z]] of plan){
  const b=bs[name],axis=localAxes.get(name),direction=new T.Vector3(x,-y,-z).normalize().multiplyScalar(axis.length());
  aimFixedBone(T,b,axis,b.parent.getWorldQuaternion(Q()),direction.toArray());
  target.group.updateMatrixWorld(true);
  maxAngle=Math.max(maxAngle,b.quaternion.angleTo(rest[name].q));
 }
 rig.skeleton.update();
 for(const b of rig.skeleton.bones){assert(b.position.equals(rest[b.name].p));assert(b.scale.equals(rest[b.name].s));}
 for(const [name,child] of plan)if(child)maxLenErr=Math.max(maxLenErr,Math.abs(bs[name].getWorldPosition(V()).distanceTo(bs[child].getWorldPosition(V()))-lengths.get(name)));
 assert(maxLenErr<1e-6);assert(maxAngle>.1);assert(rig.skeleton.boneMatrices.every(Number.isFinite));
 const p=target.mesh.geometry.attributes.position,v=V();let vertices=0;for(let i=0;i<p.count;i++){target.mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i));assert(Number.isFinite(v.x+v.y+v.z));vertices++;}
 const c=fixedBoneCandidates(.6,0,1,1);assert.equal(c.status,'depth_ambiguous');assert(Math.abs(Math.abs(c.vectors[0][2])-.8)<1e-9);
 console.log(JSON.stringify({status:'single_source_estimate_pose_trial_not_choreography',bones:67,limbDirections:8,fingerDirections:30,terminalAxisProxies:10,maxLenErr,maxAngle,vertices,depthCandidates:c.vectors,limitations:'No calibrated axes, twist, anatomical laterality, palm or wrist orientation, contact, animation or browser validation'}));
}finally{target.dispose();}

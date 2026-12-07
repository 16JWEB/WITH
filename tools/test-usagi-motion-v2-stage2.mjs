import assert from 'node:assert/strict';
import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';
import {createDynamicHand,HAND_POSES} from '../world/usagi-dynamic-hand-admin.js';
import {createUsagiMotionV2,demoPose} from '../world/usagi-motion-v2-admin.js';
const rig=new T.Group(),mat=new T.MeshStandardMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));
for(const l of limbs)rig.add(l.arm.group,l.leg.group);
rig.updateMatrixWorld(true);
const originals=limbs.map(l=>l.arm.skin.geometry),motion=createUsagiMotionV2(limbs),hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side));
assert.equal(hands.flatMap(h=>h.digits.flatMap(d=>d.bones)).length,30);
const p=new T.Vector3();
for(const [i,h] of hands.entries()){
 const skin=limbs[i].arm.skin;
 assert.equal(skin.geometry,originals[i]);assert.equal(skin.skeleton.bones.length,18);
 for(const name of HAND_POSES){
  h.blend('neutral',name,1);rig.updateMatrixWorld(true);
  for(let j=0;j<skin.geometry.attributes.position.count;j++){skin.getVertexPosition(j,p);assert.ok([p.x,p.y,p.z].every(Number.isFinite));}
  if(name==='ok'){const gap=h.tipWorld('thumb').distanceTo(h.tipWorld('index'));assert.ok(gap<.012,'OK tip gap '+gap);console.log('OK tip gap',i,gap);}
 }
 h.reset();assert.equal(skin.geometry,originals[i]);assert.equal(h.amount,0);
 const a=Array.from({length:15},()=>[0,0,0]);a[5]=[.4,.2,.1];h.applyJointPose(1,a);assert.ok(h.digits[1].bones[2].quaternion.angleTo(new T.Quaternion())>.1);assert.ok(h.digits[2].bones[0].quaternion.angleTo(new T.Quaternion())<1e-7);h.reset();
}
hands[0].blend('neutral','point',1);assert.equal(hands[1].amount,0);hands[0].reset();
let max=0;const last=[null,null];for(let f=0;f<=300;f++){
 const t=f/60;motion.apply(demoPose(t));
 for(let i=0;i<2;i++){const h=hands[i],name=HAND_POSES[(Math.floor(t*2)+i)%HAND_POSES.length];h.advance(name,1/60);}
 rig.updateMatrixWorld(true);
 for(let i=0;i<2;i++){const skin=limbs[i].arm.skin;skin.updateMatrixWorld(true);const v=hands[i].tipWorld('index');if(last[i])max=Math.max(max,v.distanceTo(last[i]));last[i]=v;for(let j=0;j<skin.geometry.attributes.position.count;j+=13){skin.getVertexPosition(j,p);assert.ok([p.x,p.y,p.z].every(Number.isFinite));}}
}
assert.ok(max<.15,'tip temporal jump '+max);motion.reset();hands.forEach(h=>h.reset());assert.ok(limbs.every((l,i)=>l.arm.skin.geometry===originals[i]));
console.log(JSON.stringify({frames:301,digitBones:30,poses:HAND_POSES,tipDelta:max,legacyGeometryRestored:true}));

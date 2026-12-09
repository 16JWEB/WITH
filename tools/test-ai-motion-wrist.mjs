import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {wristRows,wristSwing} from '../world/ai-motion-wrist-admin.js';
import {createAIMotionReplay} from '../world/ai-motion-replay-admin.js';
import {createAIUsagiReplay} from '../world/ai-usagi-replay-admin.js';
import {anatomy} from '../world/master-motion-v2-admin.js';
const rad=d=>d*Math.PI/180, V=(...x)=>new T.Vector3(...x),Q=()=>new T.Quaternion();
const sample=()=>{const p=Array(33).fill(null);p[13]=[0,0,0];p[15]=[1,0,0];p[17]=[1.4,.14,.03];p[19]=[1.4,.14,-.03];return {track_id:'A',coordinate_space:'pose_model_local_uncalibrated',model_local_xyz:p};};
const make=()=>[0,1,2].map(i=>({frame:i,shot_id:0,relative_seconds:i/30,motion_candidates:[sample()]}));
const rows=make(),snapshot=JSON.stringify(rows),out=wristRows(rows,true);
assert.equal(wristRows(rows,false),rows);assert.equal(JSON.stringify(rows),snapshot);
assert(!out[0].motion_candidates[0].v8_wrist_candidates);
const c=out[1].motion_candidates[0].v8_wrist_candidates;
assert(c.pose_left&&!c.pose_right);assert(c.pose_left.source_bend_deg>15&&c.pose_left.source_bend_deg<25);
for(const corrupt of [a=>a[1].cut_before=true,a=>a[2].shot_id=1,a=>a[1].motion_candidates[0].model_local_xyz[17]=null,a=>a[1].motion_candidates[0].v4_track_evidence={status:'spatial_jump_review'},a=>a[2].relative_seconds=.5]){
 const a=make();corrupt(a);a[1].motion_candidates[0].v8_wrist_candidates={pose_left:c.pose_left};assert(!wristRows(a,true)[1].motion_candidates[0].v8_wrist_candidates);
}
const h={status:'pose_landmark_bend_preview_only',physical_twist_verified:false,forearm:[1,0,0],palm:[Math.cos(rad(50)),Math.sin(rad(50)),0]};
const q=wristSwing(T,h,Q(),Q(),V(1,0,0));
assert(Math.abs(q.angleTo(Q())-rad(25))<1e-7);
assert(Math.abs(q.x)<1e-8,'no axial component');
assert.equal(wristSwing(T,h,Q(),Q(),V(-1,0,0)),null);
assert.equal(wristSwing(T,{...h,physical_twist_verified:true},Q(),Q(),V(1,0,0)),null);
// Exercise both actual rigs with a controlled source-direction candidate derived
// from the baseline rig parent orientation; not an accuracy claim for dance footage.
const data=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse);
const id=data[0].motion_candidates[0].track_id,i=3;
for(const kind of ['human','usagi']){
 const lab=kind==='human'?createAIMotionReplay(T):createAIUsagiReplay(T),rig=lab.character();
 const build=(rs,enabled)=>kind==='human'?lab.bake(lab.build(rs,id,{wristBend:enabled})):lab.build(rs,id,{wristBend:enabled});
 try{
  const baseline=build(data,false),k=baseline.keys.find(x=>x.frame===i);
  assert(k?.status.available);lab.sample(rig,baseline,k.t);
  const hand=kind==='human'?rig.bones.handL:rig.limbs[0].arm.bones[2],axis=kind==='human'?V(...anatomy.rules.handL.axis):V(0,-1,0);
  const orth=V(0,0,1),target=axis.clone().applyAxisAngle(orth,rad(18)),parent=hand.parent.getWorldQuaternion(Q()),inv=baseline.reference.clone().invert();
  const candidate={status:'pose_landmark_bend_preview_only',physical_twist_verified:false,forearm:axis.clone().applyQuaternion(parent).applyQuaternion(inv).toArray(),palm:target.applyQuaternion(parent).applyQuaternion(inv).toArray()};
  const edited=structuredClone(data);edited[i].motion_candidates.find(x=>x.track_id===id).v8_wrist_candidates={pose_left:candidate};
  const on=build(edited,true),off=build(edited,false),onKey=on.keys.find(x=>x.frame===i),offKey=off.keys.find(x=>x.frame===i);
  assert.deepEqual(onKey.status.wristApplied,['pose_left']);
  assert.deepEqual(offKey.status.wristApplied,[]);
  const from=kind==='human'?offKey.q.handL:offKey.limbs[0][2],to=kind==='human'?onKey.q.handL:onKey.limbs[0][2],delta=Q().fromArray(from).angleTo(Q().fromArray(to));
  assert(delta>.001&&delta<=rad(25)+1e-6,'bounded actual wrist movement '+kind+' '+delta);
  if(kind==='human'){
   for(const name of Object.keys(offKey.q))if(name!=='handL')assert.deepEqual(offKey.q[name],onKey.q[name],name+' preserved');
  }else{
   for(let a=0;a<4;a++)for(let b=0;b<3;b++)if(a!==0||b!==2)assert.deepEqual(offKey.limbs[a][b],onKey.limbs[a][b]);
  }
  lab.sample(rig,on,k.t);assert(Math.abs(hand.quaternion.length()-1)<1e-6);
  console.log(kind+' PASS: bounded distal wrist bend, untouched other channels and explicit opt-in');
 }finally{rig.dispose();}
}

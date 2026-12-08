import assert from 'node:assert/strict';
import * as T from 'three';
import fs from 'node:fs';
import {createAIUsagiReplay} from '../world/ai-usagi-replay-admin.js';
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse);
const source=JSON.stringify(rows),lab=createAIUsagiReplay(T);
const ids=[...new Set(rows.flatMap(r=>r.motion_candidates.map(c=>c.track_id)))];
assert.equal(ids.length,2);
const r=lab.character(),rest=r.parts.map(p=>p.bones.map(b=>b.position.toArray()));
const original=r.parts.map(p=>p.skin.geometry);
let samples=0,vertices=0,handSamples=0,maxStep=0,maxFingerAngle=0;
function skin(){
 const v=new T.Vector3(),out=[];
 for(const p of r.parts){
  p.skin.updateMatrixWorld(true);
  for(let i=0;i<p.skin.geometry.attributes.position.count;i+=11){
   p.skin.getVertexPosition(i,v);v.applyMatrix4(p.skin.matrixWorld);
   assert(v.toArray().every(Number.isFinite));out.push(v.clone());vertices++;
  }
 }
 return out;
}
try{
 assert.equal(r.parts.length,4);
 assert.equal(r.hands.length,2);
 assert(r.hands.every(h=>h.digits.length===5&&h.digits.every(d=>d.bones.length===3)));
 const clips=ids.map(id=>lab.build(rows,id));
 assert.equal(JSON.stringify(rows),source,'raw source preserved');
 assert(clips.every(c=>c.keys.length===8&&c.keys.every(k=>k.status.available)));
 for(const clip of clips){
  let last=null;
  for(let i=0;i<clip.keys.length*2-1;i++){
   const a=clip.keys[Math.floor(i/2)],b=clip.keys[Math.ceil(i/2)];
   const s=lab.sample(r,clip,(a.t+b.t)/2);assert(s.available);
   assert.deepEqual(r.parts.map(p=>p.bones.map(b=>b.position.toArray())),rest,'original short limb dimensions');
   assert(r.rig.position.length()<1e-9);
   for(const p of r.parts){
    assert(p.bones.every(b=>Math.abs(b.quaternion.length()-1)<1e-6));
    assert(p.skin.skeleton.boneMatrices.every(Number.isFinite));
   }
   for(const h of r.hands){
    assert.equal(h.amount,1);
    assert(h.geometry.attributes.position.count>777);
    for(const d of h.digits)for(const bone of d.bones)maxFingerAngle=Math.max(maxFingerAngle,bone.quaternion.angleTo(new T.Quaternion()));
    handSamples++;
   }
   const now=skin();
   if(last){assert.equal(last.length,now.length);for(let k=0;k<now.length;k++)maxStep=Math.max(maxStep,now[k].distanceTo(last[k]));}
   last=now;samples++;
  }
  const t=(clip.keys[2].t+clip.keys[3].t)/2;
  lab.sample(r,clip,t);const a=skin().map(v=>v.toArray());
  lab.sample(r,clip,clip.end);lab.sample(r,clip,t);
  assert.deepEqual(skin().map(v=>v.toArray()),a,'deterministic seek');
  assert(!lab.sample(r,clip,clip.end+1).available);
  assert(r.hands.every(h=>h.amount===0));
  assert(r.parts.every((p,i)=>p.skin.geometry===original[i]));
  // A missing hand must not borrow the other hand or invent the missing finger.
  const partial=structuredClone(rows);
  const candidate=partial[3].motion_candidates.find(c=>c.track_id===clip.trackId);
  const left=candidate.hand_geometry_separate_model_space.find(h=>h.side==='pose_left');
  assert(left);
  left.finger_angles_deg.index[1]=null;
  const partialClip=lab.build(partial,clip.trackId);
  const exact=lab.sample(r,partialClip,partialClip.keys[3].t);
  assert(exact.available&&exact.missing.includes('left_index_2'));
  assert.equal(r.hands[0].amount,0,'unreliable left hand falls back');
  assert.equal(r.hands[1].amount,1,'right hand preserved independently');
  lab.sample(r,partialClip,(partialClip.keys[2].t+partialClip.keys[3].t)/2);
  assert.equal(r.hands[0].amount,0,'no interpolation of missing finger data');
  assert.equal(r.hands[1].amount,1);
  const missing=structuredClone(rows);
  missing[3].motion_candidates=missing[3].motion_candidates.filter(c=>c.track_id!==clip.trackId);
  const gap=lab.build(missing,clip.trackId);
  assert(!lab.sample(r,gap,(gap.keys[2].t+gap.keys[3].t)/2).available);
 }
 assert(maxFingerAngle>.01,'actual finger flex');
 // No claim that arbitrary poses are collision-free; bound gross fixture jumps only.
 assert(maxStep<1.2,'gross discontinuity '+maxStep);
 console.log(JSON.stringify({status:'PASS',limbs:4,fingerBones:30,samples,handSamples,vertices,maxStep,maxFingerAngle,scope:'existing V3 limb meshes and rounded dynamic hands; no full body collision or calibrated contact validation'},null,2));
}finally{r.dispose();}

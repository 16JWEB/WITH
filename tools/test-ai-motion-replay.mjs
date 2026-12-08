import * as T from 'three';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAIMotionReplay} from '../world/ai-motion-replay-admin.js';
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse);
const lab=createAIMotionReplay(T);
const ids=[...new Set(rows.flatMap(r=>r.motion_candidates.map(c=>c.track_id)))];
assert.equal(ids.length,2);
let samples=0,skinSamples=0,fingerChannels=0,maxFingerAngle=0,maxSkinMotion=0;
const r=lab.character();
try{
 assert.equal(r.skeleton.bones.length,67);
 assert.equal(lab.fingers.length,30);
 assert(lab.fingers.every(n=>r.bones[n]));
 const g=r.mesh.geometry,p=g.attributes.position,v=new T.Vector3();
 const at=()=>{const a=[];for(let i=0;i<p.count;i+=19){v.fromBufferAttribute(p,i);r.mesh.applyBoneTransform(i,v);a.push(v.clone());}return a;};
 const rest=at();
 for(const id of ids){
  const clip=lab.bake(lab.build(rows,id));
  assert.equal(clip.keys.length,8);
  for(const key of clip.keys){
   assert(key.status.available);
   assert.equal(Object.keys(key.q).length,67);
   assert.equal(key.status.applied.filter(n=>lab.fingers.includes(n)).length,30);
   fingerChannels+=30;
   for(const n of lab.fingers)maxFingerAngle=Math.max(maxFingerAngle,new T.Quaternion().fromArray(key.q[n]).angleTo(new T.Quaternion()));
  }
  for(let i=0;i<clip.keys.length*2-1;i++){
   const a=clip.keys[Math.floor(i/2)],b=clip.keys[Math.ceil(i/2)],t=(a.t+b.t)/2;
   const status=lab.sample(r,clip,t);
   assert(status.available);
   for(const bone of r.skeleton.bones)assert(Math.abs(bone.quaternion.length()-1)<1e-6);
   assert(r.skeleton.boneMatrices.every(Number.isFinite));
   assert(r.group.position.length()<1e-9);
   for(const [j,v] of at().entries()){
    assert(Number.isFinite(v.x+v.y+v.z));
    maxSkinMotion=Math.max(maxSkinMotion,v.distanceTo(rest[j]));skinSamples++;
   }
   samples++;
  }
  const t=(clip.keys[2].t+clip.keys[3].t)/2;
  lab.sample(r,clip,t);const snap=r.skeleton.bones.map(b=>b.quaternion.toArray());
  lab.sample(r,clip,clip.end);lab.sample(r,clip,t);
  assert.deepEqual(r.skeleton.bones.map(b=>b.quaternion.toArray()),snap);
  assert(!lab.sample(r,clip,clip.end+1).available);
  const late=structuredClone(rows);
  for(const i of [0,1,7])late[i].motion_candidates=late[i].motion_candidates.filter(c=>c.track_id!==id);
  const trimmed=lab.bake(lab.build(late,id));
  assert.equal(trimmed.keys[0].frame,2);
  assert.equal(trimmed.keys.at(-1).frame,6);
  assert(!lab.sample(r,trimmed,rows[0].relative_seconds).available);
  assert(lab.sample(r,trimmed,trimmed.start).available);
  const missing=structuredClone(rows);missing[3].motion_candidates=missing[3].motion_candidates.filter(c=>c.track_id!==id);
  const gap=lab.bake(lab.build(missing,id));assert(!lab.sample(r,gap,(gap.keys[2].t+gap.keys[3].t)/2).available);
 }
 assert(maxFingerAngle>.01&&maxSkinMotion>.01);
 console.log(JSON.stringify({status:'PASS',bones:67,fingerBones:30,fingerChannels,samples,skinSamples,maxFingerAngle,maxSkinMotion,scope:'actual Three.js rig and image-derived AI candidates; not dance accuracy or rendered browser'},null,2));
}finally{r.dispose();}

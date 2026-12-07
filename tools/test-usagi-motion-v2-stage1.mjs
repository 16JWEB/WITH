import assert from 'node:assert/strict';
import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';
import {createUsagiMotionV2,demoPose,LIMITS} from '../world/usagi-motion-v2-admin.js';
const rig=new T.Group(),material=new T.MeshStandardMaterial();
const limbs=[-1,1].map(side=>({side,arm:makeLimb(T,material,{side,kind:'arm'}),leg:makeLimb(T,material,{side,kind:'leg'})}));
for(const l of limbs)rig.add(l.arm.group,l.leg.group);
const motion=createUsagiMotionV2(limbs),p=new T.Vector3();
const all=limbs.flatMap(l=>[l.arm,l.leg]);
function snapshot(part){rig.updateMatrixWorld(true);part.skin.updateMatrixWorld(true);return Array.from({length:part.skin.geometry.attributes.position.count},(_,i)=>part.skin.getVertexPosition(i,new T.Vector3()).toArray());}
motion.reset();const rest=all.map(snapshot);
motion.apply({left:{arm:{length:LIMITS.arm},leg:{length:LIMITS.leg}}});
const extended=all.map(snapshot);
for(const [i,length,factor] of [[0,.5,1.25],[1,.43,1.15]]) {
 assert.ok(Math.abs(extended[i].at(-1)[1]-rest[i].at(-1)[1]+length*(factor-1))<1e-5,'terminal length');
 assert.deepEqual(extended[i][0],rest[i][0],'root remains fixed');
}
assert.deepEqual(extended[2],rest[2]);assert.deepEqual(extended[3],rest[3]);
let worst=0;const prev=all.map(()=>null);
for(let f=0;f<=240;f++){
 motion.apply(demoPose(f/60));rig.updateMatrixWorld(true);
 for(let k=0;k<all.length;k++){
  const part=all[k];part.skin.updateMatrixWorld(true);
  const samples=[];
  for(let i=0;i<part.skin.geometry.attributes.position.count;i+=11){
   part.skin.getVertexPosition(i,p);assert.ok([p.x,p.y,p.z].every(Number.isFinite));
   if(prev[k])worst=Math.max(worst,p.distanceTo(prev[k][samples.length]));
   samples.push(p.clone());
  }
  prev[k]=samples;
 }
}
assert.ok(worst<.10,'60 fps sample discontinuity: '+worst);
motion.apply({left:{arm:{length:Infinity,flex:NaN}}});assert.ok(Number.isFinite(limbs[0].arm.bones[1].position.y));
motion.reset();assert.deepEqual(all.map(snapshot),rest);
assert.deepEqual(demoPose(1.23),demoPose(1.23));
console.log(JSON.stringify({frames:241,limbs:4,actualSkinnedMesh:true,maxSampleDelta:worst,neutralRestored:true}));

import * as T from 'three';import assert from 'node:assert/strict';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {FLOOR_DURATION} from '../world/human-reference-floor-v4-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig,stats={samples:0,contacts:0,maxReach:0,maxIK:0,minY:Infinity,maxLift:0,peak:0,roll:0};
const pos=n=>r.bones[n].getWorldPosition(new T.Vector3());
const capture=()=>r.skeleton.bones.flatMap(b=>b.quaternion.toArray()).concat(p.target.group.position.toArray());
try{
 for(const t of [0,5,8,12,13.45]){p.apply(t,'v4kicks');const a=capture();p.apply(t,'v4floor');assert.deepEqual(capture(),a);}
 for(let f=Math.ceil(13.45*120);f<=FLOOR_DURATION*120;f++){
  const t=f/120,a=p.apply(t,'v4floor');stats.samples++;stats.minY=Math.min(stats.minY,a.low);stats.maxLift=Math.max(stats.maxLift,Math.abs(a.lift));
  assert(r.skeleton.boneMatrices.every(Number.isFinite));assert(Number.isFinite(a.low));
  if(a.floor){for(const c of a.floor.contacts){stats.contacts++;stats.maxIK=Math.max(stats.maxIK,c.error);stats.maxReach=Math.max(stats.maxReach,c.reach);}
  if(t>=14.6&&t<=16)stats.peak=Math.max(stats.peak,pos('footL').y-pos('pelvis').y);stats.roll=Math.max(stats.roll,a.floor.roll||0);}
 }
 assert(stats.contacts>100);assert(stats.maxIK<.01);assert(stats.peak>.35);assert(stats.roll>.98);assert(stats.minY>=-1e-6);assert(stats.maxLift<.5);
 p.apply(16,'v4floor');const q=r.bones.root.quaternion.clone();p.apply(17.35,'v4floor');assert(q.angleTo(r.bones.root.quaternion)>.6);
 const a=capture();p.apply(5,'v4floor');p.apply(17.35,'v4floor');assert.deepEqual(capture(),a);
 assert.equal(p.apply(18,'v4floor').time,FLOOR_DURATION);assert.equal(p.apply(18,'v4kicks').time,16);
 console.log(JSON.stringify(stats));
}finally{p.dispose();}

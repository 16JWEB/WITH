import * as T from 'three';
import assert from 'node:assert/strict';
import {createBeatRebuildV4,SAMPLE_HZ,LATE} from '../world/beat-rebuild-v4-admin.js';
assert.equal(SAMPLE_HZ,120);
assert(LATE.every((r,i)=>!i||r[0]>LATE[i-1][0]));
const p=createBeatRebuildV4(T).createPair(),b=p.b.bones;
const pose=()=>p.b.skeleton.bones.flatMap(x=>[...x.position.toArray(),...x.quaternion.toArray()]);
try{
 assert.equal(p.frames.length,1327);
 const seen=new Set(),wristTravel=[0,0];let previous=null,maxError=0;
 for(let i=0;i<=300;i++){const t=8.55+i/120,a=p.apply(t,'next'),q=pose();assert(q.every(Number.isFinite));if(a.phase==='late-sweep-v4'){seen.add(a.phase);for(const arm of a.arms)maxError=Math.max(maxError,arm.error);}
 const wrists=['R','L'].map(s=>b['hand'+s].getWorldPosition(new T.Vector3()));if(previous)for(let j=0;j<2;j++)wristTravel[j]+=previous[j].distanceTo(wrists[j]);previous=wrists;}
 assert(seen.has('late-sweep-v4'));assert(wristTravel.every(x=>x>.4));assert(maxError<.20,'bounded wrist target error');
 p.apply(9.2,'next');const a=pose();p.apply(16,'next');p.apply(9.2,'next');assert.deepEqual(pose(),a);
 p.apply(11.2,'next');const c=pose();p.apply(11.2,'v3');assert.deepEqual(pose(),c);
 console.log(JSON.stringify({samples:p.frames.length,rate:SAMPLE_HZ,wristTravel,maxError,deterministic:true}));
}finally{p.dispose();}

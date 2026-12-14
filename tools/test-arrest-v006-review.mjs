import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {accentKnee,arrestV006KneeGain,arrestV006FootPitch} from '../world/arrest2-v006-review.mjs';
import {decodeSharedDance} from '../world/shared-dance-retarget.mjs';
import {restoreArrestKneeV005} from '../world/arrest2-knee-v005-admin.mjs';
const raw=fs.readFileSync('world/assets/motion/arrest2-shared.motion');
const buffer=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
const base=decodeSharedDance(buffer),clip=decodeSharedDance(restoreArrestKneeV005(buffer,'shared'));
const point=(f,j)=>new T.Vector3().fromArray(clip.positions,f*210+j*3).multiplyScalar(.0001);
assert.equal(clip.count,2472);assert.equal(clip.fps,60);
let changed=0,maxShift=0,maxAnkleDrift=0,maxLengthDrift=0;
for(let f=0;f<clip.count;f++){
 const t=f/60,gain=arrestV006KneeGain(t);
 if(t<=4.5||t>=6.2)assert.equal(gain,0);
 if(!gain)continue;
 const H=point(f,9),K=point(f,11),A=point(f,13);
 const parent=new T.Group(),hip=new T.Bone(),knee=new T.Bone(),ankle=new T.Bone();
 parent.add(hip);hip.add(knee);knee.add(ankle);hip.position.copy(H);knee.position.copy(K.clone().sub(H));ankle.position.copy(A.clone().sub(K));
 parent.updateMatrixWorld(true);
 const fwd=point(f,9).sub(point(f,10)).cross(new T.Vector3(0,1,0)).normalize();
 const lengths=[hip.getWorldPosition(new T.Vector3()).distanceTo(K),K.distanceTo(A)];
 if(accentKnee(T,[hip,knee,ankle],fwd,gain)){
  changed++;const nK=knee.getWorldPosition(new T.Vector3()),nA=ankle.getWorldPosition(new T.Vector3());
  maxShift=Math.max(maxShift,nK.clone().sub(K).dot(fwd));maxAnkleDrift=Math.max(maxAnkleDrift,nA.distanceTo(A));
  maxLengthDrift=Math.max(maxLengthDrift,Math.abs(H.distanceTo(nK)-lengths[0]),Math.abs(nK.distanceTo(nA)-lengths[1]));
  assert(ankle.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())<1e-6);
 }
}
assert(changed>0,'No source knee accent changed');
assert(maxAnkleDrift<1e-6&&maxLengthDrift<1e-6,'Knee repair displaced ankle or changed lengths');
assert.equal(arrestV006FootPitch(5.2,0,true,-16.4,false),-12);
assert.equal(arrestV006FootPitch(5.2,0,true,-16.4,true),-16.4);
assert.equal(arrestV006FootPitch(10.6,0,true,-18,true),-12);
assert.equal(arrestV006FootPitch(5.2,1,true,-18,true),-12);
assert.equal(arrestV006KneeGain(10.6),0);
assert.notDeepEqual(base.positions.subarray(636*210,637*210),clip.positions.subarray(636*210,637*210));
console.log(JSON.stringify({changed,maxShift,maxAnkleDrift,maxLengthDrift},null,2));

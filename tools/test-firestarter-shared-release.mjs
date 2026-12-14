import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {FIRESTARTER_RELEASE,FIRESTARTER_TRACK,danceAssetURL} from '../world/dance-motion-catalog.mjs';
import {decodeSharedDance} from '../world/shared-dance-retarget.mjs';
import {attachFirestarterSupport,bindLiveUsagiFirestarter,createFirestarterWorldController,FIRESTARTER_DURATION} from '../world/firestarter-motion.mjs';
import {makeLimb} from '../world/rig-v3.js';
import {canPurchaseDance} from '../world/with-dance-products.mjs';
const data=p=>fs.readFileSync(new URL(p,new URL('../world/',import.meta.url)));
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const clip=attachFirestarterSupport(decodeSharedDance(buffer(data(FIRESTARTER_RELEASE.motion))),buffer(data(FIRESTARTER_RELEASE.support)));
// Regression evidence for the 20261212 source capture; not a visual-quality gate.
const raw=decodeSharedDance(buffer(data(FIRESTARTER_RELEASE.motion)));
const rawContact=new Uint8Array(buffer(data(FIRESTARTER_RELEASE.support)),8);
const point=(c,f,j)=>new T.Vector3().fromArray(c.positions,f*210+j*3).multiplyScalar(.0001);
const yKick=(c,f)=>point(c,f,14).y-point(c,f,10).y;
const wristAngle=(c,f,w,e,start)=>point(c,f,start+11).sub(point(c,f,w)).angleTo(point(c,f,w).sub(point(c,f,e)))*180/Math.PI;
assert(yKick(raw,750)<-.5,'Source high-kick regression fixture changed');
assert(yKick(clip,750)>.7,'High-kick ankle must rise above hip');
assert.equal(clip.support[750*3+1],0,'Swing foot must not be locked');
for(let f=0;f<clip.count;f++){
 const t=f/clip.fps;
 if(!(t>12.2&&t<12.82||t>=14.90)){
  assert.deepEqual(clip.positions.subarray(f*210,(f+1)*210),raw.positions.subarray(f*210,(f+1)*210),'Unrelated motion changed at '+t);
 }
 if(!((t>=10.1&&t<=10.95)||(t>=12.1&&t<=12.85))){
  assert.deepEqual(clip.support.subarray(f*3,f*3+3),rawContact.subarray(f*3,f*3+3),'Unrelated contacts changed at '+t);
 }
 if(t>=15.15)for(const [w,e,start] of [[62,7,42],[41,8,21]]){
  assert(wristAngle(clip,f,w,e,start)<31,'Folded wrist at '+t);
  for(let j=start;j<start+20;j++){
   const a=point(raw,f,j).distanceTo(point(raw,f,w)),b=point(clip,f,j).distanceTo(point(clip,f,w));
   assert(Math.abs(a-b)<.0002,'Finger geometry changed at '+t);
  }
 }
}
assert.equal(clip.fps,60);assert.equal(clip.count,962);assert.equal(clip.support.length,clip.count*3);
assert.equal(clip.count/clip.fps,FIRESTARTER_DURATION);
assert.equal(FIRESTARTER_TRACK.audio,danceAssetURL(FIRESTARTER_RELEASE.audio).href);
assert.equal(data(FIRESTARTER_RELEASE.audio).subarray(4,8).toString(),'ftyp');
assert(canPurchaseDance('firestarter'));assert(canPurchaseDance('arrest2'));assert(!canPurchaseDance('arrest'));
const material=new T.MeshStandardMaterial(),player=new T.Group(),rig=new T.Group();player.add(rig);
const body=new T.Mesh(new T.SphereGeometry(.55,24,16),material);body.position.y=.75;rig.add(body);
const limbs=[-1,1].map(side=>{const arm=makeLimb(T,material,{side,kind:'arm'}),leg=makeLimb(T,material,{side,kind:'leg'});rig.add(arm.group,leg.group);return {side,arm,leg};});
player.updateMatrixWorld(true);
const snapshot=()=>[rig,...limbs.flatMap(l=>[l.arm.group,...l.arm.bones,l.leg.group,...l.leg.bones])].map(n=>[...n.position.toArray(),...n.quaternion.toArray()]);
const initial=snapshot(),geometry=limbs.map(l=>l.arm.skin.geometry);
const pose=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body});
const fixedBoneOffsets=limbs.flatMap(l=>[...l.arm.bones.slice(1),...l.leg.bones.slice(1)]).map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
for(let frame=0;frame<clip.count;frame++){
 const t=frame/clip.fps;
 pose.apply(t);assert(snapshot().flat().every(Number.isFinite),'Nonfinite pose '+t);
 for(const l of limbs)assert(l.arm.skin.geometry.attributes.position.array.every(Number.isFinite),'Nonfinite hand '+t);
 for(const {b,p,s} of fixedBoneOffsets){assert(b.position.distanceTo(p)<1e-6,'Bone length drift '+t);assert(b.scale.distanceTo(s)<1e-6,'Bone scale drift '+t);assert(Math.abs(b.quaternion.lengthSq()-1)<1e-4,'Invalid limb rotation '+t);}
}
pose.dispose();assert.deepEqual(snapshot(),initial);assert(limbs.every((l,i)=>l.arm.skin.geometry===geometry[i]));
// The shared world controller must deliver the restored travel to its collision-aware host.
let travelX=0,travelZ=0;
const travelling=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,moveRoot:(x,z)=>{travelX+=x;travelZ+=z;return {x,z};}});
for(let i=0;i<=180;i++)travelling.apply(i/60);
const sourceCentre=f=>point(clip,f,9).add(point(clip,f,10)).multiplyScalar(.5);
const expectedTravel=sourceCentre(180).sub(sourceCentre(0)).multiplyScalar(.63);
assert(Math.abs(travelX-expectedTravel.x)<1e-6&&Math.abs(travelZ-expectedTravel.z)<1e-6,'World root travel was lost');
assert(Math.abs(travelZ)>.9,'Forward walking path is too small');
travelling.dispose();
const controller=createFirestarterWorldController(T,{rig,limbs,clip,body,heightAt:()=>0,canFloor:()=>true});
assert(controller.start());assert(controller.tick(.016,.016,6.5));assert.equal(controller.sampleTime,6.5);
assert(!controller.tick(.016,.016,FIRESTARTER_DURATION));assert(!controller.active);assert.deepEqual(snapshot(),initial);
console.log('Shared FIRESTARTER data, live rig, release permission, clock, cleanup passed');

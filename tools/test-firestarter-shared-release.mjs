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
assert.equal(clip.fps,60);assert.equal(clip.count,962);assert.equal(clip.support.length,clip.count*3);
assert.equal(clip.count/clip.fps,FIRESTARTER_DURATION);
assert.equal(FIRESTARTER_TRACK.audio,danceAssetURL(FIRESTARTER_RELEASE.audio).href);
assert.equal(data(FIRESTARTER_RELEASE.audio).subarray(4,8).toString(),'ftyp');
assert(canPurchaseDance('firestarter'));assert(!canPurchaseDance('arrest2'));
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
const controller=createFirestarterWorldController(T,{rig,limbs,clip,body,heightAt:()=>0,canFloor:()=>true});
assert(controller.start());assert(controller.tick(.016,.016,6.5));assert.equal(controller.sampleTime,6.5);
assert(!controller.tick(.016,.016,FIRESTARTER_DURATION));assert(!controller.active);assert.deepEqual(snapshot(),initial);
console.log('Shared FIRESTARTER data, live rig, release permission, clock, cleanup passed');

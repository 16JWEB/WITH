import assert from 'node:assert/strict';
import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';
import {createDynamicHand} from '../world/usagi-dynamic-hand-admin.js';
import {createUsagiRetargeter} from '../world/usagi-retarget-admin.js';
import {createHumanFirestarter} from '../world/master-motion-firestarter-admin.js';
const rig=new T.Group(),mat=new T.MeshStandardMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));
for(const l of limbs)rig.add(l.arm.group,l.leg.group);rig.updateMatrixWorld(true);
const hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side)),ctl=createUsagiRetargeter(T,{rig,limbs,hands}),clip=createHumanFirestarter(T).createClip();
const p=new T.Vector3();let low=Infinity,maxCorrection=0,asym=0,handFrames=0;
for(let f=0;f<=960;f++){
 const t=f/60,pose=clip.sample(t),out=ctl.apply(pose,{time:t});assert.ok(Number.isFinite(out.sole)&&Math.abs(out.sole-.012)<1e-5,'sole '+out.sole);low=Math.min(low,out.sole);maxCorrection=Math.max(maxCorrection,out.rootCorrection);
 assert.ok(out.rootCorrection<=.160001);if(limbs[0].arm.bones[1].quaternion.angleTo(limbs[1].arm.bones[1].quaternion)>.1)asym++;if(out.hands.some(v=>v>.1))handFrames++;
 for(const l of limbs)for(const part of [l.arm,l.leg]){part.skin.updateMatrixWorld(true);for(let j=0;j<part.skin.geometry.attributes.position.count;j+=23){part.skin.getVertexPosition(j,p);assert.ok([p.x,p.y,p.z].every(Number.isFinite));}}
}
assert.ok(asym>50&&handFrames>0);
const pose=clip.sample(3);const out=ctl.apply(pose,{time:3,gestures:{L:{from:'neutral',to:'ok',mix:1},R:{from:'open',to:'point',mix:1}}});assert.deepEqual(out.hands,[1,1]);assert.ok(hands[0].tipWorld('thumb').distanceTo(hands[0].tipWorld('index'))<.012);
ctl.reset();assert.equal(rig.position.length(),0);assert.ok(hands.every(h=>h.amount===0));
console.log(JSON.stringify({source:clip.source,sourceFrames:clip.frameCount,samples:961,minSole:low,maxCorrection,asymFrames:asym,handFrames,reset:true}));

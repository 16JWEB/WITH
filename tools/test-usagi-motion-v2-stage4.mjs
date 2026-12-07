import * as T from 'three';
import assert from 'node:assert/strict';
import {makeLimb} from '../world/rig-v3.js';
import {createDynamicHand} from '../world/usagi-dynamic-hand-admin.js';
import {createUsagiFirestarter} from '../world/usagi-firestarter-v2-admin.js';
import {firestarterDancePose} from '../world/firestarter-dance-admin.js';
const player=new T.Group(),rig=new T.Group(),material=new T.MeshBasicMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,material,{side,kind:'arm'}),leg:makeLimb(T,material,{side,kind:'leg'})}));player.add(rig);for(const l of limbs)rig.add(l.arm.group,l.leg.group);
const body=new T.Mesh(new T.SphereGeometry(1,32,24),material);body.position.y=1.1;body.scale.set(.75,1,.65);rig.add(body);const ears=[-1,1].map(s=>{const e=new T.Group();e.position.set(s*.32,1.92,0);rig.add(e);return e;});player.updateMatrixWorld(true);
const hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side)),ctl=createUsagiFirestarter(T,{rig,limbs,ears,hands,player,bodyClearance:(x,y,z)=>1-Math.hypot(x/.75,(y-1.1),z/.65),floorMeshes:()=>[body]});assert.ok(ctl.start());
const v=new T.Vector3();let stretched=0,asym=0,maxReach=0,groundMin=Infinity,prev=null,maxStep=0;
for(let f=1;f<=960;f++){const t=f/60;ctl.apply(t);player.updateMatrixWorld(true);const p=firestarterDancePose(t);
 for(const l of limbs){const ratio=l.arm.bones[1].position.y/-.219;assert.ok(ratio>=.999999&&ratio<=1.33);if(ratio>1.015)stretched++;maxReach=Math.max(maxReach,ratio);for(const part of [l.arm,l.leg]){part.skin.updateMatrixWorld(true);for(let j=0;j<part.skin.geometry.attributes.position.count;j+=11){part.skin.getVertexPosition(j,v).applyMatrix4(part.skin.matrixWorld);assert.ok([v.x,v.y,v.z].every(Number.isFinite));groundMin=Math.min(groundMin,v.y);}}}
 if(limbs[0].arm.bones[1].quaternion.angleTo(limbs[1].arm.bones[1].quaternion)>.1)asym++;
 const pos=rig.getWorldPosition(new T.Vector3());if(prev)maxStep=Math.max(maxStep,prev.distanceTo(pos));prev=pos;
 assert.ok(Number.isFinite(p.yaw));
}
assert.ok(stretched>100&&asym>50);ctl.stop();assert.ok(Math.abs(limbs[0].arm.bones[1].position.y+.219)<1e-9);assert.equal(player.position.length(),0);
console.log(JSON.stringify({sourceFrames:481,samples:960,stretched,asym,maxReach,groundMin,maxStep,reset:true}));

import assert from 'node:assert/strict';import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';import {softenArmRoot,createDanceFraming} from '../world/usagi-admin-review-fixes.js';import {createDynamicHand} from '../world/usagi-dynamic-hand-admin.js';
const rig=new T.Group(),player=new T.Group();player.add(rig);const mat=new T.MeshStandardMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));for(const l of limbs){rig.add(l.arm.group,l.leg.group);const p=l.arm.skin.geometry.attributes.position,distal=p.getY(700);softenArmRoot(T,l.arm);assert.equal(p.count,777);assert.ok(p.getY(0)>.09&&p.getY(700)===distal);}
player.updateMatrixWorld(true);const hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side));for(const h of hands){h.blend('neutral','ok',1);assert.ok(h.inspectDigits().okTipGap<.012);assert.ok(h.digits.every(d=>d.length<=.107));h.reset();}
const ears=[-1,1].map(s=>{const e=new T.Group();e.position.set(s*.35,2,0);rig.add(e);return e;});
const camera=new T.PerspectiveCamera(40,.75,.1,40);camera.position.set(0,1.55,6.4);const controls={target:new T.Vector3(0,1.55,0)},follow=createDanceFraming(T,{rig,limbs,ears,camera,controls});
let max=0;for(let f=0;f<=60;f++){player.position.set(-2*f/60,0,.6*f/60);rig.rotation.x=-1.45*f/60;rig.position.y=.9*f/60;player.updateMatrixWorld(true);follow.update();camera.lookAt(controls.target);const r=follow.report();max=Math.max(max,r.x,r.y);assert.ok(r.x<1&&r.y<1);}
console.log(JSON.stringify({roundedDigits:30,rootCap:.095,framingSamples:61,maxNdc:max}));

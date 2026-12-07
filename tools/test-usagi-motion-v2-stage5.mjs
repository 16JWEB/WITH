import assert from 'node:assert/strict';import * as T from 'three';
import {names} from '../world/master-motion-admin.js';
import {makeLimb} from '../world/rig-v3.js';
import {createDynamicHand} from '../world/usagi-dynamic-hand-admin.js';
import {importM3Clip,createM3Player,createArrestGestureStudy,M3_SOURCE} from '../world/usagi-arrest-m3-admin.js';
assert.throws(()=>importM3Clip({status:'partial_1c4_screen_space_evidence',M3:[]}));
const rig=new T.Group(),mat=new T.MeshStandardMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));for(const l of limbs)rig.add(l.arm.group,l.leg.group);rig.updateMatrixWorld(true);
const hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side)),target={rig,limbs,hands},study=createArrestGestureStudy(T,target),v=new T.Vector3();
let asymmetric=0,maxTipDelta=0,last=[null,null];
for(let f=0;f<=300;f++){study.apply(f/60);for(let i=0;i<2;i++){const h=hands[i],p=h.tipWorld('index');if(last[i])maxTipDelta=Math.max(maxTipDelta,p.distanceTo(last[i]));last[i]=p;const skin=limbs[i].arm.skin;skin.updateMatrixWorld(true);for(let j=0;j<skin.geometry.attributes.position.count;j+=13){skin.getVertexPosition(j,v);assert.ok([v.x,v.y,v.z].every(Number.isFinite));}}if(limbs[0].arm.bones[2].quaternion.angleTo(limbs[1].arm.bones[2].quaternion)>.1)asymmetric++;}
assert.ok(asymmetric>50&&maxTipDelta<.2);study.reset();assert.ok(hands.every(h=>h.amount===0));
study.apply(1);assert.ok(hands[1].tipWorld('thumb').distanceTo(hands[1].tipWorld('index'))<.012);
study.apply(2);assert.ok(hands[0].tipWorld('thumb').distanceTo(hands[0].tipWorld('index'))<.012);study.reset();
// Synthetic schema fixture tests import plumbing only. Never distributed as choreography.
const joints=Object.fromEntries(names.map(n=>[n,[0,0,0,1]])),data={sourceSha256:M3_SOURCE.sha256,member:'M3',fps:30,cutFrame:350,status:'reviewed-3d-retarget',frames:Array.from({length:1236},(_,frame)=>({frame,root:[0,0,0],contact:[1,1],joints}))};
const clip=importM3Clip(data),player=createM3Player(T,target,clip);assert.equal(clip.frameCount,1236);player.apply(0);player.apply(41);player.reset();assert.equal(rig.position.length(),0);data.frames[350]={...data.frames[350],joints:{}};assert.throws(()=>importM3Clip(data));console.log(JSON.stringify({gestureStudyFrames:301,asymmetric,maxTipDelta,syntheticImportFixture:true,realM3Playable:false}));

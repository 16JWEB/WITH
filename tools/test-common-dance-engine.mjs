import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import * as T from 'three';
import {loadDanceMaster,SHARED_DANCE_MASTERS} from '../world/shared-dance-masters.mjs';
import {bakeArrestReference} from '../world/arrest-reference-retarget.mjs';
import {restoreArrestKneeV005} from '../world/arrest2-knee-v005-admin.mjs';
import {createDancePose} from '../world/common-dance-engine.mjs';
import {danceRigProfile,registerDanceRigProfile} from '../world/dance-rig-profiles.mjs';
import {makeLimb} from '../world/rig-v3.js';

const requests=new Map();
globalThis.fetch=async input=>{
 const url=new URL(input);const path=new URL(url);path.search='';
 requests.set(path.href,(requests.get(path.href)??0)+1);
 try{const data=await fs.readFile(path);return new Response(data);}catch{return new Response(null,{status:404});}
};
const sha=bytes=>crypto.createHash('sha256').update(new Uint8Array(bytes)).digest('hex');
const [a,b]=await Promise.all([loadDanceMaster('arrest2'),loadDanceMaster('arrest2')]);
assert.equal(a,b);
assert.equal(a.clip.count,2472);
assert.equal(sha(a.raw),'a2f3f85e4d5529374b126cfa6cf754f8064c1b712f14c5bc26b27d3741f09c9f');
const baked=bakeArrestReference(T,a.clip,danceRigProfile('leni').referenceRest);
assert.equal(baked.byteLength,1180032);
// Exact baseline at main 856acdf before removing the generated Leni asset.
assert.equal(sha(baked),'718a777e8fca5b6c926efe47d1e3cf7978a1bc21671c028488245be8de50eed8');
assert.equal(restoreArrestKneeV005(baked,'leni').byteLength,baked.byteLength);
assert.equal(sha(await fs.readFile(new URL('../world/assets/motion/leni-arrest2.motion',import.meta.url))),sha(baked),'Retained legacy file must be the exact baseline; current runtime does not request it.');
const material=new T.MeshStandardMaterial();
function compact(){
 const parent=new T.Group(),rig=new T.Group();parent.add(rig);
 const limbs=[-1,1].map(side=>{const arm=makeLimb(T,material,{side,kind:'arm'}),leg=makeLimb(T,material,{side,kind:'leg'});rig.add(arm.group,leg.group);return {side,arm,leg};});
 parent.updateMatrixWorld(true);return {parent,original:rig,limbs};
}
const snap=rig=>rig.limbs.flatMap(l=>[...l.arm.bones,...l.leg.bones]).flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
for(const id of Object.keys(SHARED_DANCE_MASTERS)){
 const first=compact(),second=compact(),baseline=snap(first),other=snap(second);
 const [left,right]=await Promise.all([first,second].map(rig=>createDancePose(T,{id,characterId:'usagi',...rig,groundHeightAt:()=>0,rootTravel:false})));
 assert.equal(left.duration,right.duration);assert(Math.abs(left.duration-SHARED_DANCE_MASTERS[id].duration)<1e-5);
 for(const t of [0,.1,1,3,left.duration*.5,left.duration-.05,0]){
  left.apply(t);right.apply(t);assert.deepEqual(snap(first),snap(second));assert(snap(first).every(Number.isFinite));
  for(const l of first.limbs)for(const bone of [...l.arm.bones,...l.leg.bones])assert(Math.abs(bone.quaternion.lengthSq()-1)<1e-5);
 }
 left.dispose();right.dispose();assert.deepEqual(snap(first),baseline);assert.deepEqual(snap(second),other);
}
assert([...requests].filter(([key])=>key.endsWith('.motion')).every(([,n])=>n===1),'duplicate source request');
// A new rig uses its own names and proportions with the same four masters.
const custom=new T.Group(),floorRoot=new T.Group();floorRoot.add(custom);
const mapping={};
function joint(key,parent,position){const bone=new T.Bone();bone.name='Custom_'+key;bone.position.fromArray(position);parent.add(bone);mapping[key]=bone.name;return bone;}
const hips=joint('pelvis',custom,[0,1.1,0]),chest=joint('chest',hips,[0,.48,0]);
const neck=joint('neck',chest,[0,.18,0]);joint('head',neck,[0,.11,0]);
for(const side of ['L','R']){
 const sign=side==='L'?1:-1;
 const arm=joint('upperArm'+side,chest,[sign*.18,.1,0]),elbow=joint('lowerArm'+side,arm,[sign*.31,-.1,0]);
 const wrist=joint('hand'+side,elbow,[sign*.26,-.07,0]);
 for(const [i,name] of ['Thumb','Index','Middle','Ring','Pinky'].entries()){
  let prev=wrist;for(let j=1;j<=3;j++)prev=joint(name+j+side,prev,j===1?[sign*.06,0,(i-2)*.025]:[sign*.04,0,0]);
 }
 const thigh=joint('thigh'+side,hips,[sign*.12,0,0]),shin=joint('shin'+side,thigh,[0,-.51,.02]);
 const foot=joint('foot'+side,shin,[0,-.47,-.02]);joint('toe'+side,foot,[0,-.04,.16]);
}
custom.updateWorldMatrix(true,true);
registerDanceRigProfile('new-humanoid',{family:'humanoid',mapping,axes:{mode:'native-bind',upperArmL:[1,-.32,0]},body:{mode:'native-lengths'},fingers:{mode:'canonical-30'},contact:{mode:'mesh-sole'},clearance:{enabled:true}});
assert.equal(danceRigProfile('new-humanoid').mapping.pelvis,'Custom_pelvis');
assert.throws(()=>registerDanceRigProfile('new-humanoid',{family:'humanoid'}));
const initial=new Map();custom.traverse(b=>{if(b.isBone)initial.set(b,{p:b.position.clone(),q:b.quaternion.clone()});});
for(const id of Object.keys(SHARED_DANCE_MASTERS)){
 const pose=await createDancePose(T,{id,characterId:'new-humanoid',original:custom,floorRoot,groundHeightAt:()=>0});
 for(const t of [0,1,8.9,pose.duration-.01]){pose.apply(t);for(const [bone,rest] of initial){assert(Number.isFinite(bone.quaternion.lengthSq()));if(bone!==hips)assert(bone.position.distanceTo(rest.p)<1e-8);}}
 pose.dispose();for(const [bone,rest] of initial){assert.deepEqual(bone.position.toArray(),rest.p.toArray());assert.deepEqual(bone.quaternion.toArray(),rest.q.toArray());}
}
console.log(JSON.stringify({status:'pass',leniBytes:baked.byteLength,leniSHA256:sha(baked),adminSHA256:sha(restoreArrestKneeV005(baked,'leni')),sharedDances:Object.keys(SHARED_DANCE_MASTERS),sourceRequests:Object.fromEntries(requests)}));

import {execFileSync} from 'node:child_process';

import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import {unpackApprenticeWalker} from '../world/apprentice-walker-unpack.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {decodeSharedDance,resolveDanceSkeleton} from '../world/shared-dance-retarget.mjs';
import {bindSharedLandmarkPose} from '../world/firestarter-motion.mjs';
import {createDancePose} from '../world/common-dance-engine.mjs';
import {danceRigProfile} from '../world/dance-rig-profiles.mjs';
const [dep,candidate]=process.argv.slice(2);
const load=p=>import(pathToFileURL(path.join(dep,'three',p)).href);
const T=await load('build/three.module.js');
const {Parser}=await load('examples/jsm/libs/mmdparser.module.js');
const {MMDLoader}=await load('examples/jsm/loaders/MMDLoader.js');
const {unzipSync}=await load('examples/jsm/libs/fflate.module.js');
const repo=path.resolve(import.meta.dirname,'..');
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
async function makeRig(file){
 if(file==='vrm-apprentice'){
  const b=zlib.gunzipSync(await fs.readFile(path.join(repo,'world/assets/academy-apprentice-pixal-walker-v5.wpk.gz')));
  const glb=unpackApprenticeWalker(ab(b));const size=new DataView(glb).getUint32(12,true);
  const spec=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,size)));
  const joint=new Set(spec.skins.flatMap(s=>s.joints));const g=new T.Group(),parent=new T.Group();parent.add(g);
  const nodes=spec.nodes.map((v,i)=>{const n=joint.has(i)?new T.Bone():new T.Group();n.name=v.name??'';if(v.matrix)new T.Matrix4().fromArray(v.matrix).decompose(n.position,n.quaternion,n.scale);else{if(v.translation)n.position.fromArray(v.translation);if(v.rotation)n.quaternion.fromArray(v.rotation);if(v.scale)n.scale.fromArray(v.scale);}return n;});
  spec.nodes.forEach((v,i)=>{for(const j of v.children??[])nodes[i].add(nodes[j]);});
  for(const j of spec.scenes[spec.scene??0].nodes)g.add(nodes[j]);parent.updateMatrixWorld(true);return {g,parent};
 }
 const q=unzipSync(new Uint8Array(await fs.readFile(path.join(repo,'world/assets/character-test',file))));
 const pmx=new Parser().parsePmx(ab(q[Object.keys(q).find(k=>k.toLowerCase().endsWith('.pmx'))]),true);
 const geom=new MMDLoader().meshBuilder.geometryBuilder.build(pmx);
 const spec=geom.bones;
 const nodes=spec.map(b=>{const x=new T.Bone();x.name=b.name;x.position.fromArray(b.pos);return x;});
 const g=new T.Group(),parent=new T.Group();parent.add(g);
 spec.forEach((b,i)=>(b.parent>=0?nodes[b.parent]:g).add(nodes[i]));geom.dispose();parent.updateMatrixWorld(true);
 return {g,parent};
}


import {createNeonKneeAccent,neonKneeAccentWeight} from '../world/neon-knee-accent.mjs';
import {makeLimb} from '../world/rig-v3.js';
const names={leni:'Leni.zip',felix:'Summer Fest_Felix.zip',apprentice:'vrm-apprentice'};
async function fixture(id,characterId){
 const compact=characterId==='usagi';
 const {g,parent}=compact?(()=>{const g=new T.Group(),parent=new T.Group();parent.add(g);return {g,parent};})():await makeRig(names[characterId]);
 const mat=compact?new T.MeshBasicMaterial():null;
 const limbs=compact?[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})})):null;
 if(limbs)for(const l of limbs)g.add(l.arm.group,l.leg.group);
 if(characterId==='apprentice')g.rotation.y=Math.PI;else if(!compact)parent.scale.setScalar(.14);
 parent.updateMatrixWorld(true);
 const profile=danceRigProfile(characterId),f=path.join(repo,'world/assets/motion',id+'-walkoff-023');
 const clip=decodeSharedDance(ab(await fs.readFile(f+'.motion')));
 const support=await fs.readFile(f+'-support.bin');
 Object.assign(clip,{support:new Uint8Array(support.buffer,support.byteOffset+8,support.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'});
 const base=bindSharedLandmarkPose(T,{original:g,characterId,limbs,clip,floorRoot:parent,groundHeightAt:()=>0});
 const m=resolveDanceSkeleton(g,profile.mapping).mapping;
 const legs=compact?[limbs[1].leg.bones,limbs[0].leg.bones]:
   ['L','R'].map(side=>['thigh','shin','foot'].map(k=>m[k+side]));
 const apply=createNeonKneeAccent(T,{id,original:g,characterId,limbs});
 assert(typeof apply==='function');
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const sample=()=>{
  const p=legs.map(leg=>leg.map(b=>b.getWorldPosition(V())));
  const across=p[0][0].clone().sub(p[1][0]);across.y=0;across.normalize();
  const kneeGap=p[0][1].clone().sub(p[1][1]).dot(across);
  const feetGap=p[0][2].clone().sub(p[1][2]).dot(across);
  return {p,ratio:kneeGap/feetGap,kneeGap,feetGap,
   hips:p.map(x=>x[0]),foot:p.map(x=>x[2]),q:legs.map(x=>x[2].getWorldQuaternion(Q())),
   lengths:p.map(x=>[x[0].distanceTo(x[1]),x[1].distanceTo(x[2])]),
   bend:p.map(x=>180-x[0].clone().sub(x[1]).angleTo(x[2].clone().sub(x[1]))*180/Math.PI)};
 };
 const result={id,characterId,frames:[],maxHipM:0,maxFootM:0,maxFootDeg:0,maxLenM:0,maxBendDeg:0,maxKneeShiftM:0};
 for(let f=1125;f<=1156;f++){
  const t=f/60;base.apply(t);const before=sample(),ok=apply(t),after=sample();
  if(neonKneeAccentWeight(t)===0)assert.deepEqual(before,after);
  result.maxHipM=Math.max(result.maxHipM,...after.hips.map((p,i)=>p.distanceTo(before.hips[i])));
  result.maxFootM=Math.max(result.maxFootM,...after.foot.map((p,i)=>p.distanceTo(before.foot[i])));
  result.maxFootDeg=Math.max(result.maxFootDeg,...after.q.map((q,i)=>q.angleTo(before.q[i])*180/Math.PI));
  result.maxLenM=Math.max(result.maxLenM,...after.lengths.flatMap((x,i)=>x.map((v,j)=>Math.abs(v-before.lengths[i][j]))));
  result.maxBendDeg=Math.max(result.maxBendDeg,...after.bend.map((x,i)=>Math.abs(x-before.bend[i])));
  result.maxKneeShiftM=Math.max(result.maxKneeShiftM,...after.p.map((x,i)=>x[1].distanceTo(before.p[i][1])));
  result.frames.push({f,t,ok,beforeRatio:before.ratio,afterRatio:after.ratio,beforeGap:before.kneeGap,afterGap:after.kneeGap,bend:after.bend});
 }
 assert(result.maxHipM<1e-8&&result.maxFootM<.00003&&result.maxFootDeg<.001&&result.maxLenM<1e-8&&result.maxBendDeg<.01,JSON.stringify(result));
 return result;
}
const results=[];
for(const role of ['duet-a','duet-b'])for(const char of ['leni','felix','apprentice','usagi'])results.push(await fixture(role,char));
console.log(JSON.stringify(results,null,2));

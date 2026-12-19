import {createNeonBOpeningUpright} from '../world/neon-b-opening-upright.mjs';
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


import {makeLimb} from '../world/rig-v3.js';
const f='world/assets/motion/duet-b-walkoff-023';
const base=execFileSync('git',['show','94854fe:'+f+'.motion'],{cwd:repo,maxBuffer:10*1024*1024});
const edit=base;
const support=await fs.readFile(path.join(repo,f+'-support.bin'));
const report=[];
for(const [id,file] of [['leni','Leni.zip'],['felix','Summer Fest_Felix.zip'],['apprentice','vrm-apprentice'],['usagi',null]]){
 const ctl=[],compact=id==='usagi';
 for(const data of [base,edit]){
  const {g,parent}=compact?(()=>{const g=new T.Group(),parent=new T.Group();parent.add(g);return {g,parent};})():await makeRig(file);
  const mat=compact?new T.MeshBasicMaterial():null;
  const limbs=compact?[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})})):null;
  if(limbs)for(const l of limbs)g.add(l.arm.group,l.leg.group);
  if(id==='apprentice')g.rotation.y=Math.PI;else if(!compact)parent.scale.setScalar(.14);
  parent.updateMatrixWorld(true);
  const m=resolveDanceSkeleton(g,danceRigProfile(id).mapping).mapping;
  const keys=compact?null:['pelvis','upperArmL','upperArmR','head','footL','footR'];
  const sample=()=>{
    const n=keys?keys.map(k=>m[k].getWorldPosition(new T.Vector3())):
      [g,limbs[0].arm.bones[0],limbs[1].arm.bones[0],g,limbs[0].leg.bones[2],limbs[1].leg.bones[2]].map(x=>x.getWorldPosition(new T.Vector3()));
    const d=n[1].clone().lerp(n[2],.5).sub(n[0]);
    return {n, angle:Math.atan2(Math.hypot(d.x,d.z),d.y)*180/Math.PI,signedLateral:Math.atan2(d.x,d.y)*180/Math.PI};
  };
  const clip={...decodeSharedDance(ab(data)),support:new Uint8Array(support.buffer,support.byteOffset+8,support.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:true};
  const pose=bindSharedLandmarkPose(T,{original:g,characterId:id,limbs,clip,floorRoot:parent,groundHeightAt:()=>0});
  const assist=ctl.length?createNeonBOpeningUpright(T,{original:g,characterId:id}):null;
  ctl.push({pose,sample,assist});
 }
 const at=(t)=>ctl.map(({pose,sample,assist})=>{assist?.restore();pose.apply(t);assist?.apply(t);return sample();});
 const first=at(.9);
 let feet=0,reveal=0;
 for(let f=0;f<=125;f++){
   const [a,b]=at(f/60);
   feet=Math.max(feet,...[4,5].map(i=>a.n[i].distanceTo(b.n[i])));
   if(f>=86) reveal=Math.max(reveal,...a.n.map((p,i)=>p.distanceTo(b.n[i])));
 }
 at(24);const repeated=at(.9);
 const repeat=Math.max(...repeated[1].n.map((p,i)=>p.distanceTo(first[1].n[i])));
 assert(feet<1e-7&&reveal<1e-7&&repeat<1e-7, JSON.stringify({id,feet,reveal,repeat}));
 report.push({id,atPointNineDegrees:first.map(s=>s.angle),lateralDegrees:first.map(s=>s.signedLateral),feet,reveal,repeat,headWorldX:first[1].n[3].x-first[0].n[3].x, enabled:!!ctl[1].assist});
 ctl.forEach(g=>g.pose.dispose());
}
console.log(JSON.stringify(report,null,2));

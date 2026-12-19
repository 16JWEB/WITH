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

const base=execFileSync('git',['show','0696d22930019112399409d8787edc13922d4e1a:world/assets/motion/duet-b-walkoff-023.motion'],{cwd:repo,maxBuffer:10*1024*1024});
const edit=await fs.readFile(candidate);
const contact=await fs.readFile(path.join(repo,'world/assets/motion/duet-b-walkoff-023-support.bin'));
const report=[];
for(const [id,file] of [['leni','Leni.zip'],['felix','Summer Fest_Felix.zip'],['apprentice','vrm-apprentice']]){
 const ctl=[];
 for(const data of [base,edit]){
  const {g,parent}=await makeRig(file);if(id==="apprentice")g.rotation.y=Math.PI;else parent.scale.setScalar(.14);parent.updateMatrixWorld(true);
  const profile=danceRigProfile(id);
  const clip={...decodeSharedDance(ab(data)),support:new Uint8Array(contact.buffer,contact.byteOffset+8,contact.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:true};
  const pose=bindSharedLandmarkPose(T,{original:g,characterId:id,clip,floorRoot:parent,groundHeightAt:()=>0});
  const m=resolveDanceSkeleton(g,profile.mapping).mapping;
  ctl.push({pose,m});
 }
 const meters=[];
 for(let f=91;f<=206;f++){
  const d=ctl.map(({pose,m})=>{pose.apply(f/60);return ['pelvis','head','footL','footR'].map(k=>m[k].getWorldPosition(new T.Vector3()));});
  meters.push({f,lateral:d[1][0].x-d[0][0].x,feet:[d[1][2].distanceTo(d[0][2]),d[1][3].distanceTo(d[0][3])],feetY:[d[1][2].y-d[0][2].y,d[1][3].y-d[0][3].y]});
 }
 const motion=meters.filter(m=>m.f>=141&&m.f<=162).reduce((s,m)=>s+m.lateral,0)/22;
 const maxFeet=Math.max(...meters.flatMap(m=>m.feet));const maxY=Math.max(...meters.flatMap(m=>m.feetY.map(Math.abs)));
 assert(motion<-.045);assert(maxY<.01&&maxFeet<.02);
 report.push({id,midRevealWorldX:motion,maxFootWorldDelta:maxFeet,maxFootHeightDelta:maxY,range:[91,206]});
 ctl.forEach(g=>g.pose.dispose());
}
console.log(JSON.stringify(report,null,2));

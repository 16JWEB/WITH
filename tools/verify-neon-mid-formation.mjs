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


import {createNeonMidFormation} from '../world/neon-mid-formation.mjs';
const roles=['duet-a','duet-b'];
const sources={};
for(const id of roles){
 const filename=path.join(repo,'world/assets/motion',id+'-walkoff-023');
 const ct=await fs.readFile(filename+'-support.bin');
 sources[id]={...decodeSharedDance(ab(await fs.readFile(filename+'.motion'))),support:new Uint8Array(ct.buffer,ct.byteOffset+8,ct.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'};
}
const specs={leni:'Leni.zip',felix:'Summer Fest_Felix.zip',apprentice:'vrm-apprentice'};
async function poseFixture(id,character,edit){
 const {g,parent}=await makeRig(specs[character]);if(character==='apprentice')g.rotation.y=Math.PI;else parent.scale.setScalar(.14);
 parent.position.z=id==='duet-b'?-.62:0;parent.updateMatrixWorld(true);
 const profile=danceRigProfile(character);
 const clip=sources[id];
 const pose=bindSharedLandmarkPose(T,{original:g,characterId:character,clip,floorRoot:parent,groundHeightAt:()=>0});
 const m=resolveDanceSkeleton(g,profile.mapping).mapping;
 const adjust=edit?createNeonMidFormation(T,{id,original:g,characterId:character,stageYaw:0}):null;return t=>{pose.apply(t);adjust?.(t);return ['pelvis','footL','footR'].map(key=>m[key].getWorldPosition(new T.Vector3()).toArray());};
}
let out=[];
for(const pair of [['leni','felix'],['felix','leni'],['apprentice','leni'],['leni','apprentice']]){
 const run=await Promise.all([false,true].map(edit=>Promise.all(roles.map((r,i)=>poseFixture(r,pair[i],edit)))));
 let prev=null,deltas=[],soleHeightChange=0;
 for(let f=825;f<=987;f++){
  const pose=run.map(c=>c.map(sample=>sample(f/60)));
  const gap=pose.map(p=>p[0][0][2]-p[1][0][2]); if(f<836||f>=984)assert.deepEqual(pose[0],pose[1]);
  let feet=[];
  if(prev)for(let side=0;side<2;side++)for(let k=1;k<=2;k++){
    let c=sources[roles[side]].support[f*3+k-1];
    if(c<80)continue;soleHeightChange=Math.max(soleHeightChange,Math.abs(pose[0][side][k][1]-pose[1][side][k][1]));
    const moves=pose.map((set,i)=>Math.abs(set[side][k][2]-prev[i][side][k][2]));
    feet.push([roles[side],k,...moves,c]);
  }
  for(let side=0;side<2;side++)assert(Math.abs(pose[1][side][0][0]-pose[0][side][0][0])<1e-9);
  deltas.push({t:f/60,gap,feet});
  prev=pose;
 }
 const window=deltas.filter(x=>x.t>=14.70&&x.t<=15.10);
 const mean=n=>window.reduce((a,b)=>a+Math.abs(b.gap[n]),0)/window.length;
 out.push({pair,meanDepthM:[mean(0),mean(1)],samples:window.filter((_,i)=>i%6===0),soleHeightChange,top:deltas.flatMap(d=>d.feet.map(x=>[d.t,...x])).sort((a,b)=>(b[4]-b[3])-(a[4]-a[3])).slice(0,8)});
}
console.log(JSON.stringify(out,null,2));




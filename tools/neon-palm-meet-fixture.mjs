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
const names={leni:'Leni.zip',felix:'Summer Fest_Felix.zip',apprentice:'vrm-apprentice'};
export async function make(id,character){
 const {g,parent}=await makeRig(names[character]);
 if(character==='apprentice')g.rotation.y=Math.PI;else parent.scale.setScalar(.14);
 if(id==='duet-b')parent.position.set(-.12,0,-.62);parent.updateMatrixWorld(true);
 const profile=danceRigProfile(character),f=path.join(repo,'world/assets/motion',id+'-walkoff-023');
 const clip=decodeSharedDance(ab(await fs.readFile(f+'.motion')));
 const support=await fs.readFile(f+'-support.bin');
 Object.assign(clip,{support:new Uint8Array(support.buffer,support.byteOffset+8,support.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'});
 const base=bindSharedLandmarkPose(T,{original:g,characterId:character,clip,floorRoot:parent,groundHeightAt:()=>0});
 const mid=createNeonMidFormation(T,{id,original:g,characterId:character,stageYaw:0});
 const m=resolveDanceSkeleton(g,profile.mapping).mapping;
 return {id,characterId:character,original:g,m,read(t){base.apply(t);mid?.(t);}};
}
export const get=(rig,key)=>rig.m[key].getWorldPosition(new T.Vector3());
export const pairs=[['leni','felix'],['felix','leni'],['apprentice','leni'],['leni','apprentice']];
export async function loadPair(chars){return Promise.all(chars.map((c,i)=>make(i?'duet-b':'duet-a',c)));}
if(process.argv.includes('--metrics')){
 const out=[];
 for(const chars of pairs){
   const rigs=await loadPair(chars),timeline=[];
   for(const t of [15.70,15.80,15.87,15.91,15.95,16.00,16.07,16.15]){
     rigs.forEach(r=>r.read(t));
     const x=rigs.map((r,i)=>['pelvis','chest','head','upperArm'+(i?'R':'L'),'lowerArm'+(i?'R':'L'),'hand'+(i?'R':'L'),'hand'+(i?'L':'R')].map(k=>get(r,k).toArray()));
     const sep=new T.Vector3().fromArray(x[0][3]).distanceTo(new T.Vector3().fromArray(x[1][3]));
     const gap=new T.Vector3().fromArray(x[0][5]).distanceTo(new T.Vector3().fromArray(x[1][5]));
     const arm=x.map(z=>new T.Vector3().fromArray(z[3]).distanceTo(new T.Vector3().fromArray(z[4]))+new T.Vector3().fromArray(z[4]).distanceTo(new T.Vector3().fromArray(z[5])));
     timeline.push({t,sep,gap,arm,x});
   }
   out.push({chars,timeline});
 }
 console.log(JSON.stringify(out,null,2));
}
export {T};

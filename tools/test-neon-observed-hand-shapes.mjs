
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
const [dep,base,report]=process.argv.slice(2);
const load=p=>import(pathToFileURL(path.join(dep,'three',p)).href);
const T=await load('build/three.module.js');
const {Parser}=await load('examples/jsm/libs/mmdparser.module.js');
const {MMDLoader}=await load('examples/jsm/loaders/MMDLoader.js');
const {unzipSync}=await load('examples/jsm/libs/fflate.module.js');
const repo=path.resolve(import.meta.dirname,'..');
const aud=JSON.parse(await fs.readFile(report,'utf8'));
globalThis.fetch=async url=>{
 const u=new URL(url);u.search='';
 try{return new Response(await fs.readFile(u));}catch(e){return new Response(null,{status:404});}
};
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
const delta=(a,b)=>Math.min(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z,a.w-b.w),Math.hypot(a.x+b.x,a.y+b.y,a.z+b.z,a.w+b.w));
const none=(a,b)=>delta(a,b)<1e-7;
const digit=/^(Thumb|Index|Middle|Ring|Pinky)[123][LR]$/;
const results=[];
for(const [characterId,file] of [['leni','Leni.zip'],['felix','Summer Fest_Felix.zip'],['apprentice','vrm-apprentice']]){
 for(const [role,id] of [['A','duet-a'],['B','duet-b']]){
  const rel='world/assets/motion/'+id+'-walkoff-023', raw=await fs.readFile(path.join(base,rel+'.motion')),
   curr=await fs.readFile(path.join(repo,rel+'.motion')), support=await fs.readFile(path.join(base,rel+'-support.bin'));
  const clip={...decodeSharedDance(ab(raw)),support:new Uint8Array(ab(support),8),rootTravelDepth:.63,headMarkersFromBvh:true};
  assert.equal(raw.length,curr.length);assert.deepEqual(raw.subarray(0,12),curr.subarray(0,12));
  assert.deepEqual(support,await fs.readFile(path.join(repo,rel+'-support.bin')));
  const active=aud[role].appliedRuns, all=active.flatMap(o=>Array.from({length:Math.ceil(60*(o.last-o.first))+1},(_,i)=>o.first+i/60));
  assert(all.length>0);
  const [u,v]=await Promise.all([makeRig(file),makeRig(file)]);
  const a=bindSharedLandmarkPose(T,{characterId,original:u.g,floorRoot:u.g,clip,groundHeightAt:()=>0});
  const b=await createDancePose(T,{id,characterId,original:v.g,floorRoot:v.g,groundHeightAt:()=>0});
  const map=(f)=>resolveDanceSkeleton(f.g,danceRigProfile(characterId).mapping).mapping;
  const p=map(u),q=map(v), names=Object.keys(p);
  const before=Object.fromEntries(names.map(n=>[n,q[n].quaternion.clone()]));
  let affected=0,max=0,armMax=0,bodyMax=0,wristMax=0,posMax=0;
  for(const t of all){
   a.apply(t);b.apply(t);
   for(const n of names){
    posMax=Math.max(posMax,p[n].position.distanceTo(q[n].position));
    if(!digit.test(n)){const d=p[n].quaternion.angleTo(q[n].quaternion)*180/Math.PI; if(n.startsWith('hand'))wristMax=Math.max(wristMax,d);else if(n.includes('Arm'))armMax=Math.max(armMax,d);else bodyMax=Math.max(bodyMax,d);continue;}
    const d=p[n].quaternion.angleTo(q[n].quaternion);
    assert(Number.isFinite(d));if(d>.005)affected++;max=Math.max(max,d);
   }
  }
  for(const t of [0,2,16,23]){
   a.apply(t);b.apply(t);for(const n of names)assert(none(p[n].quaternion,q[n].quaternion),n+' outside approved segment');
  }
  a.dispose();b.dispose();for(const n of names)assert(none(before[n],q[n].quaternion),n+' rest pose not restored');
  assert(bodyMax<.01&&posMax<1e-8,'Affected hips, pose translation or non-hand body');
  assert(armMax<4&&wristMax<4,'Collision solver displaced arm more than the review bound');
  assert(affected>0&&max>.01,'Observed hand changes did not reach runtime: '+characterId+' '+id);
  results.push({characterId,id,affectedJointFrames:affected,maxDegrees:Math.round(max*180/Math.PI*100)/100,armMax,wristMax,bodyMax,posMax,gapsExact:true,restoredOnStop:true,reviewedRuns:active.length});
 }
}
console.log(JSON.stringify(results));

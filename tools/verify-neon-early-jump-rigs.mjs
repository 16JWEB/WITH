import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {unpackApprenticeWalker} from '../world/apprentice-walker-unpack.mjs';
import {bindSharedLandmarkPose} from '../world/firestarter-motion.mjs';
import {resolveDanceSkeleton,decodeSharedDance} from '../world/shared-dance-retarget.mjs';
import {createNeonBJumpContact} from '../world/neon-b-jump-contact.mjs';
import {createStandingSoleSampler} from '../world/firestarter-standing-soles.mjs';
import {danceRigProfile} from '../world/dance-rig-profiles.mjs';
import {makeLimb} from '../world/rig-v3.js';
const [deps,candidateDir,out]=process.argv.slice(2);
const load=p=>import(pathToFileURL(path.join(deps,'three',p)).href);
const T=await load('build/three.module.js');
const {Parser}=await load('examples/jsm/libs/mmdparser.module.js');
const {MMDLoader}=await load('examples/jsm/loaders/MMDLoader.js');
const {unzipSync}=await load('examples/jsm/libs/fflate.module.js');
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const motionDir='world/assets/motion';
const filenames={leni:'Leni.zip',felix:'Summer Fest_Felix.zip'};
const repo=path.resolve(import.meta.dirname,'..');
const root=()=>new T.Group();
const vec=()=>new T.Vector3();
const span=[445,496];
async function fixture(characterId,id,bytes){
 const stage=root(),floorRoot=root();
 stage.add(floorRoot);
 let original,limbs=null;
 if(characterId==='usagi'){
  original=root();const mat=new T.MeshBasicMaterial();
  limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));
  for(const l of limbs)original.add(l.arm.group,l.leg.group);
 }else if(characterId==='apprentice'){
  original=root();original.rotation.y=Math.PI;
  const raw=zlib.gunzipSync(await fs.readFile(path.join(repo,'world/assets/academy-apprentice-pixal-walker-v5.wpk.gz')));
  const glb=unpackApprenticeWalker(ab(raw)),size=new DataView(glb).getUint32(12,true);
  const spec=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,size)));
  const joint=new Set(spec.skins.flatMap(s=>s.joints));
  const nodes=spec.nodes.map((v,i)=>{const n=joint.has(i)?new T.Bone():root();n.name=v.name??'';if(v.matrix)new T.Matrix4().fromArray(v.matrix).decompose(n.position,n.quaternion,n.scale);else{if(v.translation)n.position.fromArray(v.translation);if(v.rotation)n.quaternion.fromArray(v.rotation);if(v.scale)n.scale.fromArray(v.scale);}return n;});
  spec.nodes.forEach((v,i)=>{for(const j of v.children??[])nodes[i].add(nodes[j]);});
  for(const j of spec.scenes[spec.scene??0].nodes)original.add(nodes[j]);
 }else{
  floorRoot.scale.setScalar(.14);
  const q=unzipSync(new Uint8Array(await fs.readFile(path.join(repo,'world/assets/character-test',filenames[characterId]))));
  const pmx=new Parser().parsePmx(ab(q[Object.keys(q).find(k=>k.toLowerCase().endsWith('.pmx'))]),true);
  const geom=new MMDLoader().meshBuilder.geometryBuilder.build(pmx);
  original=new T.SkinnedMesh(geom,new T.MeshBasicMaterial());
  const bones=geom.bones.map(r=>{const n=new T.Bone();n.name=r.name;n.position.fromArray(r.pos);return n;});
  geom.bones.forEach((r,i)=>(r.parent>=0?bones[r.parent]:original).add(bones[i]));
  original.updateMatrixWorld(true);original.bind(new T.Skeleton(bones));
 }
 floorRoot.add(original); stage.updateMatrixWorld(true);
 const profile=danceRigProfile(characterId),m=resolveDanceSkeleton(original,profile.mapping).mapping;
 const chains=limbs?[limbs[1],limbs[0]].map(l=>l.leg.bones.slice(0,3)):
   ['L','R'].map(side=>['thigh','shin','foot'].map(b=>m[b+side]));
 const hip=limbs?original:m.pelvis;
 assert(hip&&chains.flat().every(Boolean),characterId);
 const sole=limbs?(i=>{
  const skin=limbs[i===0?1:0].leg.skin;
  let low=Infinity;const v=vec();
  for(let j=0;j<skin.geometry.attributes.position.count;j+=3)low=Math.min(low,skin.getVertexPosition(j,v).applyMatrix4(skin.matrixWorld).y);
  return low;
 }):original.isSkinnedMesh?createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true}):null;
 const s=await fs.readFile(path.join(repo,motionDir,id+'-walkoff-023-support.bin'));
 const clip={...decodeSharedDance(ab(bytes)),support:new Uint8Array(s).slice(8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'};
 const args={original,characterId,limbs,floorRoot,groundHeightAt:()=>0,rootTravel:true,clip};
 const pose=bindSharedLandmarkPose(T,args),contact=id==='duet-b'?createNeonBJumpContact(T,args):null;
 const get=b=>b.getWorldPosition(vec());
 const sample=f=>{
  pose.apply(f/60);contact?.(f/60);stage.updateMatrixWorld(true,true);
  return {f,hip:get(hip).toArray(),legs:chains.map(([h,k,a])=>{
    const hv=get(h),kv=get(k),av=get(a),t=kv.clone().sub(hv),s=av.clone().sub(kv);
    return {hip:hv.toArray(),knee:kv.toArray(),ankle:av.toArray(),flex:t.angleTo(s)*180/Math.PI,thigh:t.length(),shin:s.length()};
  }),sole:sole?[sole(0),sole(1)]:null};
 };
 sample(0);
 const frames=[];for(let f=span[0];f<=span[1];f++)frames.push(sample(f));
 pose.dispose();
 return frames;
}
function inspect(r){
 const active=r.filter(p=>p.f>=465&&p.f<=480),groundStart=r.find(p=>p.f===461),anchor=r.find(p=>p.f===470);
 return {pelvisLift:Math.max(...active.map(p=>p.hip[1]))-groundStart.hip[1],
         minFootPeak:!anchor.sole?null:Math.max(...active.map(p=>Math.min(...p.sole))),
         at470:{hip:anchor.hip,flex:anchor.legs.map(l=>l.flex),sole:anchor.sole,ankleZMinusKnee:anchor.legs.map(l=>l.ankle[2]-l.knee[2])}};
}
const report=[];
for(const characterId of ['leni','felix','apprentice','usagi']){
 const row={characterId};
 for(const role of ['a','b']){
  const id='duet-'+role;
  const before=await fixture(characterId,id,await fs.readFile(path.join(repo,motionDir,id+'-walkoff-023.motion')));
  const after=await fixture(characterId,id,await fs.readFile(path.join(candidateDir,id+'-early-jump.motion')));
  let rootShift=0,boneDist=0;const windows=[];
  for(const [i,p] of before.entries()){
   const q=after[i];
   if(p.f<=464||p.f>=(role==="a"?478:481))assert.deepEqual(p,q,characterId+' '+role+' anchor '+p.f);
   rootShift=Math.max(rootShift,...[0,2].map(k=>Math.abs(p.hip[k]-q.hip[k])));
   for(const j of [0,1])for(const k of ['thigh','shin'])boneDist=Math.max(boneDist,Math.abs(p.legs[j][k]-q.legs[j][k]));
   if(p.f>=465&&p.f<=480&&p.sole&&Math.min(...p.sole)<-.005&&Math.min(...q.sole)<Math.min(...p.sole)-.003)windows.push(p.f);
  }
  assert(rootShift<1e-5&&boneDist<1e-5,JSON.stringify({characterId,role,rootShift,boneDist}));
  const earlier=inspect(before),later=inspect(after);
  assert.equal(windows.length,0,JSON.stringify({characterId,role,windows}));
  if(role==='a'){
   assert(later.at470.hip[1]-earlier.at470.hip[1]>.035&&later.at470.hip[1]-earlier.at470.hip[1]<.205);
   assert(later.at470.flex[1]-earlier.at470.flex[1]>4);
  }else{
   assert(Math.abs(later.pelvisLift-earlier.pelvisLift)<1e-8);
   for(const i of [0,1]){
    assert(later.at470.flex[i]-earlier.at470.flex[i]>12);
    assert(later.at470.ankleZMinusKnee[i]<earlier.at470.ankleZMinusKnee[i]);
   }
  }
  row[role]={before:earlier,after:later,rootShift,boneDist,badPenetration:windows};
 }
 report.push(row);
}
if(out)await fs.writeFile(out,JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));

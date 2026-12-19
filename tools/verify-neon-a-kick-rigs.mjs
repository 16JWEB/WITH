import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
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
const [deps,candidateDir,out,baselinePath]=process.argv.slice(2);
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
const span=[694,753];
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
const aPath=motionDir+'/duet-a-walkoff-023.motion';
const base=baselinePath?await fs.readFile(baselinePath):execFileSync('git',['show','9f0c814:'+aPath],{cwd:repo});
const candidate=await fs.readFile(candidateDir?path.join(candidateDir,'duet-a-kick.motion'):path.join(repo,aPath));
const report=[];
for(const characterId of ['leni','felix','apprentice','usagi']){
 const id='duet-a';
 const before=await fixture(characterId,id,base);
 const after=await fixture(characterId,id,candidate);
 const pick=(r,f)=>r.find(p=>p.f===f);
 const metrics=r=>[710,724,730].map(f=>{const p=pick(r,f),l=p.legs[0];return {f,ankleY:l.ankle[1],flex:l.flex,hipDistance:Math.hypot(...l.ankle.map((v,i)=>v-l.hip[i])),sole:p.sole};});
 let groundedDrift=0,hipDrift=0,maxContactDrop=0,maxBoneDist=0;
 for(const [i,p] of before.entries()){
  const q=after[i];
  if(p.f<=699||p.f>=747) assert.deepEqual(p,q,characterId+' outside kick '+p.f);
  hipDrift=Math.max(hipDrift,Math.hypot(...p.hip.map((v,j)=>v-q.hip[j])));
  groundedDrift=Math.max(groundedDrift,Math.hypot(...p.legs[1].ankle.map((v,j)=>v-q.legs[1].ankle[j])));
  if(p.sole)maxContactDrop=Math.max(maxContactDrop,Math.min(0,p.sole[0])-q.sole[0]);
  for(const k of ['thigh','shin'])maxBoneDist=Math.max(maxBoneDist,Math.abs(p.legs[0][k]-q.legs[0][k]));
 }
 assert(hipDrift<.00001&&groundedDrift<.00001&&maxBoneDist<1e-8&&maxContactDrop<.001, characterId+' preserves support and rig morphology');
 const pre=metrics(before),post=metrics(after);
 assert(post[0].ankleY-pre[0].ankleY>.035,characterId+' higher swing');
 assert(post[1].flex-pre[1].flex>14&&pre[1].hipDistance-post[1].hipDistance>.025,characterId+' deeper tuck');
 report.push({characterId,before:metrics(before),after:metrics(after),hipDrift,groundedDrift,maxContactDrop,maxBoneDist});
}
console.log(JSON.stringify(report,null,2));
if(out)await fs.writeFile(out,JSON.stringify(report,null,2));

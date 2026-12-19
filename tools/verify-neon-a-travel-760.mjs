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
const names={leni:'Leni.zip',felix:'Summer Fest_Felix.zip',apprentice:'vrm-apprentice'};
async function fixture(id,character,file){
 const compact=character==='usagi';
 const {g,parent}=compact?(()=>{const g=new T.Group(),parent=new T.Group();parent.add(g);return {g,parent};})():await makeRig(names[character]);
 const mat=compact?new T.MeshBasicMaterial():null;
 const limbs=compact?[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})})):null;
 if(limbs)for(const l of limbs)g.add(l.arm.group,l.leg.group);
 if(character==='apprentice')g.rotation.y=Math.PI;else if(!compact)parent.scale.setScalar(.14);
 if(id==='duet-b')parent.position.set(-.12,0,-.62);parent.updateMatrixWorld(true);
 const profile=danceRigProfile(character),clip=decodeSharedDance(ab(await fs.readFile(file)));
 const support=await fs.readFile(path.join(repo,'world/assets/motion',id+'-walkoff-023-support.bin'));
 Object.assign(clip,{support:new Uint8Array(support.buffer,support.byteOffset+8,support.byteLength-8),rootTravelDepth:.63,headMarkersFromBvh:true,softWalkoffReach:id==='duet-b'});
 const bind=bindSharedLandmarkPose(T,{original:g,characterId:character,limbs,clip,floorRoot:parent,groundHeightAt:()=>0});
 const m=resolveDanceSkeleton(g,profile.mapping).mapping;
 const bones=compact?[g,limbs[1].leg.bones[2],limbs[0].leg.bones[2]]:[m.pelvis,m.footL,m.footR];
 const p=new T.Vector3();
 return {support,take:t=>{bind.apply(t);return bones.map(x=>x.getWorldPosition(p).toArray());}};
}
const filename=id=>path.join(repo,'world/assets/motion',id+'-walkoff-023.motion');
const checks=[];
for(const [A,B] of [['leni','felix'],['felix','leni'],['apprentice','leni'],['usagi','leni'],['leni','usagi']]){
 const r=await Promise.all([fixture('duet-a',A,filename('duet-a')),fixture('duet-a',A,candidate),fixture('duet-b',B,filename('duet-b'))]);
 let height=0,extra=0,peak=null,d=[];
 const selected=new Set([448,456,468,480,486,500,522,540,558,576,600,636,666,700,724,730]);
 for(let f=448;f<=730;f++){
    const [p,q,b]=r.map(z=>z.take(f/60));
    if(f<=451||f>=724)assert.deepEqual(p,q);
    const delta=q.map((pt,i)=>pt.map((x,k)=>x-p[i][k]));
    height=Math.max(height,...delta.map(x=>Math.abs(x[1])));
    const prev=d.at(-1);
    if(prev)for(let k=1;k<3;k++)if(Math.min(r[0].support[8+(f-1)*3+k-1],r[0].support[8+f*3+k-1])>=179){const v=Math.hypot(delta[k][0]-prev.delta[k][0],delta[k][2]-prev.delta[k][2]);if(v>extra){extra=v;peak={f,foot:k,frame:f/60,weight:r[0].support[8+f*3+k-1],increment:delta[k].map((x,a)=>x-prev.delta[k][a])};}}
    d.push({f,delta,A:[p[0],q[0]],B:b[0],pairGapX:[p[0][0]-b[0][0],q[0][0]-b[0][0]]});
 }
 assert(height<1e-6);
 const at=f=>d[f-448];
 const start=at(456),landing=at(486);
 const landDelta=(phase,i)=>landing.A[phase][i]-start.A[phase][i];
 const pairMin=[0,1].map(i=>Math.min(...d.filter(r=>r.f>=543&&r.f<=582).map(r=>r.pairGapX[i])));
 checks.push({A,B,verticalDeltaM:height,extraPlanarStrongSupportMPerFrame:extra,peak,
 landingXZBeforeAfter:[0,1].map(i=>[landDelta(i,0),landDelta(i,2)]),
 minGapXAt9p05_9p7:pairMin,
 initialGapX:start.pairGapX,
 samples:d.filter(x=>selected.has(x.f)).map(({f,A,B,pairGapX})=>({f,second:f/60,A,B,pairGapX}))});
}
console.log(JSON.stringify(checks,null,2));


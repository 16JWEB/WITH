import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {bindHumanoidFirestarter,attachFirestarterSupport} from '../world/firestarter-motion.mjs';
import {decodeSharedDance,resolveDanceSkeleton} from '../world/shared-dance-retarget.mjs';

const three=process.env.WITH_QA_THREE_DIR;
const local=part=>pathToFileURL(path.join(three,part)).href;
const T=await import(three?local('build/three.module.js'):'three');
const {MMDLoader}=await import(three?local('examples/jsm/loaders/MMDLoader.js'):'three/addons/loaders/MMDLoader.js');
const {unzipSync}=await import(three?local('examples/jsm/libs/fflate.module.js'):'three/addons/libs/fflate.module.js');
const unwrap=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const asset=name=>fs.readFileSync(new URL('../world/assets/'+name,import.meta.url));
const raw=decodeSharedDance(unwrap(asset('motion/firestarter-shared.motion')));
const clip=attachFirestarterSupport(raw,unwrap(asset('motion/firestarter-support.bin')),{adminR2:true});
assert.equal(clip.firestarterStableSoleHistory,true);
assert(!attachFirestarterSupport(raw,unwrap(asset("motion/firestarter-support.bin"))).firestarterStableSoleHistory);
const standing=[...Array.from({length:16},(_,i)=>i*4),126,288,360];
const protectedFrames=[384,626,714,756,825,850,876,912,930,954,960];
const probes=[...new Set([...standing,...protectedFrames])].sort((a,b)=>a-b);
const eps=1e-7;

for(const [id,file] of [['Leni','Leni.zip'],['Felix','Summer Fest_Felix.zip']]){
 const zip=unzipSync(asset('character-test/'+file)),name=Object.keys(zip).find(n=>n.toLowerCase().endsWith('.pmx'));
 const loader=new MMDLoader(),data=loader._getParser().parsePmx(unwrap(zip[name]),true);
 const run=(route,stance=true)=>{
  // Load the real native skeleton and weights without a renderer or textures.
  loader.meshBuilder.materialBuilder.build=()=>data.materials.map(m=>new T.MeshBasicMaterial({name:m.name}));
  const mesh=loader.meshBuilder.build(data,''),carrier=new T.Group(),group=new T.Group();
  carrier.add(group);group.add(mesh);group.scale.setScalar(.14);carrier.scale.setScalar(.9);
  carrier.updateMatrixWorld(true);
  const {mapping:m}=resolveDanceSkeleton(mesh);
  const b=bindHumanoidFirestarter(T,mesh,stance?clip:{...clip,firestarterStandingSoles:false},group,{rootTravel:false});
  const points=['pelvis','chest','footL','footR'];
  const sample=()=>{
   const values=[group.position.y];
   for(const key of points){
    const bone=m[key],p=carrier.worldToLocal(bone.getWorldPosition(new T.Vector3()));
    values.push(...p.toArray(),...bone.quaternion.toArray());
   }
   return values;
  };
  const move=n=>{carrier.position.set(.5*Math.sin(n/23),.24+.18*Math.sin(n/31),-.3);carrier.updateWorldMatrix(true,true);};
  const measured=new Map();
  if(route==='seek'){
   for(const n of probes){b.apply(n/60);carrier.updateMatrixWorld(true);measured.set(n,sample());}
  }else{
   for(let n=0;n<=960;n++){
    if(route==='translate')move(n);
    b.apply(n/60);carrier.updateMatrixWorld(true);
    if(!probes.includes(n))continue;
    const first=sample();
    if(route==='translate'){move(n+21);b.apply(n/60);carrier.updateMatrixWorld(true);}
    else {b.apply(n/60);carrier.updateMatrixWorld(true);}
    const repeat=sample();
    for(let k=0;k<first.length;k++)assert(Math.abs(first[k]-repeat[k])<eps,`${id} ${route} repeat changed pose at ${n/60}s entry ${k}: ${first[k]} vs ${repeat[k]}`);
    measured.set(n,first);
   }
  }
  b.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();return measured;
 };
 const seek=run('seek'),play=run('play'),translated=run('translate'),off=run('seek',false);
 for(const n of probes){
  const expected=seek.get(n);
  for(const [mode,actual] of [['sequential',play.get(n)],['translated parent',translated.get(n)],...(protectedFrames.includes(n)?[['protected mask off',off.get(n)]]:[])]){
   for(let k=0;k<expected.length;k++)assert(Math.abs(actual[k]-expected[k])<eps,`${id} ${mode} changed pose at ${n/60}s entry ${k}: ${actual[k]} vs ${expected[k]}`);
  }
 }
 console.log(`${id}: ${probes.length} native frames share pelvis/chest/feet/root pose across seek, sequential, repeat, translated carrier; protected motion unchanged`);
}

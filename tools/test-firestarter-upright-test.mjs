import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const repo=process.cwd();
const deps=process.env.WITH_TEST_DEPS;
const three=process.env.WITH_TEST_THREE;
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const b=await chromium.launch({headless:true,executablePath:process.env.WITH_TEST_CHROME,args:['--no-sandbox','--disable-gpu','--mute-audio']});
const page=await b.newPage();
const errs=[];
page.on('pageerror',e=>errs.push(e.message));
await page.route('http://with-upright.test/**',async r=>{
 const rel=decodeURIComponent(new URL(r.request().url()).pathname);
 if(rel==='/check')return r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'});
 if(rel.includes('..'))return r.abort();
 const f=rel.startsWith('/three/')?path.join(three,rel.slice(7)):path.join(repo,rel);
 try{const body=await fs.readFile(f);return r.fulfill({contentType:/\.m?js$/.test(f)?'application/javascript':f.endsWith('.png')?'image/png':'application/octet-stream',body});}catch{return r.fulfill({status:404,body:'not found'});}
});
try{
 await page.goto('http://with-upright.test/check');
 const report=await page.evaluate(async()=>{
  const T=await import('three'), {loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs'), {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');

  const {createWorldRig}=await import('/world/world-rig-v3.js');
  const {bindHumanoidFirestarter,bindLiveUsagiFirestarter,attachFirestarterSupport}=await import('/world/firestarter-motion.mjs');
  const {decodeSharedDance,resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
  const get=name=>fetch('/world/assets/motion/'+name).then(r=>r.arrayBuffer());
  const raw=decodeSharedDance(await get('firestarter-shared.motion')),support=await get('firestarter-support.bin');
  const candidate=attachFirestarterSupport(raw,support,{adminR2:true});
  if(attachFirestarterSupport(raw,support).firestarterUprightTest)throw Error('Public route changed');
  const previous={...candidate,firestarterUprightTest:false};
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),wp=o=>o.getWorldPosition(V());
  const result=[];
  for(const id of ['leni','felix','apprentice','usagi']){
   const scene=new T.Scene(),carrier=new T.Group();
   scene.add(carrier);let rig,limbs;
   if(id==='leni'||id==='felix'){
    rig=await loadOriginalPmx(T,await (await fetch('/world/assets/character-test/'+(id==='leni'?'Leni.zip':'Summer%20Fest_Felix.zip'))).blob());
    carrier.scale.setScalar(.14);carrier.add(rig);
   }else if(id==='apprentice'){
    const resp=await fetch('/world/assets/academy-apprentice-cotton-v1.glb.gz');
    const data=await new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {patchApprenticeBootJoints}=await import('/world/apprentice-boot-skin-patch.mjs');patchApprenticeBootJoints(data);
    const asset=await new GLTFLoader().parseAsync(data,'/world/assets/');rig=asset.scene;carrier.add(rig);
   }else{
    rig=new T.Group();carrier.add(rig);
    const a=[],f=[];
    for(const side of [-1,1]){const a0=new T.Group(),f0=new T.Group();a0.position.set(side*.63,.685,.015);f0.position.set(side*.265,.155,.035);rig.add(a0,f0);a.push(a0);f.push(f0);}
    limbs=createWorldRig(T,rig,new T.MeshStandardMaterial(),a,f,{heightAt:()=>0}).limbs;
   }
   scene.updateMatrixWorld(true);
   const {mapping:m}=resolveDanceSkeleton(rig);
   const feet=limbs?limbs.flatMap(l=>l.leg.bones):['thigh','shin','foot','toe'].flatMap(k=>[m[k+'L'],m[k+'R']]).filter(Boolean);
   const upper=limbs?limbs.flatMap(l=>l.arm.bones):['upperArmL','upperArmR','chest','head'].map(k=>m[k]);
   const arms=limbs?limbs.map(l=>l.arm.bones):['L','R'].map(side=>['upperArm','lowerArm','hand'].map(k=>m[k+side]));
   const pose=()=>{
    const ls=limbs?null:wp(m.upperArmL),rs=limbs?null:wp(m.upperArmR);
    const up=limbs?V().set(0,1,0).applyQuaternion(rig.getWorldQuaternion(Q())):ls.clone().lerp(rs,.5).sub(wp(m.pelvis)).normalize();
    const axis=limbs?V().set(1,0,0).applyQuaternion(rig.getWorldQuaternion(Q())):wp(m.thighL).sub(wp(m.thighR));
    axis.y=0;axis.normalize();
    const pitch=Math.atan2(up.z*axis.x-up.x*axis.z,up.y)*180/Math.PI;
    const bone=nodes=>nodes.map(o=>[wp(o),o.getWorldQuaternion(Q())]);
    return {pitch,feet:bone(feet),upper:bone(upper),arm:arms.flatMap(nodes=>nodes.slice(1).map((b,i)=>wp(b).sub(wp(nodes[i])).normalize()))};
   };
   const samples=Array.from({length:97},(_,i)=>i/6),play=clip=>limbs?bindLiveUsagiFirestarter(T,rig,limbs,clip):bindHumanoidFirestarter(T,rig,clip,carrier,{rootTravel:false});
   const base=play(previous),rows=samples.map(t=>{base.apply(t);return pose();});base.dispose();
   const test=play(candidate);
   let changes=0,maxLegPos=0,maxLegRot=0,maxArm=0,floor=0,lessBack=0,moreBack=0,before=0,after=0;
   for(let i=0;i<samples.length;i++){
    const t=samples[i],old=rows[i];test.apply(t);const now=pose();
    for(let j=0;j<feet.length;j++){
     maxLegPos=Math.max(maxLegPos,old.feet[j][0].distanceTo(now.feet[j][0]));
     maxLegRot=Math.max(maxLegRot,old.feet[j][1].angleTo(now.feet[j][1]));
    }
    for(let j=0;j<now.arm.length;j++)maxArm=Math.max(maxArm,old.arm[j].angleTo(now.arm[j]));
    const change=old.upper.some(([p,q],j)=>p.distanceTo(now.upper[j][0])>.001||q.angleTo(now.upper[j][1])>.01);
    if(t>=13.67&&change)floor++;
    if(t<13.34){
     if(change)changes++;
     before+=Math.max(0,-old.pitch);after+=Math.max(0,-now.pitch);
     if(now.pitch>old.pitch+.4)lessBack++;
     if(now.pitch<old.pitch-.4)moreBack++;
    }
   }
   test.dispose();result.push({id,changes,maxLegPos,maxLegRot,maxArm,floor,lessBack,moreBack,before,after});
  }
  return result;
 });
 console.log(JSON.stringify({report,errs}));
 for(const x of report){
  assert(x.changes>=8,'No upper-body correction on '+x.id);
  assert(x.after<x.before*.84,'Back lean did not improve '+x.id);
  assert(x.maxLegPos<.005,'Feet/legs shifted '+x.id);
  assert(x.maxLegRot<.015,'Legs twisted '+x.id);
  assert(x.maxArm<.30,'Arm directions changed too far '+x.id);
  assert.equal(x.floor,0,'Floor section changed '+x.id);
 }
 assert.deepEqual(errs,[]);
}finally{await b.close();}

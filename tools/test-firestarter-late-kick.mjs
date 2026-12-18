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
  const {repairFirestarterSource}=await import('/world/firestarter-source-repair.mjs');
  const {reduceFirestarterJitter}=await import('/world/firestarter-microjitter.mjs');
  const previous=reduceFirestarterJitter({...repairFirestarterSource({...raw,support:new Uint8Array(support,8),firestarterTorsoLevel:true,firestarterStandingSoles:true}),adminR2:true,firestarterStableSoleHistory:true,firestarterUprightTest:true});
  for(let f=0;f<raw.count;f++){
   for(let j=0;j<70;j++){
    const changed=candidate.positions.slice(f*210+j*3,f*210+j*3+3).some((v,k)=>v!==previous.positions[f*210+j*3+k]);
    if(changed&&(![12,14,18,19,20].includes(j)||!((f>731&&f<741)||(f>755&&f<767))))throw Error('Unexpected edit at '+f+' '+j);
   }
  }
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
   const sorted=limbs&&[...limbs].sort((a,b)=>b.side-a.side);
   const left=sorted?sorted[0].leg.bones:['thighL','shinL','footL'].map(k=>m[k]);
   const right=sorted?sorted[1].leg.bones:['thighR','shinR','footR'].map(k=>m[k]);
   const pose=()=>{
    const L=left.map(wp),R=right.map(wp);
    return {L,R,shin:R[2].clone().sub(R[1]).normalize()};
   };
   const samples=Array.from({length:56},(_,i)=>(722+i)/60),play=clip=>limbs?bindLiveUsagiFirestarter(T,rig,limbs,clip):bindHumanoidFirestarter(T,rig,clip,carrier,{rootTravel:false});
   const base=play(previous),rows=samples.map(t=>{base.apply(t);return pose();});base.dispose();
   const test=play(candidate);let oldStep=0,newStep=0,leftError=0,peakError=0,unchanged=0,prev=null;
   for(let i=0;i<samples.length;i++){
    const t=samples[i],f=722+i,old=rows[i];test.apply(t);const now=pose();
    if(i){oldStep=Math.max(oldStep,old.shin.angleTo(rows[i-1].shin));newStep=Math.max(newStep,now.shin.angleTo(prev.shin));}
    for(let j=0;j<3;j++)leftError=Math.max(leftError,now.L[j].distanceTo(old.L[j]));
    const difference=now.R[2].distanceTo(old.R[2]);
    if(f>=741&&f<=755)peakError=Math.max(peakError,difference);
    if(f<=731||f>=767)unchanged=Math.max(unchanged,difference);
    prev=now;
   }
   test.dispose();result.push({id,oldStep:oldStep*180/Math.PI,newStep:newStep*180/Math.PI,leftError,peakError,unchanged});
  }
  return result;
 });
 console.log(JSON.stringify({report,errs}));
 for(const x of report){
  assert(x.newStep<x.oldStep*.65,'Kick still snaps '+x.id);
  assert(x.leftError<.012,'Support leg moved '+x.id);
  assert(x.peakError<1e-7,'Apex changed '+x.id);
  assert(x.unchanged<1e-7,'Unrelated sequence changed '+x.id);
 }
 assert.deepEqual(errs,[]);
}finally{await b.close();}

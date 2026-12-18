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
await page.route('http://with-headbeat.test/**',async r=>{
 const rel=decodeURIComponent(new URL(r.request().url()).pathname);
 if(rel==='/check')return r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'});
 if(rel.includes('..'))return r.abort();
 const f=rel.startsWith('/three/')?path.join(three,rel.slice(7)):path.join(repo,rel);
 try{const body=await fs.readFile(f);return r.fulfill({contentType:/\.m?js$/.test(f)?'application/javascript':f.endsWith('.png')?'image/png':'application/octet-stream',body});}catch{return r.fulfill({status:404,body:'not found'});}
});
try{
 await page.goto('http://with-headbeat.test/check');
 const report=await page.evaluate(async()=>{
  const T=await import('three'), {loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs'), {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {createWorldRig}=await import('/world/world-rig-v3.js'),{createArrest2Pose}=await import('/world/arrest2-world-admin.js'),{arrestHeadBeat,ARREST_HEAD_BEAT_REVISION}=await import('/world/arrest2-head-beat-test.mjs'),{resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),wp=o=>o.getWorldPosition(V());
  const samples=[0,17.55,18.05,24.66,26.66,26.72,26.79,26.8,26.83,26.90,27.05,27.40,27.57,27.6,27.7,27.9,27.96,28,28.05,28.18,28.24,29.81,29.92,30,30.05,30.2,30.95,31.14,31.2,31.27,31.49,33.5,40];
  const result=[];
  for(const id of ['leni','felix','apprentice','usagi']){
   const scene=new T.Scene(),parent=new T.Group(),carrier=new T.Group();scene.add(parent);parent.add(carrier);let rig,limbs;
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
    for(const s of [-1,1]){const a0=new T.Group(),f0=new T.Group();a0.position.set(s*.63,.685,.015);f0.position.set(s*.265,.155,.035);rig.add(a0,f0);a.push(a0);f.push(f0);}
    limbs=createWorldRig(T,rig,new T.MeshStandardMaterial(),a,f,{heightAt:()=>0}).limbs;
   }
   scene.updateMatrixWorld(true);
   const m=resolveDanceSkeleton(rig).mapping;
   const arms=limbs?[...limbs].sort((a,b)=>b.side-a.side).map(l=>l.arm.bones):['L','R'].map(s=>['upperArm','lowerArm','hand'].map(k=>m[k+s]));
   const feet=limbs?limbs.map(l=>l.leg.bones[2]):[m.footL,m.footR];
   const part=[...arms.flat(),...feet].filter(Boolean);
   const pose=()=>part.map(o=>({p:wp(o),q:o.getWorldQuaternion(Q())}));
   const opt={parent,original:rig,characterId:id,limbs,groundHeightAt:()=>0,overheadReview:false,meshReview:false};
   const baseline=await createArrest2Pose(T,opt); const rows=[];
   for(const t of samples){baseline.apply(t);rows.push(pose());}
   baseline.dispose();
   const armed=await createArrest2Pose(T,{...opt,headBeatTest:true});
   if(armed.headBeatRevision!==ARREST_HEAD_BEAT_REVISION)throw Error('unbound '+id);
   let changes=0,feetError=0,outside=0,maxWristAngle=0,shoulder=0;
   for(const [i,t] of samples.entries()){
    armed.apply(t);const now=pose(),old=rows[i];const active=!!arrestHeadBeat(t);
    if(now.some(v=>![...v.p,...v.q].every(Number.isFinite)))throw Error('NaN '+id+' '+t);
    if(active){
     const wrist=Math.max(now[2].q.angleTo(old[2].q),now[5].q.angleTo(old[5].q));
     maxWristAngle=Math.max(wrist,maxWristAngle); if(wrist>.008)changes++;
     shoulder=Math.max(shoulder,now[0].p.distanceTo(old[0].p),now[3].p.distanceTo(old[3].p));
     for(let j=6;j<now.length;j++)feetError=Math.max(feetError,now[j].p.distanceTo(old[j].p));
    }else for(let j=0;j<now.length;j++)outside=Math.max(outside,now[j].p.distanceTo(old[j].p),now[j].q.angleTo(old[j].q));
   }
   armed.dispose();result.push({id,changes,feetError,outside,maxWristAngle,shoulder});
  }
  return result;
 });
 console.log(JSON.stringify({report,errs}));
 for(const x of report){
  assert(x.changes>=3,'Not visibly active on '+x.id);
  assert(x.maxWristAngle<.38,'Wrist twist too strong '+x.id);
  assert(x.feetError<.025,'Foot movement '+x.id);
  assert(x.shoulder<.018,'Shoulder movement '+x.id);
  assert(x.outside<.025,'Pose reset outside phrase '+x.id);
 }
 assert.deepEqual(errs,[]);
}finally{await b.close();}


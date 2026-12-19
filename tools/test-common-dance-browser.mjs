import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base=process.argv[2],evidence=process.argv[3],origin='http://127.0.0.1:8766';
if(!base)throw Error('Pass the baseline checkout path from before the common dance migration');
const vendor=path.dirname(path.dirname(createRequire(import.meta.url).resolve('three')));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1000,height:700}}); const errors=[];page.on('pageerror',e=>errors.push(e.message));
const html='<!doctype html><script type="importmap">{"imports":{"three":"/vendor/build/three.module.js","three/addons/":"/vendor/examples/jsm/"}}</script>';
await page.route(origin+'/**',async route=>{
 const p=decodeURIComponent(new URL(route.request().url()).pathname);
 if(p==='/')return route.fulfill({contentType:'text/html',body:'<iframe id="world" src="/review?admin=1"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow</script>'});
 if(p==='/review')return route.fulfill({contentType:'text/html',body:html});
 const target=p.startsWith('/vendor/')?path.join(vendor,p.slice(8)):p.startsWith('/before/')?path.join(base,p.slice(8)):p.startsWith('/after/')?path.join(root,p.slice(7)):null;
 if(!target)return route.fulfill({status:404});
 try{let data;try{data=await fs.readFile(target);}catch(e){if(!p.startsWith('/before/')||process.env.SPARSE_DANCE_BASELINE!=='1')throw e;data=await fs.readFile(path.join(root,p.slice(8)));}return route.fulfill({body:data,contentType:({'.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg'})[path.extname(target)]??'application/octet-stream'});}catch{return route.fulfill({status:404});}
});
try{
 await page.goto(origin+'/');const frame=page.frames().find(f=>f.url().includes('/review'));await frame.waitForLoadState('domcontentloaded');
 const result=await frame.evaluate(async()=>{
  const T=await import('three');const {loadOriginalPmx}=await import('/after/world/original-pmx-local-admin.mjs');
  const before=await import('/before/world/arrest2-world-admin.js');const after=await import('/after/world/common-dance-engine.mjs');
  const {arrestV006Enabled}=await import('/after/world/arrest2-v006-review.mjs');if(!arrestV006Enabled())throw Error('Administrator test gate inactive');
  const blob=await (await fetch('/after/world/assets/character-test/Leni.zip')).blob();
  async function model(){const original=await loadOriginalPmx(T,blob);const parent=new T.Group(),group=new T.Group();parent.add(group);group.add(original);group.scale.setScalar(.14);parent.scale.setScalar(.9);parent.updateMatrixWorld(true);return {original,parent,group,characterId:'leni',groundHeightAt:()=>0,overheadReview:false,meshReview:false};}
  const results=[];
  for(const id of ['arrest2','firestarter','duet-a','duet-b']){
   const old=await model(),next=await model();let oldPose;
   if(id==='arrest2')oldPose=await before.createArrest2Pose(T,old);
   else if(id==='firestarter'){const m=await import('/before/world/leni-firestarter-retarget-admin.mjs');const driver=m.createLeniFirestarter(T,{mesh:old.original,group:old.group,clip:await m.preloadLeniFirestarter(),externalClock:true,canAccess:()=>true,rootTravel:true});oldPose={duration:962/60,apply:t=>driver.sampleAt(t),dispose:()=>driver.dispose()};}
   else {const m=await import('/before/world/duet-motion-admin.mjs');oldPose=await m.createDuetPose(T,{id,...old,floorRoot:old.group});}
   const nextPose=await after.createDancePose(T,{id,...next,floorRoot:next.group});
   let maxPosition=0,maxQuat=0,maxWorld=0,count=0;
   const times=[...Array.from({length:Math.ceil(oldPose.duration*2)},(_,i)=>i*.5),...(id==='arrest2'?Array.from({length:121},(_,i)=>17+i/60):[]),oldPose.duration-.01,0];
   for(const t of times){oldPose.apply(t);nextPose.apply(t);old.parent.updateMatrixWorld(true);next.parent.updateMatrixWorld(true);
    const aa=old.original.skeleton.bones,bb=next.original.skeleton.bones;
    for(let i=0;i<aa.length;i++){maxPosition=Math.max(maxPosition,aa[i].position.distanceTo(bb[i].position));maxQuat=Math.max(maxQuat,Math.abs(aa[i].quaternion.x-bb[i].quaternion.x),Math.abs(aa[i].quaternion.y-bb[i].quaternion.y),Math.abs(aa[i].quaternion.z-bb[i].quaternion.z),Math.abs(aa[i].quaternion.w-bb[i].quaternion.w));maxWorld=Math.max(maxWorld,aa[i].getWorldPosition(new T.Vector3()).distanceTo(bb[i].getWorldPosition(new T.Vector3())));}count++;
   }
   oldPose.dispose();nextPose.dispose();results.push({id,count,maxPosition,maxQuat,maxWorld});
  }
  return results;
 });
 console.log(JSON.stringify({result,errors}));if(evidence){await fs.mkdir(path.dirname(evidence),{recursive:true});await fs.writeFile(evidence,JSON.stringify({result,errors},null,2));}assert.equal(errors.length,0);assert(result.every(r=>r.maxPosition<1e-8&&r.maxQuat<1e-8&&r.maxWorld<1e-8));
}finally{await browser.close();}

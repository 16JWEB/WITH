import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765',browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:960,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{const rel=new URL(route.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return route.abort();try{await route.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await route.abort();}});
await page.route(origin+'/__pmx_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
let report={ok:false};
try{
 await page.goto(origin+'/__pmx_test__');
 const actual=await page.evaluate(async()=>{
  const T=await import('three'),{loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs');
  const results=[];
  for(const [id,file] of [['leni','Leni.zip'],['felix','Summer%20Fest_Felix.zip']]){
   const response=await fetch('/world/assets/character-test/'+file);if(!response.ok)throw Error('ZIP unavailable '+id);
   const mesh=await loadOriginalPmx(T,await response.blob()),parent=new T.Group(),group=new T.Group();parent.add(group);group.add(mesh);group.scale.setScalar(.14);parent.scale.setScalar(.9);parent.updateMatrixWorld(true);
   try{for(const rootTravel of [true,false]){
   {
    const {loadFirestarterMotion,bindHumanoidFirestarter,FIRESTARTER_AUDIO}=await import('/world/firestarter-motion.mjs');
    const clip=await loadFirestarterMotion();
    if(clip.count!==962||clip.fps!==60||clip.support.length!==2886)throw Error('Unexpected reextract format '+clip.count+'/'+clip.fps);
    const {mapping}= (await import('/world/shared-dance-retarget.mjs')).resolveDanceSkeleton(mesh);
    const stable=mesh.skeleton.bones.filter(b=>b!==mapping.pelvis).map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
    const rootBefore=group.position.clone(),pelvisBefore=mapping.pelvis.position.clone();
    const bindInverseBefore=mesh.bindMatrixInverse.elements.slice(),soleBefore=new T.Box3().setFromObject(mesh,true).min.y;
    function assertRestSkin(phase){
     const inverseDrift=Math.max(...mesh.bindMatrixInverse.elements.map((n,i)=>Math.abs(n-bindInverseBefore[i])));
     const surfaceDrift=Math.abs(new T.Box3().setFromObject(mesh,true).min.y-soleBefore);
     if(inverseDrift>1e-10||surfaceDrift>1e-8)throw Error(id+' stale skinned sole after '+phase+': '+JSON.stringify({inverseDrift,surfaceDrift}));
    }
    const source=bindHumanoidFirestarter(T,mesh,clip,group,{clearance:false,rootTravel});
    const reference=[];
    for(let i=0;i<clip.count;i++){
     source.apply(i/clip.fps);
     reference.push({floor:group.position.clone(),pelvis:mapping.pelvis.position.clone(),feet:['footL','footR'].map(k=>mapping[k].getWorldPosition(new T.Vector3())),fingers:Object.keys(mapping).filter(k=>/^(Thumb|Index|Middle|Ring|Pinky)/.test(k)).map(k=>mapping[k].quaternion.clone())});
    }
    source.dispose();assertRestSkin("reference dispose");
    const fire=bindHumanoidFirestarter(T,mesh,clip,group,{rootTravel});
    let maxDrift=0,maxSupportDrift=0,maxFingerDrift=0;
    for(let i=0;i<clip.count;i++){
     fire.apply(i/clip.fps);
     const expected=reference[i];
     maxSupportDrift=Math.max(maxSupportDrift,group.position.distanceTo(expected.floor),mapping.pelvis.position.distanceTo(expected.pelvis),...['footL','footR'].map((k,j)=>mapping[k].getWorldPosition(new T.Vector3()).distanceTo(expected.feet[j])));
     const keys=Object.keys(mapping).filter(k=>/^(Thumb|Index|Middle|Ring|Pinky)/.test(k));
     maxFingerDrift=Math.max(maxFingerDrift,...keys.map((k,j)=>mapping[k].quaternion.angleTo(expected.fingers[j])));
     for(const {b,p,s} of stable){maxDrift=Math.max(maxDrift,b.position.distanceTo(p),b.scale.distanceTo(s));if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error(id+' invalid reextract pose '+b.name);}
    }
    const stats=fire.clearanceStats;
    fire.dispose();assertRestSkin("clearance dispose");
    if(!stats.body||!stats.limb||stats.body.frames!==962||stats.limb.frames!==962||stats.body.maxAfter>stats.body.maxBefore+1e-8||maxDrift>1e-5||maxSupportDrift>1e-5||maxFingerDrift>1e-5||group.position.distanceTo(rootBefore)>1e-8||mapping.pelvis.position.distanceTo(pelvisBefore)>1e-8)throw Error(id+' reextract clearance '+JSON.stringify({stats,maxDrift,maxSupportDrift,maxFingerDrift}));
    const audio=new Audio(FIRESTARTER_AUDIO);audio.preload='auto';await audio.play();const start=audio.currentTime;await new Promise(resolve=>setTimeout(resolve,350));const advanced=audio.currentTime-start;audio.pause();audio.removeAttribute('src');audio.load();if(advanced<=.05)throw Error('New FIRESTARTER audio did not advance');
    results.push({id:id+'-reextract',rootTravel,frames:clip.count,maxDrift,maxSupportDrift,maxFingerDrift,advanced,stats});
   }

   }}finally{mesh.geometry.dispose();mesh.skeleton.dispose();}
  }
  return results;
 });
 assert.equal(actual.length,4);assert(actual.every(a=>a.frames===962&&a.maxDrift<=1e-5&&a.maxSupportDrift<=1e-5&&a.maxFingerDrift<=1e-5&&a.advanced>.05));
 report={actual,errors,ok:true};
}catch(e){report={...report,error:String(e),stack:e.stack,errors};}
finally{await fs.mkdir('firestarter-evidence',{recursive:true});await fs.writeFile('firestarter-evidence/report.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report,null,2));assert(report.ok,JSON.stringify(report));

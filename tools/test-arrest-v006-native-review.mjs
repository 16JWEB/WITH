import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:960,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
 const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
 if(!rel||rel.includes('..'))return r.abort();
 try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await r.abort();}
});
await page.route(origin+'/__arrest_native_parent__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
await page.route(origin+'/__arrest_native_frame__?admin=1',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>'}));
let report={ok:false};
try{
 await page.goto(origin+'/__arrest_native_parent__');
 const [child]=await Promise.all([page.waitForEvent('framenavigated',{predicate:f=>f.url().includes('__arrest_native_frame__')}),page.locator('#world').evaluate(el=>el.src='/__arrest_native_frame__?admin=1')]);
 if(!child)throw Error('Native review iframe unavailable');
 await child.waitForLoadState('domcontentloaded');
 const actual=await child.evaluate(async()=>{
  const T=await import('three');
  const {loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs');
  const {bindPmxArrest2Source}=await import('/world/pmx-arrest2-source.mjs');
  const {createArrest2Pose}=await import('/world/arrest2-world-admin.js');
  const {arrestV006Enabled}=await import('/world/arrest2-v006-review.mjs');
  if(!arrestV006Enabled())throw Error('Admin review gate inactive');
  const results=[],pictures=[];
  const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
  for(const [id,file] of [['leni','Leni.zip'],['felix','Summer%20Fest_Felix.zip']]){
   const res=await fetch('/world/assets/character-test/'+file);if(!res.ok)throw Error('Native model unavailable '+id);
   const mesh=await loadOriginalPmx(T,await res.blob()),scene=new T.Scene(),player=new T.Group(),carrier=new T.Group();
   scene.background=new T.Color(0x263140);scene.add(player);player.add(carrier);carrier.add(mesh);carrier.scale.setScalar(.14);player.scale.setScalar(.9);
   scene.add(new T.HemisphereLight(0xffffff,0x8991a7,2.4));const light=new T.DirectionalLight(0xffffff,2.5);light.position.set(3,6,4);scene.add(light);
   scene.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(mesh),center=box.getCenter(V()),height=box.getSize(V()).y;
   const camera=new T.OrthographicCamera(-height*.75,height*.75,height*.75,-height*.75,.01,100);
   camera.position.copy(center).add(new T.Vector3(0,0,Math.max(5,height*3)));camera.lookAt(center);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,640);
   const bones=mesh.skeleton.bones,byName=new Map(bones.map(b=>[b.name.normalize('NFKC'),b]));
   const get=n=>{const b=byName.get(n);if(!b)throw Error('Missing '+id+' bone '+n);return b;};
   const hands=['左','右'].map(s=>get(s+'手首')),feet=['左','右'].map(s=>get(s+'足首D'));
   const fingers=bones.filter(b=>/^[左右](親指|人指|中指|薬指|小指)[0-9]$/.test(b.name.normalize('NFKC')));
   if(fingers.length!==30)throw Error('Expected 30 finger joints '+id+': '+fingers.length);
   const saved=bones.map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
   const rootNames=new Set(['腰','全ての親','センター','グルーブ']);
   const captures=new Set([294,312,342,442,636,671,820,1413,1593,2202,2370]);
   const capture=(label,f)=>{if(!captures.has(f))return;renderer.render(scene,camera);pictures.push({name:id+'-'+label+'-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});};
   const inspect=()=>{for(const {b,p,s} of saved){if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error(id+' invalid rotation '+b.name);if(!rootNames.has(b.name.normalize('NFKC'))&&b.position.distanceTo(p)>1e-5)throw Error(id+' native offset drift '+b.name);if(b.scale.distanceTo(s)>1e-5)throw Error(id+' scale drift '+b.name);}};
   try{
    if(id==='felix'){
     const baseline=await bindPmxArrest2Source(T,mesh,()=>true,{gunGap:.30,reviewClearance:false}),reference=[];
     try{for(let f=0;f<2472;f++){baseline.apply(f/60);inspect();reference.push({hands:hands.map(b=>b.getWorldQuaternion(Q())),feet:feet.map(b=>b.getWorldPosition(V())),fingers:fingers.map(b=>b.quaternion.clone())});capture('before',f);}}finally{baseline.dispose();}
     const candidate=await bindPmxArrest2Source(T,mesh,()=>true,{gunGap:.30});
     let maxPalm=0,maxFinger=0,maxFoot=0;
     try{
      if(candidate.upperBodyRevision!=='v006-felix-source-review2')throw Error('Felix correction not loaded');
      for(let f=0;f<2472;f++){
       candidate.apply(f/60);inspect();
       const r=reference[f];
       maxPalm=Math.max(maxPalm,...hands.map((b,i)=>b.getWorldQuaternion(Q()).angleTo(r.hands[i])));
       maxFinger=Math.max(maxFinger,...fingers.map((b,i)=>b.quaternion.angleTo(r.fingers[i])));
       maxFoot=Math.max(maxFoot,...feet.map((b,i)=>b.getWorldPosition(V()).distanceTo(r.feet[i])));
       capture('after',f);
      }
      const stats={...candidate.clearanceStats};
      if(stats.frames!==2472||stats.maxAfter>stats.maxBefore+1e-8||stats.maxAcceptedDirectionIncrease>2.000001||maxPalm>1e-5||maxFinger>1e-5||maxFoot>1e-5)throw Error('Felix source/pose regression '+JSON.stringify({stats,maxPalm,maxFinger,maxFoot}));
      results.push({id,revision:candidate.upperBodyRevision,frames:2472,maxPalm,maxFinger,maxFoot,stats});
     }finally{candidate.dispose();}
    }else{
     const pose=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0});
     try{
      if(pose.upperBodyRevision!=='v006-upper-review1')throw Error('Leni uploaded patch not loaded');
      for(let f=0;f<2472;f++){pose.apply(f/60);inspect();capture('after',f);}
      results.push({id,revision:pose.upperBodyRevision,frames:2472,fingers:fingers.length});
     }finally{pose.dispose();}
    }
   }finally{renderer.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();}
  }
  return {results,pictures};
 });
 await fs.mkdir('arrest-v006-evidence',{recursive:true});
 for(const p of actual.pictures)await fs.writeFile(path.join('arrest-v006-evidence',p.name),Buffer.from(p.data,'base64'));
 assert.equal(actual.results.length,2);assert.deepEqual(errors,[]);
 report={ok:true,actual:actual.results,errors};
}catch(e){report={ok:false,error:String(e),stack:e.stack,errors};}
finally{await fs.mkdir('arrest-v006-evidence',{recursive:true});await fs.writeFile('arrest-v006-evidence/report.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report,null,2));assert(report.ok,JSON.stringify(report));

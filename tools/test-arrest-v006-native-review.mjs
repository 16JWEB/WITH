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
  const results=[],pictures=[],coreAudit=[];
  const {decodeSharedDance}=await import('/world/shared-dance-retarget.mjs');
  const {restoreArrestKneeV005}=await import('/world/arrest2-knee-v005-admin.mjs');
  const master=decodeSharedDance(restoreArrestKneeV005(await (await fetch('/world/assets/motion/arrest2-shared.motion')).arrayBuffer(),'shared'));
  const reference2D=await (await fetch('/world/assets/motion/arrest-reference-10hz-v2.json')).json();
  if(master.count!==2472||reference2D.frames.length!==412)throw Error('Core audit source mismatch');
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
   const sideCamera=camera.clone();sideCamera.position.copy(center).add(new T.Vector3(Math.max(5,height*3),0,0));sideCamera.lookAt(center);sideCamera.updateMatrixWorld(true);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,640);
   const bones=mesh.skeleton.bones,byName=new Map(bones.map(b=>[b.name.normalize('NFKC'),b]));
   const get=n=>{const b=byName.get(n);if(!b)throw Error('Missing '+id+' bone '+n);return b;};
   const hands=['左','右'].map(s=>get(s+'手首')),feet=['左','右'].map(s=>get(s+'足首D'));
   const fingers=bones.filter(b=>/^[左右](親指|人指|中指|薬指|小指)[0-9]$/.test(b.name.normalize('NFKC')));
   if(fingers.length!==30)throw Error('Expected 30 finger joints '+id+': '+fingers.length);
   const saved=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
   const resetNative=()=>{for(const {b,p,q,s} of saved){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}mesh.updateWorldMatrix(true,true);mesh.skeleton.update();};
   const rootNames=new Set(['腰','全ての親','センター','グルーブ']);
   const captures=new Set([168,192,216,264,294,312,342,366,442,636,671,820,1413,1593,2202,2370]);
   const coreBones=['左足D','右足D','左腕','右腕','左ひざD','右ひざD','左足首D','右足首D'].map(get);
   const sourceIds=[9,10,5,6,11,12,13,14],refIds=[23,24,11,12,25,26,27,28];
   // Project onto the fixed frontal plane; normalize distances by the local torso length.
   // Reference 2D cannot establish actual depth or world-space hip travel.
   const metrics=pts=>{
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],length=a=>Math.hypot(...a),angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1])/Math.max(1e-9,length(a)*length(b)))))*180/Math.PI;
    const h=mid(pts[0],pts[1]),s=mid(pts[2],pts[3]),foot=mid(pts[6],pts[7]),torso=sub(s,h),scale=length(torso);
    if(scale<1e-6)return null;
    return {torsoRoll:Math.atan2(torso[0],torso[1])*180/Math.PI,hipRoll:Math.atan2(pts[0][1]-pts[1][1],pts[0][0]-pts[1][0])*180/Math.PI,hipX:(h[0]-foot[0])/scale,hipY:(h[1]-foot[1])/scale,kneeFlex:[0,1].map(i=>angle(sub(pts[4+i],pts[i]),sub(pts[6+i],pts[4+i])))};
   };
   const audit=(label,f)=>{
    if(f%6!==0)return;
    const ref=reference2D.frames[f/6];
    if(!ref||!refIds.every(k=>ref.flags[k]===0&&Array.isArray(ref.points[k])&&ref.points[k].every(Number.isFinite)))return;
    // Later reference tracking can switch or become foreshortened; mark it, do not use it as an automatic correction target.
    const actual=metrics(coreBones.map(b=>{const p=b.getWorldPosition(V());return [p.x,p.y];}));
    const source=metrics(sourceIds.map(k=>[master.positions[f*210+k*3],master.positions[f*210+k*3+1]]));
    const reference=metrics(refIds.map(k=>[ref.points[k][0],-ref.points[k][1]]));
    if(actual&&source&&reference)coreAudit.push({id,label,frame:f,time:f/60,shot:f<700?'A01':'A02',referenceUse:f<372?'frontal-candidate':'diagnostic-only',actual,source,reference});
   };
   const capture=(label,f)=>{if(!captures.has(f))return;renderer.render(scene,camera);pictures.push({name:id+'-'+label+'-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});if([264,294,312,342,366,636,671].includes(f)){renderer.render(scene,sideCamera);pictures.push({name:id+'-'+label+'-side-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});}};
   const inspect=()=>{for(const {b,p,s} of saved){if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error(id+' invalid rotation '+b.name);if(!rootNames.has(b.name.normalize('NFKC'))&&b.position.distanceTo(p)>1e-5)throw Error(id+' native offset drift '+b.name);if(b.scale.distanceTo(s)>1e-5)throw Error(id+' scale drift '+b.name);}};
   try{
    if(id==='felix'){
     const baseline=await bindPmxArrest2Source(T,mesh,()=>true,{gunGap:.30,reviewClearance:false}),reference=[];
     try{for(let f=0;f<2472;f++){baseline.apply(f/60);inspect();reference.push({hands:hands.map(b=>b.getWorldQuaternion(Q())),feet:feet.map(b=>b.getWorldPosition(V())),fingers:fingers.map(b=>b.quaternion.clone())});audit('before',f);capture('before',f);}}finally{baseline.dispose();}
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
       audit('after',f);capture('after',f);
      }
      const stats={...candidate.clearanceStats};
      if(stats.frames!==2472||stats.maxAfter>stats.maxBefore+1e-8||stats.maxAcceptedDirectionIncrease>2.000001||!Number.isFinite(stats.totalAfter)||stats.totalAfter>stats.totalBefore+1e-7||maxPalm>1e-5||maxFinger>1e-5||maxFoot>1e-5)throw Error('Felix source/pose regression '+JSON.stringify({stats,maxPalm,maxFinger,maxFoot}));
      results.push({id,revision:candidate.upperBodyRevision,frames:2472,maxPalm,maxFinger,maxFoot,stats});
     }finally{candidate.dispose();}
    }else{
     const {bindLeniArrest2}=await import('/world/leni-arrest2-motion.js');
     const {createArrest2FloorGuard}=await import('/world/arrest2-floor-guard.mjs');
     const baseline=await bindLeniArrest2(T,mesh,{upperBodyPatchActive:true});
     const guard=createArrest2FloorGuard(T,{mesh,player,groundHeightAt:()=>0,meshReview:false});
     try{for(let f=0;f<2472;f++){guard?.clear();baseline.apply(f/60);guard?.apply();inspect();audit('before',f);capture('before',f);}}finally{guard?.dispose();baseline.dispose();}
     const pose=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false});
     try{
      if(pose.upperBodyRevision!=='v006-upper-review1')throw Error('Leni uploaded patch not loaded');
      for(let f=0;f<2472;f++){pose.apply(f/60);inspect();audit('after',f);capture('after',f);}
      results.push({id,revision:pose.upperBodyRevision,frames:2472,fingers:fingers.length});
     }finally{pose.dispose();}
    }
    // Isolate the new core accent on the actual native runtime, including
    // the uploaded upper-body patch and floor constraint in both passes.
    resetNative();
    const before=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false,coreReview:false,pelvisReview:false}),coreReference=[];
    const head=byName.get('頭');
    try{for(let f=0;f<=372;f++){before.apply(f/60);if(f>=270)coreReference.push({feet:feet.map(b=>b.getWorldPosition(V())),palms:hands.map(b=>b.getWorldQuaternion(Q())),head:head.getWorldQuaternion(Q()),digits:fingers.map(b=>b.quaternion.clone().normalize())});}}finally{before.dispose();}
    resetNative();
    const after=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false,pelvisReview:false});
    let coreFoot=0,corePalm=0,coreFinger=0,coreHead=0;
    try{
     if(after.coreRevision!=='v006-core-review1')throw Error(id+' core review not loaded');
     for(let f=0;f<=372;f++){after.apply(f/60);if(f<270)continue;const r=coreReference[f-270];coreFoot=Math.max(coreFoot,...feet.map((b,i)=>b.getWorldPosition(V()).distanceTo(r.feet[i])));corePalm=Math.max(corePalm,...hands.map((b,i)=>b.getWorldQuaternion(Q()).angleTo(r.palms[i])));coreFinger=Math.max(coreFinger,...fingers.map((b,i)=>b.quaternion.clone().normalize().angleTo(r.digits[i])));coreHead=Math.max(coreHead,head.getWorldQuaternion(Q()).angleTo(r.head));capture('core-after',f);}
     const coreStats={...after.coreStats};
     if(!coreStats.attempted||!coreStats.accepted||coreStats.maxRoll>2.1||coreStats.maxDirectionChange>2.000001||coreFoot>1e-5||corePalm>1e-5||coreFinger>1e-5||coreHead>1e-5)throw Error(id+' core accent regression '+JSON.stringify({coreStats,coreFoot,corePalm,coreFinger,coreHead}));
     results.find(r=>r.id===id).core={...coreStats,coreFoot,corePalm,coreFinger,coreHead};
    }finally{after.dispose();}
    resetNative();
    const beforePelvis=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false,pelvisReview:false}),pelvisReference=[];
    const toes=['左足先EX','右足先EX'].map(get);
    const hipCenter=()=>get('左足D').getWorldPosition(V()).lerp(get('右足D').getWorldPosition(V()),.5);
    const snapshotPelvis=()=>({hips:hipCenter(),feet:feet.map(b=>b.getWorldPosition(V())),toes:toes.map(b=>b.getWorldPosition(V())),palms:hands.map(b=>b.getWorldQuaternion(Q())),head:head.getWorldQuaternion(Q()),digits:fingers.map(b=>b.quaternion.clone().normalize())});
    try{for(let f=0;f<=372;f++){beforePelvis.apply(f/60);if(f>=270)pelvisReference.push(snapshotPelvis());}}finally{beforePelvis.dispose();}
    resetNative();
    const afterPelvis=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false});
    let maxHipShift=0,pelvisFoot=0,pelvisToe=0,pelvisPalm=0,pelvisHead=0,pelvisFinger=0;
    try{
     if(afterPelvis.pelvisRevision!=='v006-pelvis-review1')throw Error(id+' pelvis review not loaded');
     for(let f=0;f<=372;f++){afterPelvis.apply(f/60);inspect();if(f<270)continue;const a=snapshotPelvis(),b=pelvisReference[f-270];maxHipShift=Math.max(maxHipShift,a.hips.distanceTo(b.hips));pelvisFoot=Math.max(pelvisFoot,...a.feet.map((p,i)=>p.distanceTo(b.feet[i])));pelvisToe=Math.max(pelvisToe,...a.toes.map((p,i)=>p.distanceTo(b.toes[i])));pelvisPalm=Math.max(pelvisPalm,...a.palms.map((q,i)=>q.angleTo(b.palms[i])));pelvisHead=Math.max(pelvisHead,a.head.angleTo(b.head));pelvisFinger=Math.max(pelvisFinger,...a.digits.map((q,i)=>q.angleTo(b.digits[i])));capture('pelvis-after',f);}
     const stats={...afterPelvis.pelvisStats};
     if(!stats.attempted||!stats.accepted||maxHipShift<=1e-6||stats.maxKneeFlexChange>3.000001||pelvisFoot>1e-5||pelvisToe>1e-5||pelvisPalm>1e-5||pelvisFinger>1e-5||pelvisHead>1e-5)throw Error(id+' pelvis regression '+JSON.stringify({stats,maxHipShift,pelvisFoot,pelvisToe,pelvisPalm,pelvisFinger,pelvisHead}));
     results.find(r=>r.id===id).pelvis={...stats,maxHipShift,pelvisFoot,pelvisToe,pelvisPalm,pelvisFinger,pelvisHead};
    }finally{afterPelvis.dispose();}
    // Isolate the repeated overhead phrase from the already deployed V006.
    resetNative();
    const refPose=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false,overheadReview:false}),overheadBaseline=[];
    const first=1590,last=2268;
    try{for(let f=0;f<=last;f++){refPose.apply(f/60);if(f>=first)overheadBaseline.push(snapshotPelvis());}}finally{refPose.dispose();}
    resetNative();
    const newPose=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false});
    let footError=0,toeError=0,palmError=0,fingerError=0,headError=0,hipChange=0,quietError=0;
    const {overheadSample}=await import('/world/arrest2-overhead-review.mjs');
    try{
     if(newPose.overheadRevision!=='v007-overhead-review1')throw Error(id+' overhead not loaded');
     for(let f=0;f<=last;f++){
      newPose.apply(f/60);if(f<first)continue;inspect();
      const a=snapshotPelvis(),b=overheadBaseline[f-first],gate=overheadSample(f/60)[0],shift=a.hips.distanceTo(b.hips);
      footError=Math.max(footError,...a.feet.map((p,i)=>p.distanceTo(b.feet[i])));
      toeError=Math.max(toeError,...a.toes.map((p,i)=>p.distanceTo(b.toes[i])));
      palmError=Math.max(palmError,...a.palms.map((q,i)=>q.angleTo(b.palms[i])));
      fingerError=Math.max(fingerError,...a.digits.map((q,i)=>q.angleTo(b.digits[i])));
      headError=Math.max(headError,a.head.angleTo(b.head));hipChange=Math.max(hipChange,shift);
      if(!gate)quietError=Math.max(quietError,shift);
      if([1605,1620,1650,1680,1800,1830,1860,2190,2220,2250].includes(f)){renderer.render(scene,camera);pictures.push({name:id+'-overhead-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});}
     }
     const stats={...newPose.overheadStats};
     if(!stats.frames||!Number.isFinite(stats.totalAfter)||stats.totalAfter>stats.totalBefore+1e-7||stats.maxAcceptedDirectionIncrease>2.000001||hipChange<=1e-6||footError>1e-5||toeError>1e-5||palmError>1e-5||fingerError>1e-5||headError>1e-5||quietError>1e-5)throw Error(id+' overhead regression '+JSON.stringify({stats,footError,toeError,palmError,fingerError,headError,hipChange,quietError}));
     results.find(r=>r.id===id).overhead={stats,footError,toeError,palmError,fingerError,headError,hipChange,quietError};
    }finally{newPose.dispose();}
    resetNative();
    const meshBaseline=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0,meshReview:false}),meshReference=[];
    try{for(let f=0;f<=last;f++){meshBaseline.apply(f/60);if(f>=first)meshReference.push(snapshotPelvis());}}finally{meshBaseline.dispose();}
    resetNative();
    const meshCandidate=await createArrest2Pose(T,{parent:player,original:mesh,characterId:id,groundHeightAt:()=>0});
    let meshFoot=0,meshToe=0,meshFinger=0,meshPalm=0,meshPalmOutside=0,meshHead=0,meshHip=0;
    try{
     if(meshCandidate.meshTargetRevision!=='v008-mesh-targets-review2')throw Error(id+' missing actual mesh region profile');
     for(let f=0;f<=last;f++){
      meshCandidate.apply(f/60);if(f<first)continue;inspect();
      const a=snapshotPelvis(),b=meshReference[f-first];
      meshFoot=Math.max(meshFoot,...a.feet.map((p,i)=>p.distanceTo(b.feet[i])));meshToe=Math.max(meshToe,...a.toes.map((p,i)=>p.distanceTo(b.toes[i])));
      meshFinger=Math.max(meshFinger,...a.digits.map((q,i)=>q.angleTo(b.digits[i])));meshPalm=Math.max(meshPalm,...a.palms.map((q,i)=>q.angleTo(b.palms[i])));if(!overheadSample(f/60)[0])meshPalmOutside=Math.max(meshPalmOutside,...a.palms.map((q,i)=>q.angleTo(b.palms[i])));
      meshHead=Math.max(meshHead,a.head.angleTo(b.head));meshHip=Math.max(meshHip,a.hips.distanceTo(b.hips));
      if([1605,1620,1650,1680,1800,1830,1860,2190,2220,2250].includes(f)){renderer.render(scene,camera);pictures.push({name:id+'-v008-mesh-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});renderer.render(scene,sideCamera);pictures.push({name:id+'-v008-mesh-side-'+f+'.png',data:renderer.domElement.toDataURL('image/png').split(',')[1]});}
     }
     const stats={...meshCandidate.meshTargetStats};
     const engineeringPass=stats.fullStrengthHands>0&&stats.improved>0&&stats.deficitAfter<=stats.deficitBefore+1e-6&&stats.overlapAfter<=stats.overlapBefore+1e-6&&Math.max(meshFoot,meshToe,meshFinger,meshPalmOutside,meshHead,meshHip)<=1e-5&&meshPalm<=100*Math.PI/180+1e-5;
     const provisionalTargetPass=stats.fullStrengthHands>0&&stats.goalsAfter===stats.fullStrengthHands;
     results.find(r=>r.id===id).meshTargets={stats,engineeringPass,provisionalTargetPass,visualApproval:false,meshFoot,meshToe,meshFinger,meshPalm,meshPalmOutside,meshHead,meshHip};
    }finally{meshCandidate.dispose();}
   }finally{renderer.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();}
  }
  return {results,pictures,coreAudit};
 });
 await fs.mkdir('arrest-v006-evidence',{recursive:true});
 for(const p of actual.pictures)await fs.writeFile(path.join('arrest-v006-evidence',p.name),Buffer.from(p.data,'base64'));
 await fs.writeFile('arrest-v006-evidence/core-source-audit.json',JSON.stringify({note:'2D reference is an auxiliary projection, not verified 3D ground truth. Before and after share V006 lower-body candidate; difference isolates upper-body changes.',samples:actual.coreAudit},null,2));
 assert.equal(actual.results.length,2);assert.deepEqual(errors,[]);
 report={ok:actual.results.every(r=>r.meshTargets?.engineeringPass),qualityComplete:false,provisionalTargetsMet:actual.results.every(r=>r.meshTargets?.provisionalTargetPass),actual:actual.results,coreAuditSamples:actual.coreAudit.length,errors};
}catch(e){report={ok:false,error:String(e),stack:e.stack,errors};}
finally{await fs.mkdir('arrest-v006-evidence',{recursive:true});await fs.writeFile('arrest-v006-evidence/report.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report,null,2));assert(report.ok,JSON.stringify(report));

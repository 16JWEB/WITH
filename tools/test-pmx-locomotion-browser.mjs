import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765',browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:960,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{const rel=new URL(route.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return route.abort();try{await route.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await route.abort();}});
await page.route(origin+'/__pmx_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script><iframe id="world" style="width:960px;height:680px"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
let report={ok:false};
try{
 await page.goto(origin+'/__pmx_test__');
 const actual=await page.evaluate(async()=>{
  const T=await import('three'),{loadOriginalPmx,createPmxWardrobe}=await import('/world/original-pmx-local-admin.mjs'),{createLeniLocomotion}=await import('/world/leni-locomotion-admin.mjs?v=9'),{createFelixLocomotion}=await import('/world/felix-locomotion-admin.mjs?v=forward-split3'),{createPmxSeat}=await import('/world/pmx-seat-admin.mjs?v=3');
  const {createPmxSkate}=await import('/world/pmx-skate-admin.mjs');const results=[];
  const {polishMasterPositions}=await import('/world/arrest2-motion-polish.mjs?v=1'),{decodeSharedDance}=await import('/world/shared-dance-retarget.mjs');
  const master=decodeSharedDance(await (await fetch('/world/assets/motion/arrest2-shared.motion')).arrayBuffer());
  const polished=polishMasterPositions(T,master.positions,master.count);
  const point=(arr,i,k)=>new T.Vector3().fromArray(arr,i*210+k*3);
  const hip=(arr,i)=>point(arr,i,9).lerp(point(arr,i,10),.5);
  const maxStep=arr=>{let max=0;for(let i=2370;i<2462;i++){const v=hip(arr,i).sub(hip(arr,i-1));max=Math.max(max,Math.hypot(v.x,v.z));}return max;};
  if(!(maxStep(polished)<maxStep(master.positions)))throw Error('Master root spikes not reduced');
  let maxFingerError=0;
  for(let i=0;i<2472;i+=7)for(const wrist of [41,62])for(let k=wrist-20;k<wrist;k++)maxFingerError=Math.max(maxFingerError,Math.abs(point(master.positions,i,k).distanceTo(point(master.positions,i,wrist))-point(polished,i,k).distanceTo(point(polished,i,wrist))));
  if(maxFingerError>.05||!polished.every(Number.isFinite))throw Error('Master hand geometry changed '+maxFingerError);
  results.push({id:'arrest2-master-polish',rawStep:maxStep(master.positions),polishedStep:maxStep(polished),maxFingerError});
  for(const [id,file,factory] of [['leni','Leni.zip',createLeniLocomotion],['felix','Summer%20Fest_Felix.zip',createFelixLocomotion]]){
   const response=await fetch('/world/assets/character-test/'+file);if(!response.ok)throw Error('ZIP unavailable '+id);
   const mesh=await loadOriginalPmx(T,await response.blob()),parent=new T.Group(),group=new T.Group();parent.add(group);group.add(mesh);group.scale.setScalar(.14);parent.scale.setScalar(.9);parent.updateMatrixWorld(true);
   const wardrobe=createPmxWardrobe(mesh,id),originals=mesh.material.map(m=>m.visible);
   if(wardrobe.parts.some(p=>!p.materials.length))throw Error('Missing verified wardrobe part '+id);
   const hairBody=mesh.material.filter((m,i)=> (id==='leni'?[8,9,10]:[10,11]).includes(i));
   for(const part of wardrobe.parts){if(!wardrobe.set(part.key,true)||part.materials.some(m=>m.visible))throw Error('Wardrobe hide '+id+' '+part.key);}
   if(hairBody.some(m=>!m.visible))throw Error('Hair/body unexpectedly hidden '+id);
   wardrobe.restore();if(mesh.material.some((m,i)=>m.visible!==originals[i]))throw Error('Wardrobe restore '+id);
   // Verify the very same FIRESTARTER source and external formation clock on each actual PMX model.
   {
    const {loadFirestarterMotion,FIRESTARTER_DURATION}=await import('/world/firestarter-motion.mjs?v=usagi-hand-lifecycle1');
    const {preloadLeniFirestarter,createLeniFirestarter}=await import('/world/leni-firestarter-retarget-admin.mjs?v=usagi-hand-lifecycle1');
    const {resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
    const {createFormationDanceClock}=await import('/world/formation-dance-clock-admin.mjs');
    const clip=await loadFirestarterMotion();
    if(await preloadLeniFirestarter()!==clip)throw Error('Independent motion source '+id);
    const {mapping,compatible}=resolveDanceSkeleton(mesh);
    if(!compatible)throw Error('FIRESTARTER mapping incomplete '+id);
    const pelvis=mapping.pelvis,rest=mesh.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
    const baseGroup=group.position.clone(),baseParent=parent.position.clone();
    const driver=createLeniFirestarter(T,{mesh,group,clip,externalClock:true,rootTravel:false,canAccess:()=>true});
    const clock=createFormationDanceClock();clock.begin('firestarter');
    let frames=0,maxDrift=0,rotation=0,maxRootXZ=0;
    try{
     for(const t of [0,.5,1.5,3,5.25,6.5,7.18,7.9,9.2,12.45,13.85,14.65,16]){
      const frame=clock.sample(t);
      if(!driver.sampleAt(frame.time)||driver.sampleTime!==frame.time)throw Error('FIRESTARTER clock mismatch '+id);
      for(const {b,p,q,s} of rest){
       if(b!==pelvis)maxDrift=Math.max(maxDrift,b.position.distanceTo(p));
       maxDrift=Math.max(maxDrift,b.scale.distanceTo(s));
       rotation=Math.max(rotation,1-Math.abs(b.quaternion.dot(q)));
       if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error('FIRESTARTER nonfinite rotation '+id+' '+b.name);
      }
      const pr=rest.find(v=>v.b===pelvis).p;
      maxRootXZ=Math.max(maxRootXZ,Math.hypot(pelvis.position.x-pr.x,pelvis.position.z-pr.z));frames++;
     }
     if(maxDrift>1e-5||maxRootXZ>1e-5||rotation<.001)throw Error('FIRESTARTER native pose or travel drift '+JSON.stringify({id,maxDrift,maxRootXZ,rotation}));
     driver.sampleAt(5.25);const originalY=group.position.y;
     parent.position.y+=1.25;parent.updateMatrixWorld(true);
     driver.sampleAt(5.25+1e-7);
     if(Math.abs(group.position.y-originalY)>.002)throw Error('FIRESTARTER terrain-relative contact changed '+id);
     parent.position.copy(baseParent);parent.updateMatrixWorld(true);
     driver.restore();clock.gap();clock.begin('firestarter',{repeat:true});
     if(!driver.sampleAt(clock.sample(0).time))throw Error('FIRESTARTER repeat failed '+id);
     driver.restore();
     if(group.position.distanceTo(baseGroup)>1e-6||rest.some(({b,p,q,s})=>b.position.distanceTo(p)>1e-6||1-Math.abs(b.quaternion.dot(q))>1e-6||b.scale.distanceTo(s)>1e-6))throw Error('FIRESTARTER stop restore failed '+id);
     results.push({id:id+'-firestarter-shared',frames,maxDrift,maxRootXZ,rotation,duration:FIRESTARTER_DURATION,cycle:clock.snapshot().cycle});
    }finally{driver.dispose();parent.position.copy(baseParent);parent.updateMatrixWorld(true);}
   }
   if(id==='felix'){
    const {bindPmxArrest2Source}=await import('/world/pmx-arrest2-source.mjs?v=master-polish1');
    const dance=await bindPmxArrest2Source(T,mesh,()=>true);
    const bones=mesh.skeleton.bones,rootNames=new Set(['全ての親','センター','グルーブ']);
    const stable=bones.filter(b=>!rootNames.has(b.name.normalize('NFKC'))).map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
    let maxDrift=0,frames=0;
    for(let i=0;i<2472;i++){
     dance.apply(i/60);
     for(const {b,p,s} of stable){
      maxDrift=Math.max(maxDrift,b.position.distanceTo(p),b.scale.distanceTo(s));
      if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error('Invalid dance rotation '+b.name+' frame '+i);
     }
     frames++;
    }
    if(maxDrift>1e-5)throw Error('Felix native bone offset drift '+maxDrift);
    // Actual visible low shoe vertices on the native Felix mesh.
    const {createArrest2FloorGuard}=await import('/world/arrest2-floor-guard.mjs?v=felix-ground5');
    const guard=createArrest2FloorGuard(T,{mesh,player:parent,groundHeightAt:()=>0});
    if(!guard)throw Error('Felix floor guard missing');
    const pos=mesh.geometry.attributes.position,v=new T.Vector3();let lo=Infinity,hi=-Infinity;
    for(let k=0;k<pos.count;k++){lo=Math.min(lo,pos.getY(k));hi=Math.max(hi,pos.getY(k));}
    const shoes=[];for(let k=0;k<pos.count;k++)if(pos.getY(k)<=lo+(hi-lo)*.075)shoes.push(k);
    const lowest=()=>{parent.updateMatrixWorld(true);mesh.skeleton.update();let y=Infinity;for(const k of shoes){mesh.applyBoneTransform(k,v.fromBufferAttribute(pos,k));mesh.localToWorld(v);y=Math.min(y,v.y);}return y;};
    const first=group.position.y;group.position.y+=(.15-lowest())/parent.getWorldScale(new T.Vector3()).y;guard.apply(0);
    const grounded=lowest();if(!(Math.abs(grounded)<.025&&guard.offset<0))throw Error('Felix downward correction '+JSON.stringify({grounded,offset:guard.offset}));
    guard.clear();group.position.y=first;parent.updateMatrixWorld(true);
    const d=dance.diagnostics;
    if(!(d.source==='arrest2-shared.motion'&&d.teachingHands===2&&d.frames===2472&&d.authoredFrames===736&&d.cutResets===2&&d.contactSamples>0&&d.maxFootPitch<=65.001))throw Error('Direct source audit '+JSON.stringify(d));
    results.push({id:'felix-arrest2',frames,maxDrift,diagnostics:dance.diagnostics});
    dance.dispose();
    const {startArrest2}=await import('/world/arrest2-world-admin.js?v=master-polish1');
    const actualPlay=HTMLMediaElement.prototype.play;let media=null;
    HTMLMediaElement.prototype.play=function(){media=this;return actualPlay.call(this);};
    let session;
    try{
     session=await startArrest2(T,{parent,original:mesh,characterId:'felix',canPlay:()=>true,groundHeightAt:()=>0});
     const startTime=media?.currentTime??-1;
     await new Promise(resolve=>setTimeout(resolve,650));
     session.tick();
     if(!session.active||!media||media.paused||media.currentTime<=startTime+.05)throw Error('Felix audio did not advance');
     results.push({id:'felix-audio-playback',advanced:media.currentTime-startTime,active:session.active});
    }finally{session?.stop();HTMLMediaElement.prototype.play=actualPlay;}
   }
   const motion=factory(T,{mesh,group}),sit=createPmxSeat(T,{mesh,group}),v=new T.Vector3(),g=mesh.geometry.attributes.position;
   const capture=()=>{parent.updateMatrixWorld(true);mesh.skeleton.update();const a=[];for(let i=0;i<g.count;i+=Math.max(1,Math.floor(g.count/256))){mesh.applyBoneTransform(i,v.fromBufferAttribute(g,i));a.push(v.x,v.y,v.z);}if(!a.every(Number.isFinite))throw Error('nonfinite skin '+id);return a;};
   const delta=(a,b)=>a.reduce((d,v,i)=>Math.max(d,Math.abs(v-b[i])),0);
   const pitch=()=>{parent.updateMatrixWorld(true);const a=mesh.skeleton.bones.find(b=>b.name==='上半身'),b=mesh.skeleton.bones.find(b=>b.name==='首')||mesh.skeleton.bones.find(b=>b.name==='頭');const d=mesh.worldToLocal(b.getWorldPosition(new T.Vector3())).sub(mesh.worldToLocal(a.getWorldPosition(new T.Vector3())));return Math.atan2(d.z,Math.max(.001,d.y))*180/Math.PI;};
   const nativePitch=pitch();motion.update(1/60,{});const idle=capture(),idlePitch=pitch();if(id==='felix'&&Math.abs(idlePitch)>Math.max(2.5,Math.abs(nativePitch)+.5))throw Error('Felix idle torso alignment '+JSON.stringify({nativePitch,idlePitch}));let walk=0,dash=0;
   for(let i=0;i<60;i++){motion.update(1/60,{speed:3.5});walk=Math.max(walk,delta(idle,capture()));}
   const walking=capture();
   // Independent shoe-surface measurement in the actual PMX, world units.
   motion.reset();let lo=Infinity,hi=-Infinity;for(let j=0;j<g.count;j++){lo=Math.min(lo,g.getY(j));hi=Math.max(hi,g.getY(j));}const shoes=[];for(let j=0;j<g.count;j++)if(g.getY(j)<=lo+(hi-lo)*.075)shoes.push(j);
   const lowShoe=()=>{parent.updateMatrixWorld(true);let y=Infinity;for(const j of shoes){mesh.applyBoneTransform(j,v.fromBufferAttribute(g,j));mesh.localToWorld(v);y=Math.min(y,v.y);}return y;};
   const baseline=lowShoe();let hopMin=Infinity,hopMax=-Infinity,airFrames=0;
   for(let i=0;i<120;i++){motion.update(1/60,{speed:8.2,dash:true,air:false,jumpHeight:0});dash=Math.max(dash,delta(walking,capture()));if(id==='leni'&&i>=30){const clear=lowShoe()-baseline;hopMin=Math.min(hopMin,clear);hopMax=Math.max(hopMax,clear);if(clear>.08)airFrames++;}}
   if(id==='leni'&&(!(hopMax>.18&&hopMin<.08&&airFrames>=25)||parent.position.y!==0))throw Error('Leni hop check '+JSON.stringify({id,hopMin,hopMax,airFrames,parentY:parent.position.y}));
   if(id==='felix'){
    motion.reset();const base=mesh.quaternion.clone(),root=parent.position.clone(),up=new T.Vector3(0,1,0);let minUp=1,maxStep=0,last=base.clone();
    const ground=lowShoe(),skinStride=Math.max(1,Math.floor(g.count/2048)),bone=n=>mesh.skeleton.bones.find(b=>b.name===n);
    const pos=n=>bone(n)?.getWorldPosition(new T.Vector3());
    const distSegment=(p,a,b)=>{const d=b.clone().sub(a),t=T.MathUtils.clamp(p.clone().sub(a).dot(d)/Math.max(1e-9,d.lengthSq()),0,1);return p.distanceTo(a.clone().addScaledVector(d,t));};
    let minClearance=Infinity,maxContactError=0,maxCorrection=0,minHandTorso=Infinity,minAnkleGap=Infinity,maxSideYaw=0,minForwardRatio=Infinity,minForwardSplit=Infinity,takeoffFootGap=0,landingFootGap=0;
    for(let i=0;i<=12;i++)motion.update(1/60,{speed:8.2,dash:true,dashJump:{stage:'prep',progress:i/12}});
    const localFoot=n=>group.worldToLocal(pos(n));
    takeoffFootGap=Math.abs(localFoot('左足首D').y-localFoot('右足首D').y)*group.scale.y;
    last.copy(mesh.quaternion);
    for(let i=0;i<=72;i++){
     const p=i/72;motion.update(1/60,{speed:8.2,air:true,jumpHeight:2.34*4*p*(1-p),dashJump:{stage:'flight',progress:p}});capture();
     const q=mesh.quaternion.clone().multiply(base.clone().invert());minUp=Math.min(minUp,up.clone().applyQuaternion(q).y);maxStep=Math.max(maxStep,last.angleTo(mesh.quaternion));last.copy(mesh.quaternion);
     for(let j=0;j<g.count;j+=skinStride){mesh.applyBoneTransform(j,v.fromBufferAttribute(g,j));mesh.localToWorld(v);minClearance=Math.min(minClearance,v.y-ground);}
     maxCorrection=Math.max(maxCorrection,motion.aerialDiagnostics.clearanceCorrection);
     const hips=pos('腰'),chest=pos('上半身2'),left=pos('左手首'),right=pos('右手首'),lf=pos('左足首D'),rf=pos('右足首D');
     if(hips&&chest&&left&&right)minHandTorso=Math.min(minHandTorso,distSegment(left,hips,chest),distSegment(right,hips,chest));
     if(lf&&rf){minAnkleGap=Math.min(minAnkleGap,lf.distanceTo(rf));if(p>=.46&&p<=.54){const d=group.worldToLocal(lf.clone()).sub(group.worldToLocal(rf.clone()));minForwardRatio=Math.min(minForwardRatio,Math.abs(d.z)/Math.max(.001,Math.abs(d.x)));minForwardSplit=Math.min(minForwardSplit,Math.abs(d.z)*group.scale.z);}if(i===72)landingFootGap=Math.abs(lf.y-rf.y);}
     maxSideYaw=Math.max(maxSideYaw,Math.abs(new T.Vector3(1,0,0).applyQuaternion(q).z),Math.abs(up.clone().applyQuaternion(q).x));
    }
    if(minUp>-.95||maxStep>.25||mesh.quaternion.angleTo(base)>.01||parent.position.distanceTo(root)>1e-6||minClearance<-.06)throw Error('Felix aerial continuity or clearance '+JSON.stringify({minUp,maxStep,minClearance,rootDrift:parent.position.distanceTo(root)}));
    for(let i=0;i<=24;i++){motion.update(1/60,{speed:3.5,dashJump:{stage:'land',progress:i/24}});maxContactError=Math.max(maxContactError,Math.abs(lowShoe()-ground));}
    if(maxContactError>.06)throw Error('Felix aerial shoe contact '+JSON.stringify({maxContactError}));
    if(maxSideYaw>.001||minForwardRatio<1.5||minForwardSplit<.35||takeoffFootGap<.12||landingFootGap<.12)throw Error('Felix forward sagittal one-foot takeoff/landing '+JSON.stringify({maxSideYaw,minForwardRatio,minForwardSplit,takeoffFootGap,landingFootGap}));
    results.push({id:'felix-aerial',frames:111,minUp,maxStep,minClearance,maxContactError,maxCorrection,minHandTorso,minAnkleGap,maxSideYaw,minForwardRatio,minForwardSplit,takeoffFootGap,landingFootGap,bodySamples:motion.aerialDiagnostics.bodySamples});
    motion.reset();
   }
   motion.reset();const before=capture();sit.apply(1,.6);const seated=delta(before,capture()),seatY=group.position.y,seatContact=sit.contact;for(const height of [.38,.6,.92]){sit.apply(1,height);const c=sit.contact;if(c.method!=='mesh-surface'||Math.abs(c.contactY-c.seatTop-.012)>.002)throw Error('Seat surface contact '+JSON.stringify({id,height,c}));}
   motion.reset();motion.update(1/60,{air:true,jumpCount:1,jumpHeight:.8,verticalSpeed:1});const jumpY=group.position.y*parent.scale.y;
   motion.reset();const skate=createPmxSkate(T,{mesh,group}),restPose=capture(),beforeQ=group.quaternion.clone();let glide=0,flight=0;for(let i=0;i<30;i++){skate.update(1/60,{skate:{stage:'glide',weight:1,support:0,yaw:0}});glide=Math.max(glide,delta(restPose,capture()));}for(let i=0;i<73;i++){const p=i/72;skate.update(1/60,{jumpHeight:.8,skate:{stage:'flight',progress:p,support:1,yaw:9*Math.PI*p}});flight=Math.max(flight,delta(restPose,capture()));}const skateY=group.position.y*parent.scale.y,backward=Math.abs(group.quaternion.dot(beforeQ));skate.reset();const restored=Math.abs(group.quaternion.dot(beforeQ));results.push({id,bones:mesh.skeleton.bones.length,walk,dash,seated,seatY,seatContact,jumpY,glide,flight,skateY,backward,restored,...(id==='leni'?{hopMin,hopMax,airFrames}:{nativePitch,idlePitch})});motion.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();
  }
  return results;
 });
 for(const a of actual){if(a.id==='felix-aerial'){assert(a.minClearance>=-.06&&a.maxContactError<=.06&&a.minUp<=-.95);continue;}if(a.id.endsWith('-firestarter-shared')){assert.equal(a.frames,13);assert(a.maxDrift<=1e-5&&a.maxRootXZ<=1e-5&&a.rotation>.001&&a.cycle===1);continue;}if(a.id==='arrest2-master-polish'){assert(a.polishedStep<a.rawStep&&a.maxFingerError<=.05);continue;}if(a.id==='felix-audio-playback'){assert(a.active&&a.advanced>.05);continue;}if(a.id==='felix-arrest2'){assert.equal(a.frames,2472);assert(a.maxDrift<=1e-5);continue;}assert(a.walk>.05&&a.dash>.05&&a.seated>.05,JSON.stringify(a));assert(Math.abs(a.jumpY-.8)<.001,JSON.stringify(a));assert(a.glide>.05&&a.flight>.05&&Math.abs(a.skateY-.8)<.001&&a.backward<.001&&a.restored>.999,JSON.stringify(a));}
 report={actual,ok:false};
 await page.evaluate(()=>document.querySelector('#world').src='/world/?admin=1&map=meadow&ui=2&pmxVerify=1');
 const frame=page.frameLocator('#world'),panel=frame.locator('#localPmxPanel');
 await frame.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).evaluate(b=>b.click());
 const integration=[];let phase='initial';
 const waitIdle=async id=>{phase=id+' release-to-idle';// Visual idle can precede the final release frame; wait for both conditions without relaxing assertions.
  await frame.locator('#localPmxPanel[data-character="'+id+'"][data-motion-state="대기"][data-dash-phase="none"][data-input-keys=""][data-input-dash="false"]').waitFor({timeout:60000});const d=await panel.evaluate(e=>({...e.dataset}));assert.equal(d.inputKeys,'',JSON.stringify(d));assert.equal(d.inputDash,'false',JSON.stringify(d));assert.equal(d.dashPhase,'none',JSON.stringify(d));assert(Number(d.inputSpeed)<=.08,JSON.stringify(d));};
 for(const [id,label,dashState] of [['leni','레니 테스트','스킵 대시'],['felix','Felix 테스트','달리기 대시']]){
  await panel.getByRole('button',{name:label,exact:true}).evaluate(b=>b.click());
  await frame.locator('#localPmxPanel[data-character="'+id+'"][data-motion-state="대기"]').waitFor({timeout:90000});
  for(const key of ['hat','top','bottom','shoes','accessory']){
   const check=panel.locator('[data-pmx-part="'+key+'"]');assert(await check.isEnabled(),id+' '+key);
   await check.evaluate(e=>e.click());
  }
  assert.equal(await panel.getAttribute('data-hidden-parts'),'hat,top,bottom,shoes,accessory');
  await panel.getByRole('button',{name:'기본 의상 모두 복원',exact:true}).evaluate(b=>b.click());
  assert.equal(await panel.getAttribute('data-hidden-parts'),'');
  phase=id+' walk and dash';await frame.locator('canvas[aria-label="우사기 3D 월드"]').focus();
  await page.keyboard.down('ArrowUp');
  await frame.locator('#localPmxPanel[data-motion-state="걷기"]').waitFor({timeout:20000});
  await page.waitForTimeout(700);await page.keyboard.down('Shift');
  await frame.locator('#localPmxPanel[data-motion-state="'+dashState+'"]').waitFor({timeout:20000});
  await page.waitForTimeout(650);await page.keyboard.up('Shift');await page.keyboard.up('ArrowUp');
  await waitIdle(id);
  // Verify the actually rendered preview, not just the selected character label.
  const inv=frame.locator('#avatarInventory'),view=inv.locator('.avatar-preview canvas');
  if(!await frame.locator('#avatarToggle').isVisible())await frame.locator('#worldMenuToggle').click();await frame.locator('#avatarToggle').click();
  await inv.getByRole('button',{name:'아바타',exact:true}).click();
  await inv.locator('.avatar-preview canvas[data-rendered-character="'+id+'"]').waitFor({timeout:30000});
  await inv.getByRole('button',{name:'모션',exact:true}).click();
  for(const tab of ['move','effect','dance','clone','move']){
   const button=inv.locator('[data-tab="'+tab+'"]');if(!await button.count())continue;
   phase=id+' inventory tab '+tab;
   const hit=await button.evaluate(b=>{const r=b.getBoundingClientRect(),target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {ok:!!target&&b.contains(target),target:target?.tagName,rect:[r.x,r.y,r.width,r.height]};});
   assert(hit.ok,phase+' tab hit target '+JSON.stringify(hit));
   await button.click({timeout:60000});
   assert.equal(await inv.getAttribute('data-motion-tab'),tab,phase+' tab state mismatch');
   assert.equal(await inv.getAttribute('data-motion-dance'),String(tab==='dance'),phase+' dance layout mismatch');
   if(tab==='dance'){assert(await view.isHidden(),id+' owned dances must use world playback, not preview');continue;}
   try{await inv.locator('.avatar-preview canvas[data-rendered-character="'+id+'"]').waitFor({timeout:30000});}catch(e){
    const layout=await inv.evaluate(d=>Object.fromEntries(['.avatar-layout','.avatar-preview-section','.avatar-preview','.avatar-preview canvas','.avatar-scroll'].map(sel=>{const n=d.querySelector(sel),r=n.getBoundingClientRect(),c=getComputedStyle(n);return [sel,{w:r.width,h:r.height,display:c.display,visibility:c.visibility,gridArea:c.gridArea,hidden:n.hidden}];})));
    throw Error(phase+' preview restore failed: '+JSON.stringify(layout)+'; '+e.message);
   }
   assert(await view.isVisible(),id+' '+tab+' preview not visible');
  }
  await inv.locator('[data-close]').click();await inv.waitFor({state:'hidden'});
  if(['leni','felix'].includes(id)){
   if(!await frame.locator('#avatarToggle').isVisible())await frame.locator('#worldMenuToggle').click();await frame.locator('#avatarToggle').click();
   await frame.locator('#avatarInventory').getByRole('button',{name:'모션',exact:true}).click();
   await frame.locator('#avatarInventory [data-tab="dance"]').click();
   const row=frame.locator('#avatarInventory .dance-owned-row').filter({has:frame.getByText('체포',{exact:true})});
   await row.getByRole('button',{name:'춤추기',exact:true}).click();
   const playing=frame.locator('html[data-arrest2-state="playing"][data-arrest2-character="'+id+'"]');
   await playing.waitFor({timeout:20000});
   // Require observed world-frame audio progression, not a fixed delay on slow headless WebGL.
   const started=Date.now();let live,firstTime=null,advanced=false;
   while(Date.now()-started<45000){
    live=await frame.locator('html').evaluate(e=>({...e.dataset}));
    if(live.arrest2State!=='playing')throw Error('Felix Arrest playback stopped: '+JSON.stringify(live));
    const time=Number(live.arrest2Time);
    if(Number.isFinite(time)&&time>.1){if(firstTime===null)firstTime=time;else if(time>firstTime+.1){advanced=true;break;}}
    await page.waitForTimeout(200);
   }
   assert(advanced,'Felix Arrest world audio did not advance: '+JSON.stringify({firstTime,live}));
   await page.keyboard.press('ArrowUp');
  }
  const d=await panel.evaluate(e=>({...e.dataset}));assert(!d.motionError&&Number(d.poseDelta)>.05,JSON.stringify(d));integration.push(d);
  await panel.getByRole('button',{name:'우사기 복원',exact:true}).evaluate(b=>b.click());
 }
 const academy=[];
 // Enter the actual academy via a valid room checkpoint close to the coach.
 for(const [id,label,viewport] of [['leni','레니 테스트',{width:960,height:720}],['felix','Felix 테스트',{width:390,height:844}]]){
  await page.setViewportSize(viewport);
  await page.evaluate(v=>{const old=document.querySelector('#world');old.remove();localStorage.setItem('WITH.admin.world.checkpoint.v1',JSON.stringify({version:1,map:'meadow',house:'motion-academy',position:{x:0,z:-2.4,heading:Math.PI},camera:null}));const el=document.createElement('iframe');el.id='world';el.style.width=(v.width-8)+'px';el.style.height=(v.height-8)+'px';el.src='/world/?admin=1&map=meadow&house=motion-academy&ui=2&pmxVerify=1';document.body.append(el);},viewport);
  const af=page.frameLocator('#world'),ap=af.locator('#localPmxPanel'),shop=af.locator('#motionAcademyDialog');
  await af.locator('#loading').waitFor({state:'hidden',timeout:120000});
  await ap.getByRole('button',{name:'캐릭터 테스트',exact:true}).evaluate(b=>b.click());
  await ap.getByRole('button',{name:label,exact:true}).evaluate(b=>b.click());
  await af.locator('#localPmxPanel[data-character="'+id+'"][data-motion-state="대기"]').waitFor({timeout:90000});
  await af.locator('canvas[aria-label="우사기 3D 월드"]').focus();await page.keyboard.press('f');
  await shop.waitFor({state:'visible',timeout:20000});
  const current=shop.locator('.avatar-preview canvas[data-rendered-character="'+id+'"]');
  await current.waitFor({timeout:30000});await shop.locator('[data-tab="dance"]').click();
  await current.waitFor({timeout:30000});
  for(const name of ['FIRESTARTER','체포']){
   const row=shop.locator('.dance-product-row').filter({has:af.getByText(name,{exact:true})}),buy=row.locator('.dance-buy');
   assert.match((await buy.textContent()).trim(),/^2,000코인(?: \(보유중\))?$/);
   assert.equal(await row.locator('small').count(),0);
   const fits=await row.evaluate(e=>{const r=e.getBoundingClientRect(),b=e.querySelector('.dance-buy').getBoundingClientRect();return b.right<=r.right+1&&b.left>=r.left-1;});
   assert(fits,id+' '+name+' price clipped');
   await row.getByRole('button',{name:'미리보기',exact:true}).click();
   await shop.locator('.dance-transport button').filter({hasText:'일시정지'}).waitFor({timeout:90000});
   await current.waitFor({timeout:30000});
   await shop.locator('.dance-transport button').click();
   await shop.locator('[data-tab="effect"]').click();await current.waitFor({timeout:30000});
   await shop.locator('[data-tab="dance"]').click();await current.waitFor({timeout:30000});
  }
  await shop.locator('[data-close]').click();await shop.waitFor({state:'hidden'});
  await af.locator('canvas[aria-label="우사기 3D 월드"]').focus();await page.keyboard.press('f');await shop.waitFor({state:'visible',timeout:20000});await current.waitFor({timeout:30000});
  // The browser queues close events. Reopen in the same task to exercise a stale close event.
  await shop.evaluate(d=>{
   const w=d.ownerDocument.defaultView,canvas=d.ownerDocument.querySelector('canvas[aria-label="우사기 3D 월드"]');
   d.querySelector('[data-close]').click();canvas.focus();
   canvas.dispatchEvent(new w.KeyboardEvent('keydown',{key:'f',code:'KeyF',bubbles:true}));
   if(!d.open)throw Error('Academy did not reopen in the same task');
  });
  // Check after the scheduled close event and a new render, not just the old canvas.
  await shop.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await current.waitFor({timeout:30000});
  academy.push({id,viewport,preview:true,reopen:true,rapidReopen:true,price:true});
  await shop.locator('[data-close]').click();
 }
 report={actual,integration,academy,errors,ok:true};
}catch(e){const diagnostic=await page.frameLocator('#world').locator('#localPmxPanel').evaluate(e=>({...e.dataset}),undefined,{timeout:3000}).catch(()=>null);report={...report,error:String(e),stack:e?.stack||null,diagnostic,errors};}finally{await fs.mkdir('pmx-evidence',{recursive:true});await fs.writeFile('pmx-evidence/report.json',JSON.stringify(report,null,2));await page.screenshot({path:'pmx-evidence/final.png'}).catch(()=>{});await browser.close();}
console.log(JSON.stringify(report,null,2));assert(report.ok,JSON.stringify(report));

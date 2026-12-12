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
  const T=await import('three'),{loadOriginalPmx,createPmxWardrobe}=await import('/world/original-pmx-local-admin.mjs'),{createLeniLocomotion}=await import('/world/leni-locomotion-admin.mjs?v=9'),{createFelixLocomotion}=await import('/world/felix-locomotion-admin.mjs?v=4'),{createPmxSeat}=await import('/world/pmx-seat-admin.mjs?v=3');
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
   {
    const {bindPmxArrest2Source}=await import('/world/pmx-arrest2-source.mjs?v=master-polish1');
    const {createGarmentIntersectionAudit}=await import('/world/pmx-garment-audit.mjs');
    const garmentAudit=createGarmentIntersectionAudit(T,mesh,wardrobe);
    const dance=await bindPmxArrest2Source(T,mesh,()=>true);
    const bones=mesh.skeleton.bones,rootNames=new Set(['全ての親','センター','グルーブ']);
    const stable=bones.filter(b=>!rootNames.has(b.name.normalize('NFKC'))).map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
    let maxDrift=0,frames=0;
    for(let i=0;i<2472;i++){
     dance.apply(i/60);
     if(i%60===0||i===2471)garmentAudit.inspect();
     for(const {b,p,s} of stable){
      maxDrift=Math.max(maxDrift,b.position.distanceTo(p),b.scale.distanceTo(s));
      if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error('Invalid dance rotation '+b.name+' frame '+i);
     }
     frames++;
    }
    if(maxDrift>1e-5)throw Error(id+' native bone offset drift '+maxDrift);
    // Actual visible low shoe vertices on the native Felix mesh.
    const {createArrest2FloorGuard}=await import('/world/arrest2-floor-guard.mjs?v=felix-ground5');
    const guard=createArrest2FloorGuard(T,{mesh,player:parent,groundHeightAt:()=>0});
    if(!guard)throw Error(id+' floor guard missing');
    const pos=mesh.geometry.attributes.position,v=new T.Vector3();let lo=Infinity,hi=-Infinity;
    for(let k=0;k<pos.count;k++){lo=Math.min(lo,pos.getY(k));hi=Math.max(hi,pos.getY(k));}
    const shoes=[];for(let k=0;k<pos.count;k++)if(pos.getY(k)<=lo+(hi-lo)*.075)shoes.push(k);
    const lowest=()=>{parent.updateMatrixWorld(true);mesh.skeleton.update();let y=Infinity;for(const k of shoes){mesh.applyBoneTransform(k,v.fromBufferAttribute(pos,k));mesh.localToWorld(v);y=Math.min(y,v.y);}return y;};
    const first=group.position.y;group.position.y+=(.15-lowest())/parent.getWorldScale(new T.Vector3()).y;guard.apply(0);
    const grounded=lowest();if(!(Math.abs(grounded)<.025&&guard.offset<0))throw Error(id+' downward correction '+JSON.stringify({grounded,offset:guard.offset}));
    guard.clear();group.position.y=first;parent.updateMatrixWorld(true);
    const d=dance.diagnostics;
    if(!(d.source==='arrest2-shared.motion'&&d.teachingHands===2&&d.frames===2472&&d.authoredFrames===736&&d.cutResets===2&&d.contactSamples>0&&d.maxFootPitch<=65.001))throw Error('Direct source audit '+JSON.stringify(d));
    const clearance=d.bodyClearance;
    if(!clearance||clearance.frames!==2472||clearance.corrected>clearance.attempted||clearance.residual>clearance.attempted||!Number.isFinite(clearance.maxAfter)||clearance.maxAfter>clearance.maxBefore+1e-8||clearance.resets<2||!Number.isFinite(clearance.maxCorrectionStepDegrees)||clearance.maxCorrectionDegrees>8.001||clearance.maxCorrectionStepDegrees>8.001||clearance.clearFastPath<=0||clearance.poseChecks>clearance.frames*4||clearance.poseChecks<clearance.frames*2)throw Error(id+' body clearance audit '+JSON.stringify(clearance));
    const limb=d.limbClearance;
    if(!limb||limb.frames!==2472||d.fingerPairCount!==20||limb.legCorrected>limb.legAttempts||limb.legAttempts>limb.legFrames||limb.legResidual>limb.legFrames||limb.fingerFrames>limb.frames||!Number.isFinite(limb.maxFingerProximity)||limb.maxFingerProximity>1||!Number.isFinite(limb.maxFingerAfter)||limb.maxFingerAfter>limb.maxFingerProximity+1e-8||limb.fingerProtected+limb.fingerCorrected>limb.fingerFrames*2||!Number.isFinite(limb.maxLegAfter)||limb.maxLegAfter>limb.maxLegBefore+1e-8)throw Error(id+' limb clearance audit '+JSON.stringify(limb));
    if(garmentAudit.stats.available&&garmentAudit.stats.frames!==43)throw Error(id+' garment sample count '+JSON.stringify(garmentAudit.stats));
    results.push({id:id+'-arrest2',frames,maxDrift,diagnostics:dance.diagnostics,garmentAudit:garmentAudit.stats});
    dance.dispose();
    const {createLeniFirestarter,preloadLeniFirestarter}=await import('/world/leni-firestarter-retarget-admin.mjs?v=7');
    const fireClip=await preloadLeniFirestarter();
    const fire=createLeniFirestarter(T,{mesh,group,clip:fireClip,externalClock:true,rootTravel:false,canAccess:()=>true});
    const fireStable=bones.filter(b=>b.name.normalize('NFKC')!=='センター').map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
    let fireDrift=0;
    for(let i=0;i<fireClip.count;i++){
     if(!fire.sampleAt(i/fireClip.rate))throw Error(id+' FIRESTARTER sample rejected '+i);
     for(const {b,p,s} of fireStable){
      fireDrift=Math.max(fireDrift,b.position.distanceTo(p),b.scale.distanceTo(s));
      if(!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4)throw Error(id+' FIRESTARTER invalid rotation '+b.name);
     }
    }
    const fc=fire.clearanceStats;
    if(fireDrift>1e-5||!fc.body||!fc.limb||fc.body.frames!==2101||fc.limb.frames!==2101||fc.limb.legCorrected!==0||fc.limb.fingerCorrected!==0||fc.body.maxAfter>fc.body.maxBefore+1e-8)throw Error(id+' FIRESTARTER clearance audit '+JSON.stringify({fireDrift,fc}));
    results.push({id:id+'-firestarter',frames:fireClip.count,maxDrift:fireDrift,clearance:fc});
    fire.dispose();
    const {startArrest2}=await import('/world/arrest2-world-admin.js?v=master-polish1');
    const actualPlay=HTMLMediaElement.prototype.play;let media=null;
    HTMLMediaElement.prototype.play=function(){media=this;return actualPlay.call(this);};
    let session;
    try{
     session=await startArrest2(T,{parent,original:mesh,characterId:id,canPlay:()=>true,groundHeightAt:()=>0});
     const startTime=media?.currentTime??-1;
     await new Promise(resolve=>setTimeout(resolve,650));
     session.tick();
     if(!session.active||!media||media.paused||media.currentTime<=startTime+.05)throw Error(id+' audio did not advance');
     results.push({id:id+'-audio-playback',advanced:media.currentTime-startTime,active:session.active});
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
   motion.reset();const before=capture();sit.apply(1,.6);const seated=delta(before,capture()),seatY=group.position.y,seatContact=sit.contact;for(const height of [.38,.6,.92]){sit.apply(1,height);const c=sit.contact;if(c.method!=='mesh-surface'||Math.abs(c.contactY-c.seatTop-.012)>.002)throw Error('Seat surface contact '+JSON.stringify({id,height,c}));}
   motion.reset();motion.update(1/60,{air:true,jumpCount:1,jumpHeight:.8,verticalSpeed:1});const jumpY=group.position.y*parent.scale.y;
   motion.reset();const skate=createPmxSkate(T,{mesh,group}),restPose=capture(),beforeQ=group.quaternion.clone();let glide=0,flight=0;for(let i=0;i<30;i++){skate.update(1/60,{skate:{stage:'glide',weight:1,support:0,yaw:0}});glide=Math.max(glide,delta(restPose,capture()));}for(let i=0;i<73;i++){const p=i/72;skate.update(1/60,{jumpHeight:.8,skate:{stage:'flight',progress:p,support:1,yaw:9*Math.PI*p}});flight=Math.max(flight,delta(restPose,capture()));}const skateY=group.position.y*parent.scale.y,backward=Math.abs(group.quaternion.dot(beforeQ));skate.reset();const restored=Math.abs(group.quaternion.dot(beforeQ));results.push({id,bones:mesh.skeleton.bones.length,walk,dash,seated,seatY,seatContact,jumpY,glide,flight,skateY,backward,restored,...(id==='leni'?{hopMin,hopMax,airFrames}:{nativePitch,idlePitch})});motion.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();
  }
  // Five actual native members, including repeated copies of the same character.
  // One source clock; distinct meshes, bone instances and per-member correction history.
  const {createFormationAssetPool,createIndependentPmxMember}=await import('/world/formation-character-admin.mjs');
  const {createFormationDanceClock}=await import('/world/formation-dance-clock-admin.mjs?v=2');
  const assets=createFormationAssetPool(()=>true),clock=createFormationDanceClock(),members=[];
  try{
   for(const [i,id] of ['leni','felix','leni','felix','leni'].entries()){
    const root=new T.Group();root.position.x=(i-2)*3;
    const member=await createIndependentPmxMember(T,{id,root,playerScale:1,assets,canAccess:()=>true});
    members.push({member,root,rootPosition:root.position.clone()});
   }
   const readyDeadline=performance.now()+15000;
   while(!members.every(({member})=>member.danceReady)){
    if(members.some(({member})=>member.danceError)||performance.now()>readyDeadline)throw Error('Formation source not ready');
    await new Promise(resolve=>setTimeout(resolve,50));
   }
   const boneSet=new Set();
   for(const {member} of members)for(const bone of member.mesh.skeleton.bones){if(boneSet.has(bone))throw Error('Shared mutable bone across formation');boneSet.add(bone);}
   clock.begin('firestarter');
   const samples=[0,.25,1,3,5.25,7.18,7.9,8.01,10,12,14,16,17.5];
   let independent=0,cacheEvaluations=0,cacheHits=0;
   const poseTimes=[];
   for(const [i,t] of samples.entries()){
    const frame=clock.sample(t,{ready:true,recovering:t>16});
    const before=members[0].member.sourceStats;
    const poseStart=performance.now();
    for(const {member} of members)member.update(1/60,{danceFrame:frame});
    poseTimes.push(performance.now()-poseStart);
    const after=members[0].member.sourceStats;
    if(i>0){if(after.evaluations-before.evaluations!==1||after.hits-before.hits!==4)throw Error('Formation source cache divergence');cacheEvaluations++;cacheHits+=4;}
    for(const {member,root,rootPosition} of members){
     const stats=member.danceClearanceStats;
     if(member.danceError||member.motionMode!=='dance'||member.danceSampleTime!==t||!stats?.body||stats.body.frames!==i+1||stats.limb.frames!==i+1||root.position.distanceTo(rootPosition)>1e-8)throw Error('Formation member sample '+member.id+' '+JSON.stringify({t,stats,error:member.danceError}));
     independent++;
     member.update(1/60,{danceFrame:frame});
     if(member.danceClearanceStats.body.frames!==i+1)throw Error('Duplicate formation correction');
    }
   }
   const stats=members.map(({member})=>member.danceClearanceStats.body);
   if(new Set(stats).size!==5)throw Error('Shared correction history');
   const gap=clock.gap();for(const {member} of members){member.update(0,{danceFrame:gap,blocked:true,speed:0});if(member.motionMode==='dance')throw Error('Formation gap did not release motion');}
   clock.begin('firestarter',{repeat:true});const replay=clock.sample(0);
   for(const {member} of members){member.update(0,{danceFrame:replay});if(member.danceSampleTime!==0||member.danceClearanceStats.body.frames!==samples.length+1)throw Error('Formation repeat failed');member.stopDance();if(member.danceSampleTime!==null)throw Error('Formation stop failed');}
   results.push({id:'five-native-firestarter-formation',members:5,independent,cacheEvaluations,cacheHits,uniqueBones:boneSet.size,poseMsMedian:poseTimes.slice().sort((a,b)=>a-b)[Math.floor(poseTimes.length/2)],poseMsMax:Math.max(...poseTimes),clearFastPath:stats.reduce((sum,s)=>sum+s.clearFastPath,0)});
   // Exercise the exact source pose factory intended for the separate Arrest2
   // one-audio formation session; no duplication of its orchestration code.
   const {createArrest2Pose}=await import('/world/arrest2-world-admin.js?v=shared-review');
   const drivers=[];let arrestSamples=0;
   try{
    for(const {member,root} of members)drivers.push(await createArrest2Pose(T,{parent:root,original:member.mesh,characterId:member.id,canPlay:()=>true,groundHeightAt:()=>0}));
    const times=[0,5,7.06,9.55,11.65,11.67,13.67,20,21.8,23.55,30,39.5,41.19,0];
    for(const t of times){
     for(const [i,driver] of drivers.entries()){
      const {member,root,rootPosition}=members[i];driver.apply(t);
      if(Math.abs(driver.duration-41.2)>1e-6||root.position.distanceTo(rootPosition)>1e-8||member.mesh.skeleton.bones.some(b=>!Number.isFinite(b.quaternion.lengthSq())||Math.abs(b.quaternion.lengthSq()-1)>1e-4))throw Error('Arrest formation native pose invalid '+i+' '+t);
      arrestSamples++;
     }
    }
    results.push({id:'five-native-arrest-pose-formation',members:drivers.length,samples:arrestSamples});
   }finally{for(const driver of drivers.reverse())driver.dispose();}

  }finally{for(const {member} of members.reverse())member.dispose();assets.clear();}
  return results;
 });
 for(const a of actual){if(a.id==='arrest2-master-polish'){assert(a.polishedStep<a.rawStep&&a.maxFingerError<=.05);continue;}if(a.id.endsWith('-audio-playback')){assert(a.active&&a.advanced>.05);continue;}if(a.id==='five-native-arrest-pose-formation'){assert.equal(a.members,5);assert.equal(a.samples,70);continue;}if(a.id==='five-native-firestarter-formation'){assert.equal(a.members,5);assert.equal(a.independent,65);assert.equal(a.cacheHits,48);continue;}if(a.id.endsWith('-firestarter')){assert.equal(a.frames,2101);assert(a.maxDrift<=1e-5);continue;}if(a.id.endsWith('-arrest2')){assert.equal(a.frames,2472);assert(a.maxDrift<=1e-5);continue;}assert(a.walk>.05&&a.dash>.05&&a.seated>.05,JSON.stringify(a));assert(Math.abs(a.jumpY-.8)<.001,JSON.stringify(a));assert(a.glide>.05&&a.flight>.05&&Math.abs(a.skateY-.8)<.001&&a.backward<.001&&a.restored>.999,JSON.stringify(a));}
 report={actual,ok:false};
 await page.evaluate(()=>document.querySelector('#world').src='/world/?admin=1&map=meadow&ui=2&pmxVerify=1');
 const frame=page.frameLocator('#world'),panel=frame.locator('#localPmxPanel');
 await frame.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).evaluate(b=>b.click());
 const integration=[];let phase='initial';
 const waitIdle=async id=>{phase=id+' release-to-idle';await frame.locator('#localPmxPanel[data-character="'+id+'"][data-motion-state="대기"]').waitFor({timeout:60000});const d=await panel.evaluate(e=>({...e.dataset}));assert.equal(d.inputKeys,'',JSON.stringify(d));assert.equal(d.inputDash,'false',JSON.stringify(d));assert.equal(d.dashPhase,'none',JSON.stringify(d));assert(Number(d.inputSpeed)<=.08,JSON.stringify(d));};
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
  await frame.locator('#avatarToggle').click();
  await inv.getByRole('button',{name:'아바타',exact:true}).click();
  await inv.locator('.avatar-preview canvas[data-rendered-character="'+id+'"]').waitFor({timeout:30000});
  await inv.getByRole('button',{name:'모션',exact:true}).click();
  for(const tab of ['move','effect','dance','clone','move']){
   const button=inv.locator('[data-tab="'+tab+'"]');if(!await button.count())continue;
   await button.click();if(tab==='dance'){await view.waitFor({state:'hidden'});continue;}await inv.locator('.avatar-preview canvas[data-rendered-character="'+id+'"]').waitFor({timeout:30000});
   assert(await view.isVisible(),id+' '+tab+' preview not visible');
  }
  await inv.locator('[data-close]').click();await inv.waitFor({state:'hidden'});
  {
   await frame.locator('#avatarToggle').click();
   await frame.locator('#avatarInventory').getByRole('button',{name:'모션',exact:true}).click();
   await frame.locator('#avatarInventory [data-tab="dance"]').click();
   const row=frame.locator('#avatarInventory .dance-owned-row').filter({has:frame.getByText('체포',{exact:true})});
   const danceButton=row.getByRole('button',{name:'춤추기',exact:true});
   report.uiHit=await danceButton.evaluate(b=>{const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {rect:{x:r.x,y:r.y,w:r.width,h:r.height},viewport:[innerWidth,innerHeight],hit:hit?.className,inside:b.contains(hit)};});
   await danceButton.click();
   await frame.locator('html[data-arrest2-state="playing"][data-arrest2-character="'+id+'"]').waitFor({timeout:20000});
   // SwiftShader can take longer than a wall-clock second for the first rendered frame.
   await page.waitForFunction(expected=>{const d=document.querySelector('#world')?.contentDocument?.documentElement?.dataset;return d?.arrest2State==='playing'&&d.arrest2Character===expected&&Number(d.arrest2Time)>.1;},id,{timeout:45000});
   const live=await frame.locator('html').evaluate(e=>({...e.dataset}));
   assert(live.arrest2State==='playing'&&live.arrest2Character===id&&Number(live.arrest2Time)>.1,JSON.stringify(live));
   await page.keyboard.press('ArrowUp');
   await frame.locator('html:not([data-arrest2-state="playing"])').waitFor({timeout:20000});
   await waitIdle(id);
  }
  const d=await panel.evaluate(e=>({...e.dataset}));assert(!d.motionError&&Number(d.poseDelta)>.05,JSON.stringify(d));integration.push(d);
  await panel.getByRole('button',{name:'우사기 복원',exact:true}).evaluate(b=>b.click());
 }
 report={actual,integration,errors,ok:true};
}catch(e){const diagnostic=await page.frameLocator('#world').locator('#localPmxPanel').evaluate(e=>({...e.dataset}),undefined,{timeout:3000}).catch(()=>null);report={...report,error:String(e),stack:e?.stack||null,diagnostic,errors};}finally{await fs.mkdir('pmx-evidence',{recursive:true});await fs.writeFile('pmx-evidence/report.json',JSON.stringify(report,null,2));await page.screenshot({path:'pmx-evidence/final.png'}).catch(()=>{});await browser.close();}
console.log(JSON.stringify(report,null,2));assert(report.ok,JSON.stringify(report));

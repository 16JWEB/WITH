
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const [out,repo,deps,chrome,live,adminVersion='3.90',publicVersion='2.48']=process.argv.slice(2);
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--disable-software-rasterizer','--autoplay-policy=user-gesture-required']});
const origin=live==='live'?'https://16jweb.github.io/WITH':'http://neon-ui.local';
const contentType=(f)=>f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.html')||f.endsWith('/')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':f.endsWith('.png')?'image/png':f.endsWith('.m4a')?'audio/mp4':'application/octet-stream';
const reports=[];
try{
for(const admin of [true,false]){
 const ctx=await browser.newContext({viewport:{width:admin?438:412,height:admin?730:915},isMobile:!admin,hasTouch:!admin});

 await ctx.route('**/*',rt=>rt.abort());
 await ctx.addInitScript(()=>{
   const AudioOriginal=window.Audio;
   window.__neonAudio=[];
   window.__oldDebugEver=false;
   new MutationObserver(records=>{for(const m of records)for(const n of m.addedNodes)if(n.nodeType===1&&(n.matches?.('#appearanceCompare,#export')||n.querySelector?.('#appearanceCompare,#export')))window.__oldDebugEver=true;}).observe(document,{childList:true,subtree:true});

   window.Audio=function(src){const a=new AudioOriginal(src);if(src&&String(src).includes('NEON-upload-audio-aligned-candidate-1486f'))window.__neonAudio.push(a);return a;};
   window.Audio.prototype=AudioOriginal.prototype;
 });
 await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async rt=>{
  const rel=new URL(rt.request().url()).pathname.split('three@0.170.0/')[1];const file=path.join(deps,'three',rel);
  try{return rt.fulfill({contentType:'text/javascript',body:await fs.readFile(file)});}catch{return rt.abort();}
 });
 await ctx.route(origin+'/**',async rt=>{
  const u=new URL(rt.request().url());let rel=decodeURIComponent(u.pathname);
  if(live==='live')rel=rel.replace(/^\/WITH/,'');
  if(rel==='/__duet_world__')return rt.fulfill({contentType:'text/html',body:'<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'});
  if(live==='live')return rt.continue();
  if(rel.includes('..'))return rt.abort();
  if(rel.endsWith('/'))rel+='index.html';
  if(rel==='/world/index.html'){
   const html=(await fs.readFile(path.join(repo,rel),'utf8')).replace(" touchInteract.addEventListener('click',()=>{"," window.__neonFixtureStop=()=>stopMojiriDance(true);window.__neonMorphSnap=()=>{let r=[];originalPmxTest?.motionRig?.traverse(o=>{if(o.morphTargetInfluences)r.push(...o.morphTargetInfluences)});return r;}; window.__cloneAppearanceFixture=()=>{refreshCloneLearned=async()=>true;applyCloneLearned(4);const old=Array.from({length:10},()=>({}));old[4]={members:[{character:'felix',avatarMode:'custom',avatar:{head:'example-hat'}},{character:'leni',avatarMode:'custom',avatar:{top:'example-coat'}}]};cloneSettings=normalizeCloneSettings({count:2,formation:1,layouts:old});saveCloneSettings();return JSON.parse(JSON.stringify(cloneSettings.members));};window.__cloneStored=()=>normalizeCloneSettings(JSON.parse(localStorage.getItem(cloneSettingsKey)));window.__cloneSpacingAudit=()=>{const result=[];for(let group=1;group<=5;group++)for(let count=1;count<=4;count++)for(const alternate of (cloneVariantLabels[group]?[0,1]:[0])){const layout=cloneLayoutId(group,count),settings=normalizeCloneSettings({count,formation:layout,variants:{[group]:alternate}});const slots=cloneLayoutPoints(settings),keys=settings.layouts[layout-1].positions,base=slots[keys[0]],actual=cloneOffsets(settings,count),expected=keys.slice(1,count+1).map(i=>[(slots[i][0]-base[0])*.7,(slots[i][1]-base[1])*.7]);result.push({group,count,alternate,consistent:actual.every((p,i)=>p[0]===expected[i][0]&&p[1]===expected[i][1]),noneOverlap:actual.every(p=>Math.hypot(...p)>1)});}return result;};window.__neonFormation=(n=3)=>{refreshCloneLearned=async()=>true;applyCloneLearned(4);cloneSettings.count=n;selectCloneGroup(1);const members=cloneSettings.members;members[0].character='leni';members[1].character='felix';members[2].character='apprentice';setCloneFormation(n);};window.__neonSummonPanel=()=>{refreshCloneLearned=async()=>true;applyCloneLearned(1);skillPanel.hidden=false;skillPanel.style.display='block';clonePreviewChoices.hidden=false;clonePreviewChoices.style.display='flex';renderCloneSkillChoices();};window.__neonCloseSkill=()=>{skillPanel.hidden=true;skillPanel.style.display='none';};window.__neonOpenSpace=(n,role)=>{const offsets=rotateFormationOffsets(neonPairPlan(role,n).offsets,heading);const home=player.position;for(let r=0;r<=18;r++){for(let j=0;j<16;j++){const angle=j*Math.PI/8,p={x:home.x+r*Math.cos(angle),z:home.z+r*Math.sin(angle)};const dx=.57*Math.sin(heading),dz=.57*Math.cos(heading),clear=(p2)=>formationPathClear(p,p2,offsets,(a,b,m)=>segmentClear(a,b,obstacles,m),WORLD_LIMIT-PLAYER_RADIUS);if(clear({x:p.x+dx,z:p.z+dz})&&clear({x:p.x-dx,z:p.z-dz})){home.set(p.x,groundHeightAt(p.x,p.z),p.z);return p;}}}throw Error('open stage not found');};window.__neonFront=()=>{yaw=viewYaw=heading;pitch=viewPitch=.10;distance=viewDistance=6;followCamera(0,true);camera.updateMatrixWorld(true);return camera.position.clone().sub(player.position).dot(new T.Vector3(Math.sin(heading),0,Math.cos(heading)));};window.__neonReadyForReview=()=>({pairs:neonShoulderPairs.length,mid:neonMidStageYaw(danceFormationLock)});window.__neonViewPositions=()=>{const d=p=>p.clone().applyMatrix4(camera.matrixWorldInverse).z;return {main:d(player.position),clones:formationClones.map(c=>d(c.root.position))};};window.__neonClones=()=>({frame:formationDanceFrame,count:formationClones.length,ready:formationClones.every(c=>!!c.native||!!c.model),poses:formationClones.filter(c=>c.sharedPose).length, offsets:danceFormationLock?.offsets, stage:(()=>{const yaw=danceFormationLock?.yaw??heading;return formationClones.map(c=>{const dx=c.root.position.x-player.position.x,dz=c.root.position.z-player.position.z;return [dx*Math.cos(yaw)-dz*Math.sin(yaw),dx*Math.sin(yaw)+dz*Math.cos(yaw)];});})(), local:formationClones.map(c=>({position:c.root.position.toArray(),visible:c.root.visible,role:c.sharedPose?c.sharedRole:null}))}); touchInteract.addEventListener('click',()=>{");
   assert(html.includes('__neonFixtureStop'));
   return rt.fulfill({contentType:'text/html',body:html});
  }  try{
  const body=await fs.readFile(path.join(repo,rel));
  const range=rt.request().headers()['range'];
  if(range&&rel.endsWith('.m4a')){
   const rr=range.match(/^bytes=(\d+)-(\d*)$/);
   if(rr){const begin=Number(rr[1]),end=rr[2]?Math.min(Number(rr[2]),body.length-1):body.length-1;
    if(begin<=end)return rt.fulfill({status:206,contentType:contentType(rel),headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+begin+'-'+end+'/'+body.length,'Content-Length':String(end-begin+1)},body:body.subarray(begin,end+1)});
   }
  }
  return rt.fulfill({contentType:contentType(rel),body});
 } catch{return rt.fulfill({status:404,body:'missing'});}
 });
 console.log('starting browser route',admin); const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
 await page.goto(origin+'/__duet_world__');
 await page.locator('#world').evaluate((e,x)=>e.src=x.origin+'/world/?map=meadow&ui=2'+(x.admin?'&admin=1':''),{origin,admin});
 const f=page.frameLocator('#world');await f.locator('#worldVersionNumber').waitFor({state:'attached',timeout:90000});await f.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const frame=page.frames().find(r=>r.url().includes('/world/'));assert(frame);
 let version=await f.locator('#worldVersionNumber').textContent();version=version.trim();
 console.log('world ready',version); assert.equal(version,admin?adminVersion:publicVersion);
const openInv=async()=>{await f.locator('#worldMenuToggle').click();await f.locator('#avatarToggle').click();const inv=f.locator('#avatarInventory');await inv.getByRole('button',{name:'모션',exact:true}).click();if(admin)await inv.locator('[data-tab="dance"]').click();return inv;};
 const actions=f.locator('main > .bar > .actions');if(admin)assert.equal(await actions.isVisible(),false);

 assert.equal(await frame.evaluate(()=>window.__oldDebugEver),false,'legacy buttons appear during startup');
 if(!admin){
   const inv=await openInv();
   assert.equal(await inv.locator('[data-dance-id]').count(),0);
   assert.equal(await inv.locator('[data-tab="dance"]').isVisible(),false);
   assert.equal(await f.locator('html').getAttribute('data-duet-state'),null);
   reports.push({admin,version,defaultAvatar:'usagi',danceRows:0,errors:errs});
   await ctx.close();continue;
 }
 const panel=f.locator('#localPmxPanel');
 async function choose(name, id){
   await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();
   await panel.getByRole('button',{name,exact:true}).click();
   if(id)await f.locator('#localPmxPanel[data-character="'+id+'"]').waitFor({timeout:45000});
   await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();
 }
 const forbidden=[];
 for(const [name,id] of []){
   if(name)await choose(name,id);
   const inv=await openInv();
   assert.equal(await inv.locator('[data-dance-id]').count(),0,id);
   assert.equal(await inv.locator('[data-dance-id]').count(),0);
   await inv.evaluate(x=>x.close());
   await page.keyboard.press('j');
   assert.notEqual(await f.locator('html').getAttribute('data-duet-state'),'playing');
   forbidden.push(id??'usagi');
 }
 await choose('레니 테스트','leni');
 await frame.evaluate(()=>window.__neonSummonPanel());
 const cloneChoices=f.locator('#cloneSkillChoices');
 await cloneChoices.getByRole('button',{name:'소환하기',exact:true}).click();
 await frame.waitForFunction(()=>window.__neonClones().count===1);
 await frame.evaluate(()=>window.__neonSummonPanel());
 await cloneChoices.getByRole('button',{name:'분신 해제',exact:true}).click();
 await frame.waitForFunction(()=>window.__neonClones().count===0);
 await frame.evaluate(()=>window.__neonCloseSkill());
 const oldAppearance=await frame.evaluate(()=>window.__cloneAppearanceFixture());
 assert.deepEqual(oldAppearance.slice(0,2),[{character:'felix',avatarMode:'custom',avatar:{head:'example-hat'}},{character:'leni',avatarMode:'custom',avatar:{top:'example-coat'}}]);
 const cloneInv=await openInv();
 await cloneInv.locator('[data-tab="clone"]').click();
 const cloneSection=cloneInv.locator('.clone-settings-readable');
 await cloneSection.getByRole('combobox',{name:'대형 선택'}).selectOption('4');
 assert.equal(await cloneSection.getByRole('button',{name:'분신 1 캐릭터 선택'}).textContent(),'펠릭스');
 assert.equal(await cloneSection.getByRole('button',{name:'분신 1 아바타 선택'}).textContent(),'개별 설정');
 await cloneSection.getByRole('button',{name:'분신 4개',exact:true}).click();
 const saved=await frame.evaluate(()=>window.__cloneStored());
 assert.equal(saved.count,4);
 assert.deepEqual(saved.members,oldAppearance);
 assert.equal(saved.active,true,'number-button summons immediately');
 await frame.waitForFunction(()=>window.__neonClones().count===4);
 await cloneSection.getByRole('button',{name:'분신 0개',exact:true}).click();
 await frame.waitForFunction(()=>window.__neonClones().count===0);
 assert.equal((await frame.evaluate(()=>window.__cloneStored())).active,false,'0 dismisses before the no-partner test');
 await cloneInv.evaluate(x=>x.close());
 const li=await openInv();
 assert.equal(await li.locator('[data-dance-id="neon"]').count(),1);


 const pairs=[];
 const spacing=await frame.evaluate(()=>window.__cloneSpacingAudit());assert.equal(spacing.length,32);assert(spacing.every(row=>row.consistent&&row.noneOverlap));
 const getAudio=()=>frame.evaluate(()=>{ const found=window.__neonAudio;const x=found.at(-1);return {count:found.length,loop:x?.loop,paused:x?.paused,at:x?.currentTime,src:x?.getAttribute('src'),duration:x?.duration};});
 for(const [n,lead] of [[0,'A'],[1,'A'],[3,'B']]){
  const inv=n===0?li:await openInv();
  if(n){
   await frame.evaluate(({n,lead})=>{window.__neonOpenSpace(n,lead);window.__neonFormation(n);},{n,lead});
   await frame.waitForFunction(n=>window.__neonClones().count===n&&window.__neonClones().ready,n,{timeout:45000});
  }
  const row=inv.locator('[data-dance-id="neon"]');
  assert.equal(await row.count(),1);
  const entry=row.getByRole('button',{name:/^(NEON [AB]|듀엣)$/});
  assert.equal(await entry.count(),3);
  const bounds=await entry.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top));assert(Math.max(...bounds)-Math.min(...bounds)<2);

  await row.getByRole('button',{name:'듀엣',exact:true}).click();
  const openLayout=await row.evaluate(el=>{
   const a=[...el.querySelectorAll(':scope > .dance-product-controls:nth-child(2) button')].map(x=>x.getBoundingClientRect());
   const b=[...el.querySelectorAll('[aria-label="NEON 듀엣 배역"] button')].map(x=>x.getBoundingClientRect());
   return {mainBottom:Math.max(...a.map(x=>x.bottom)),selectionTop:Math.min(...b.map(x=>x.top)),nextTop:el.nextElementSibling?.getBoundingClientRect().top??Infinity,selectionBottom:Math.max(...b.map(x=>x.bottom)),visible:b.every(x=>x.width>0&&x.height>0)};
  });
  assert(openLayout.visible&&openLayout.selectionTop>=openLayout.mainBottom+2&&openLayout.nextTop>=openLayout.selectionBottom,'Expanded role buttons overlap the main dance actions or the next track');
  if(!n)await inv.screenshot({path:path.join(out,'WITH-neon-duet-role-row-438.png')});

  await row.getByRole('button',{name:'내가 '+lead,exact:true}).click();
  if(!n){assert.match(await inv.locator('[data-error]:visible').textContent(), /1명 또는 3명/);assert.equal((await getAudio()).count,0);await inv.evaluate(x=>x.close());continue;}
  await f.locator('html[data-duet-state="playing"]').waitFor({timeout:35000}).catch(async e=>{console.log('PLAY ERROR',await f.locator('html').getAttribute('data-duet-error'),await frame.evaluate(()=>window.__neonClones()),errs);throw e;});
  await frame.waitForFunction(()=>window.__neonClones().frame?.phase==='playing');
  const synced=await frame.evaluate(()=>window.__neonClones());const runtime=await frame.evaluate(()=>window.__neonReadyForReview());assert.equal(runtime.pairs,(n+1)/2);assert(Number.isFinite(runtime.mid),'room must allow stage depth');
  assert.equal(synced.poses,n);
  const forwardCamera=await frame.evaluate(()=>window.__neonFront());
  if(n){
   const proof=[];
   for(const t of [.4,1.667,2.133,2.5,3.5,3.633,4.367,9.3,14.767]){
    await frame.evaluate(t=>{window.__neonAudio.at(-1).currentTime=t;},t);
    await frame.waitForFunction(t=>{const x=window.__neonClones().frame?.time;return x>=t&&x<t+.35;},t);
    await frame.evaluate(()=>window.__neonFront());
    const actual=await frame.evaluate(()=>window.__neonClones());
    await f.locator('canvas').first().screenshot({path:path.join(out,'latest-'+n+'-'+t+'.png')});
    proof.push({t,stage:actual.stage,time:actual.frame.time,visible:actual.local.map(c=>c.visible)});
   }
   await fs.writeFile(path.join(out,'intro-'+n+'.json'),JSON.stringify(proof,null,2));
   assert(Math.abs(proof[0].stage[0][0]-(lead==='A'?.10:-.10))<.015,'B starts on the same stage centerline');
   for(const step of proof.slice(1,4))assert(Math.abs(step.stage[0][0]-proof[0].stage[0][0])<.016,'planted reveal must not slide the pair sideways');
   assert(Math.abs(proof[4].stage[0][0]-(lead==='A'?-.12:.12))<.02,'placement returns to prior stage path');
   assert(Math.abs(Math.abs(proof[6].stage[0][1])-.42)<.015,'B closes depth at the overhead/shoulder beat');
   assert(Math.abs(Math.abs(proof[7].stage[0][1])-.62)<.015,'B later returns to baseline stage slot');
  }

  assert(forwardCamera>1,'test camera must be in front of the live avatar');
  const front=await frame.evaluate(()=>window.__neonViewPositions());
  assert(lead==='A'?front.main>front.clones[0]+.45:front.clones[0]>front.main+.45,'B must be farther from the stage-facing camera');
  if(n===3)assert(front.clones[1]>front.clones[2]+.45,'rear A must be ahead of rear B');

  assert(Math.abs(synced.stage[0][1]-(lead==='A'?-.62:.62))<1e-7,'stage side reversed');
  assert(synced.local.every(c=>c.visible));
  assert.deepEqual(synced.local.map(c=>c.role),n===1?['duet-b']:['duet-a','duet-a','duet-b']);
  assert.equal(synced.frame.id,'duet-'+lead.toLowerCase());
  const before=await getAudio();assert.equal(before.count,n===1?1:2);assert.equal(before.loop,true);
  assert(before.duration>24.7&&before.duration<24.9);
  assert.match(before.src,/NEON-upload-audio-aligned-candidate-1486f/);
  const revision=await frame.evaluate(async()=>{const {DANCE_MASTER_INTEGRITY}=await import('/world/dance-master-integrity.mjs?v=neon-planted-389');return ['duet-a','duet-b'].map(role=>DANCE_MASTER_INTEGRITY[role].motionSHA256);});
  const {createHash}=await import('node:crypto');const wanted=await Promise.all(['a','b'].map(async id=>createHash('sha256').update(await fs.readFile(path.join(repo,'world/assets/motion/duet-'+id+'-walkoff-023.motion'))).digest('hex')));assert.deepEqual(revision,wanted);

  await frame.evaluate(()=>{window.__neonAudio.at(-1).currentTime=23.2;});
  await frame.waitForFunction(()=>window.__neonClones().frame?.time>23.2);
  const tail=await frame.evaluate(()=>window.__neonClones());
  assert.equal(tail.poses,n);
  await frame.waitForFunction(()=>window.__neonClones().frame?.cycle===1&&window.__neonClones().frame?.time<2,{},{timeout:12000});
  const wrapped=await frame.evaluate(()=>window.__neonClones());
  assert.equal(wrapped.poses,n);
  assert.deepEqual(wrapped.local.map(c=>c.role),synced.local.map(c=>c.role));
  assert.equal((await getAudio()).count,before.count);
  assert.equal((await getAudio()).paused,false);
  await frame.evaluate(()=>window.__neonFixtureStop());
  await f.locator('html[data-duet-state="stopped"]').waitFor({timeout:5000});
  const after=await getAudio();assert.equal(after.src,null);assert(after.paused);assert.equal((await frame.evaluate(()=>window.__neonClones())).poses,0);
  pairs.push({n,lead,before,synced,front,tail,wrapped,after,runtime});
 }
 assert.deepEqual(errs,[]);
 await frame.evaluate(()=>window.__neonFormation(0));
 for(const role of ['A','B']){
  const inv=await openInv();
  await inv.locator('[data-dance-id="neon"]').getByRole('button',{name:'NEON '+role,exact:true}).click();
  await f.locator('html[data-duet-state="playing"]').waitFor({timeout:35000});
  assert.equal(await f.locator('html').getAttribute('data-duet-id'),'duet-'+role.toLowerCase());
  assert.equal((await getAudio()).loop,true);
  await frame.evaluate(()=>window.__neonFixtureStop());
 }
 reports.push({version,admin,pairs,spacing,soloAandB:true,errors:errs});

 await ctx.close();
}
await fs.writeFile(path.join(out,'neon-pair-playback-audit.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
}finally{await browser.close();}

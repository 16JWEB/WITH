
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const repo=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const deps=process.env.WITH_TEST_DEPS||path.join(repo,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--mute-audio','--enable-gpu','--use-angle=d3d11']});
const origin='http://test-reentry.local', evidence=process.env.REENTRY_EVIDENCE;
const cloneKey='WITH.admin.clone.formations.v2', formKey='WITH.admin.world.test-character.v1';
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const hooks=`window.__reentryProbe=()=>({character:rockActive?mysteryForm.form:originalPmxTest?.selected??'usagi',count:cloneFormation,settings:cloneSettings,cloneIds:formationClones.map(c=>c.id), errors:formationClones.map(c=>c.error??null), allowed:cloneActivationAllowed(), bridge:worldAccess(), skeleton:!!cloneSkeleton, photo:photoMode?.active===true, seat:!!seat, transition:!!doorTransition, ground:towerMode,visible:formationClones.filter(c=>c.root.visible).length,ready:formationClones.every(c=>!!c.model||!!c.native),offsets:cloneFormation?cloneOffsets(cloneSettings,cloneFormation):[],cloneLessonReady,cloneLearnedTier,dance:formationDanceFrame?.phase??'idle'});
 window.__reentryOpenSkill=()=>{skillPanel.hidden=false;skillPanel.style.display='block';if(clonePreviewChoices){clonePreviewChoices.hidden=false;clonePreviewChoices.style.display='flex';syncCloneSkill();}};
 window.__reentryCloseSkill=()=>{skillPanel.hidden=true;skillPanel.style.display='none';};
 window.__reentryOpenPoly=()=>{skillPanel.hidden=false;skillPanel.style.display='block';polyChoices.hidden=false;polyChoices.style.display='grid';void refreshReagents();};
 window.__reentryMoveOpen=()=>{for(let r=0;r<=18;r++){for(let j=0;j<16;j++){const yaw=j*Math.PI/8,p={x:player.position.x+r*Math.cos(yaw),z:player.position.z+r*Math.sin(yaw)};if(formationPathClear(p,p,rotateFormationOffsets(cloneOffsets(cloneSettings,Math.max(1,cloneFormation)),heading),(a,b,m)=>segmentClear(a,b,obstacles,m),WORLD_LIMIT-PLAYER_RADIUS)){player.position.set(p.x,groundHeightAt(p.x,p.z),p.z);return;}}}};
 window.__reentryInternalTeardown=()=>setCloneFormation(0);
`;
try{
 const ctx=await browser.newContext({viewport:{width:520,height:810}});
 await ctx.route('**/*',r=>r.abort());
 await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
  const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
  if(!rel||rel.includes('..'))return r.abort();
  try{return r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join(deps,'three',rel))});}catch{return r.abort();}
 });
 await ctx.route(origin+'/**',async r=>{
  let rel=decodeURIComponent(new URL(r.request().url()).pathname);
  if(rel==='/__test_world__')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'});
  if(rel.endsWith('/'))rel+='index.html';const file=path.resolve(repo,'.'+rel);
  if(!file.startsWith(repo+path.sep))return r.abort();
  try{
   if(rel==='/world/index.html'){
    const html=await fs.readFile(file,'utf8'),needle=" touchInteract.addEventListener('click',()=>{";
    assert(html.includes(needle));return r.fulfill({contentType:'text/html',body:html.replace(needle,hooks+needle)});
   }
   return r.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});
  }catch{return r.fulfill({status:404});}
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror:',e.message);});
 await page.goto(origin+'/__test_world__');
 const seedBook=tier=>page.evaluate(async tier=>{
  const {createAdminWallet,CLONE_LESSON_PRICES}=await import('/world/with-coin.js');
  const w=createAdminWallet({canAccess:()=>true});
  try{
   const grant=await w.provisionAdminTestCoins();if(!grant.ok)throw Error(JSON.stringify(grant));
   const paid=await w.purchaseCloneLesson(tier,CLONE_LESSON_PRICES[tier-1]);if(!paid.ok)throw Error(JSON.stringify(paid));
   const learned=await w.useCloneBook(tier);if(!learned.ok||learned.tier!==tier)throw Error(JSON.stringify(learned));
  }finally{w.dispose();}
 },tier);
 await page.evaluate(()=>{
  localStorage.setItem('WITH.admin.world.santa-poly.v1','learned');
  // Legacy saved settings have no active flag and must not summon by themselves.
  localStorage.setItem('WITH.admin.clone.formations.v2',JSON.stringify({count:1,formation:4}));
 });
 await seedBook(1);
 const setup=async(admin,reload=true)=>{
  if(reload)await page.goto(origin+'/__test_world__');
  const host=await page.locator('#world').elementHandle(),frame=await host.contentFrame();assert(frame);
  await host.evaluate((e,admin)=>e.src='/world/?map=meadow&ui=2'+(admin?'&admin=1':''),admin);
  await frame.waitForURL(/\/world\/\?/, {timeout:35000});
  const f=page.frameLocator('#world');await f.locator('#loading').waitFor({state:'attached',timeout:15000});
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  await frame.waitForFunction(()=>!!window.__reentryProbe,{},{timeout:25000});
  return {f,frame};
 };
 const choose=async(f,label,id)=>{
  const panel=f.locator('#localPmxPanel');
  const launcher=panel.getByRole('button',{name:'캐릭터 테스트',exact:true});
  if(await launcher.getAttribute('aria-expanded')!=='true')await launcher.click();
  await panel.getByRole('button',{name:label,exact:true}).click();
  if(id)await f.locator('#localPmxPanel[data-character="'+id+'"]').waitFor({timeout:90000});
  else await f.locator('#localPmxPanel:not([data-character])').waitFor();
  await launcher.click();
 };
 const give=()=>page.evaluate(({cloneKey,formKey})=>({form:localStorage.getItem(formKey),clone:JSON.parse(localStorage.getItem(cloneKey)||'null')}),{cloneKey,formKey});
 const scene=frame=>frame.evaluate(()=>window.__reentryProbe());
 const ready=async(frame,n,id)=>{try{await frame.waitForFunction(({n,id})=>{const p=window.__reentryProbe();return p.count===n&&p.character===id&&p.cloneIds.length===n&&p.ready;},{n,id},{timeout:22000});}catch(e){console.error('not ready',n,id,await scene(frame));throw e;}};
 const numbers=f=>f.locator('#cloneSkillChoices .clone-count-row button');
 let {f,frame}=await setup(true,false);
 await frame.waitForFunction(()=>window.__reentryProbe().cloneLearnedTier===1);
 assert.equal((await scene(frame)).count,0);
 await choose(f,'레니 테스트','leni');
 assert.equal((await give()).form,'leni');
 await frame.evaluate(()=>window.__reentryOpenSkill());
 assert.deepEqual(await numbers(f).allTextContents(),['0개','1개']);
 assert.equal(await numbers(f).first().getAttribute('aria-pressed'),'true');
 await f.getByRole('button',{name:'분신 1개',exact:true}).click();
 await ready(frame,1,'leni');assert.equal((await give()).clone.active,true);
 await seedBook(2);
 await frame.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await frame.waitForFunction(()=>window.__reentryProbe().cloneLearnedTier===2);
 await frame.evaluate(()=>window.__reentryOpenSkill());
 assert.deepEqual(await numbers(f).allTextContents(),['0개','1개','2개']);
 await f.getByRole('button',{name:'분신 2개',exact:true}).click();
 await ready(frame,2,'leni');assert.equal((await give()).clone.count,2);
 await f.getByRole('button',{name:'역V',exact:true}).click();
 await frame.evaluate(()=>window.__reentryMoveOpen());
 // Test persistence of a nondefault member outfit and position through the existing
 // same-key record; number/formation changes above and dismissal below use real UI.
 await page.evaluate(k=>{
  const p=JSON.parse(localStorage.getItem(k));p.members[1]={character:'usagi',avatarMode:'custom',avatar:{head:'royal-hat'}};
  p.layouts[p.formation-1].positions=[0,2,1,3];localStorage.setItem(k,JSON.stringify(p));
 },cloneKey);
 const saved=await give();assert.equal(saved.clone.active,true);assert.equal(saved.clone.variants[4],1);
 // Internal teardown must not persist a dismissal.
 await frame.evaluate(()=>window.__reentryInternalTeardown());
 assert.equal((await scene(frame)).count,0);assert.equal((await give()).clone.active,true);
 ({f,frame}=await setup(true));await ready(frame,2,'leni');
 const restored=await scene(frame);assert.deepEqual(restored.cloneIds,['leni','usagi']);
 assert.deepEqual(restored.settings,saved.clone);assert.equal(restored.dance,'idle');
 await frame.evaluate(()=>{window.__reentryMoveOpen();window.__reentryOpenSkill();});
 await frame.waitForFunction(()=>window.__reentryProbe().visible===2);
 assert.equal(await numbers(f).last().getAttribute('aria-pressed'),'true');
 if(evidence){await fs.mkdir(evidence,{recursive:true});await page.screenshot({path:path.join(evidence,'restored-test-character-clones.png')});}
 await f.getByRole('button',{name:'분신 0개',exact:true}).click();
 await ready(frame,0,'leni');
 const dismissed=await give();assert.equal(dismissed.clone.active,false);assert.equal(dismissed.clone.count,2);
 assert.deepEqual(dismissed.clone.members,saved.clone.members);assert.deepEqual(dismissed.clone.layouts,saved.clone.layouts);
 ({f,frame}=await setup(true));await ready(frame,0,'leni');
 await frame.evaluate(()=>window.__reentryOpenSkill());
 assert.equal(await numbers(f).first().getAttribute('aria-pressed'),'true');
 if(evidence)await page.screenshot({path:path.join(evidence,'dismissed-after-reentry.png')});
 await frame.evaluate(()=>window.__reentryCloseSkill());
 await choose(f,'수제자 테스트','apprentice');
 assert.equal((await give()).form,'apprentice');
 ({f,frame}=await setup(true));await ready(frame,0,'apprentice');
 await choose(f,'우사기 복원',null);assert.equal((await give()).form,'usagi');
 ({f,frame}=await setup(true));await ready(frame,0,'usagi');
 // Exercise the real learned polymorph route separately from the test selector.
 await page.evaluate(async()=>{
  const {createAdminWallet,POLYMORPH_REAGENTS}=await import('/world/with-coin.js');
  const w=createAdminWallet({canAccess:()=>true});
  try{
   const buy=await w.purchasePolymorphReagent('felix',POLYMORPH_REAGENTS.felix.price);if(!buy.ok)throw Error(JSON.stringify(buy));
   const use=await w.usePolymorphReagent('felix');if(!use.ok)throw Error(JSON.stringify(use));
  }finally{w.dispose();}
 });
 await frame.evaluate(()=>window.__reentryOpenPoly());
 await f.locator('#polySkillChoices').getByRole('button',{name:'펠릭스',exact:true}).click();
 await ready(frame,0,'felix');assert.equal((await give()).form,'felix');
 ({f,frame}=await setup(true));await ready(frame,0,'felix');
 // Authenticate a public-world load on the same device. Test-only stores remain present but inert.
 await page.evaluate(({cloneKey,formKey})=>{const s=JSON.parse(localStorage.getItem(cloneKey));s.active=true;localStorage.setItem(cloneKey,JSON.stringify(s));localStorage.setItem(formKey,'leni');},{cloneKey,formKey});
 ({f,frame}=await setup(false));await ready(frame,0,'usagi');
 assert.equal(await f.locator('#localPmxPanel').count(),0);assert.deepEqual(errors,[]);
 const report={rank1:['0','1'],rank2:['0','1','2'],saved:saved.clone,restored:restored.cloneIds,disabledRetainsPreference:dismissed.clone.count,apprentice:true,usagiReset:true,learnedPolymorph:true,officialUnaffected:true,danceAutoplay:false,errors};
 if(evidence)await fs.writeFile(path.join(evidence,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
}finally{await browser.close();}

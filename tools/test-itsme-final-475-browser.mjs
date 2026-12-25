
import assert from 'node:assert/strict';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(),origin='http://127.0.0.1:18939';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.svg':'image/svg+xml'};
try{
 const mobile=process.argv.includes('--mobile');
 const ctx=await browser.newContext(mobile?{viewport:{width:400,height:785},hasTouch:true,isMobile:true,deviceScaleFactor:1}:{viewport:{width:1100,height:800}});
 const route=async r=>{
  const u=new URL(r.request().url());
  const send=async (f)=>{
   let body=await fs.readFile(f);
   if(u.pathname==='/world/'){
    const src=body.toString('utf8'),start=" touchInteract.addEventListener('click',()=>{";
    assert(src.includes(start));
    const near="window.__itsQA=()=>({time:arrest2TestDance?.time??0,roles:formationClones.filter(c=>c.sharedPose).map(c=>c.sharedRole)});window.__itsClones=(n,tier=4)=>{cloneLessonReady=true;cloneLearnedTier=tier;cloneSettings.count=n;selectCloneGroup(cloneGroup(cloneSettings.formation));setCloneFormation(n);return cloneFormation;};window.__itsSeek=t=>{const a=window.__itsAudio;if(!a)return null;a.currentTime=t;return {duration:a.duration};};const ItsTestAudio=window.Audio;window.Audio=new Proxy(ItsTestAudio,{construct(target,args){const a=Reflect.construct(target,args);if(String(args[0]).includes('ITSME_S.m4a'))window.__itsAudio=a;return a;}});"+"window.__pikaRest=()=>{const body=rig.getObjectByName(\"Sculpted seamless head and body\"),rest=body.geometry.getAttribute(\"withRestPosition\"),position=body.geometry.getAttribute(\"position\"),shader={vertexShader:\"#include <begin_vertex>\",fragmentShader:\"#include <tonemapping_fragment>\",uniforms:{}};body.material.onBeforeCompile(shader,renderer);return {wear:body.material.customProgramCacheKey().includes(\"with-pikachu-original-shape\")&&shader.vertexShader.includes(\"vPikaRest = withRestPosition;\"),separate:!!rest&&rest!==position&&rest.array!==position.array,count:rest?.count??null,positionCount:position.count};};window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__handsState=()=>({char:originalPmxTest?.selected||'usagi',id:arrest2TestDance?.danceId,state:document.documentElement.dataset.duetState,time:arrest2TestDance?.time??0});window.__selectTest=async id=>{stopMojiriDance(true);return id==='usagi'?originalPmxTest.restore():await originalPmxTest.select(id);};window.__directNeon=()=>playWorldDance('duet-a');";
    const marker='   startAcademyMotionPreview=()=>';
    assert(src.includes(marker));
    const probe="window.__shopActors=()=>({time:inlineDance?.position??0,worldClones:formationClones.length,active:inlineDance?.active===true,actors:(inlineDance?.renderedActors??[]).map(a=>{const items=[];let first=null;a.group.traverse(n=>{if(n.visible&&n.userData?.danceAttachment)items.push(n.userData.danceAttachment);if(!first&&n.isBone)first=n;});return {id:a.id,role:a.role,items,skinned:!!first};})});";
    body=src.replace(start,near+start).replace(marker,probe+marker);
   }
   const range=r.request().headers().range;
   if(range&&f.endsWith('.m4a')){
    const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;
     if(a<=b)return r.fulfill({status:206,contentType:mime['.m4a'],headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}
   }
   return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
  };
  try {
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/'))return await send(path.join(three,'three',u.pathname.split('three@0.170.0/')[1]));
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const f=document.querySelector("#world"),admin=location.search.includes("admin");window.withWorldAccess=w=>admin&&w===f.contentWindow;localStorage.setItem(admin?"WITH.admin.world.avatar.v1":"WITH.world.avatar.v1",JSON.stringify({head:"santa-hat"}));f.src="/world/?map=meadow&house=motion-academy"+(admin?"&admin=1":"");</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))return r.abort();return await send(f);
  }catch(e){return r.fulfill({status:404,body:e.message});}
 };
 await ctx.route('**/*',route);
 const page=await ctx.newPage(),errors=[],requests=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text());});
 await page.goto(origin+'/host');
 const w=page.frameLocator('#world');
 await w.locator('#worldVersionNumber').waitFor({state:'attached'});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const frame=page.frames().find(f=>f.url().includes('/world/'));
 const openDance=async()=>{
  await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();
  const inv=w.locator('#avatarInventory');await inv.getByRole('button',{name:'모션',exact:true}).click();
  await inv.locator('[data-tab="dance"]').click();return inv;
 };
 const openAcademy=async()=>{
  await frame.evaluate(()=>window.__nearCoach());
  if(mobile)await w.locator('#touchInteract').tap();else await w.locator('#academyNpcAction').click();
  const shop=w.locator('#motionAcademyDialog');await shop.locator('[data-tab="dance"]').click();return shop;
 };
 const verifyPikachu=async(f,view,admin)=>{
  assert.equal((await f.evaluate(()=>window.__pikaRest())).wear,false,'not equipped before test');
  const purchased=await f.evaluate(async admin=>{
   const m=await import('/world/with-coin.js'),wallet=(admin?m.createAdminWallet:m.createWorldWallet)({canAccess:()=>true});
   try{
    await wallet.earn({id:'rest-coordinates-fixture',source:'event',amount:1600});
    const result=await wallet.purchaseFashion('pikachu-outfit',1000);
    if(result.ok)localStorage.setItem(admin?'WITH.admin.world.avatar.v1':'WITH.world.avatar.v1',JSON.stringify({costume:'pikachu-outfit'}));
    return result.ok;
   }finally{wallet.dispose();}
  },admin);
  assert.ok(purchased,'retains existing paid equipment policy');
  await f.evaluate(()=>location.reload()).catch(()=>{});
  await view.locator('#loading').waitFor({state:'hidden',timeout:90000});
  await f.waitForFunction(()=>window.__pikaRest?.().wear===true,null,{timeout:45000});
  const rest=await f.evaluate(()=>window.__pikaRest());assert.equal(rest.separate,true);assert.equal(rest.count,rest.positionCount);
  assert.ok(rest.count>100);console.log((admin?'Admin':'Official')+' real equipment: paid Pikachu body uses independent rest coordinates ('+rest.count+' vertices).');
 };
 const wallet=()=>frame.evaluate(async()=>{const {createWorldWallet}=await import('/world/with-coin.js?v=neon-ab-paid1');const w=createWorldWallet({canAccess:()=>true});try{return await w.readDanceOwnership();}finally{w.dispose();}});

 const hidden=inv=>inv.locator('[data-dance-id="itsme-hands"]');const previous=inv=>inv.locator('[data-dance-id="itsme-new"]');
 const retired=inv=>inv.locator('[data-dance-id="itsme"]');
 let inv=await openDance();
 assert.equal(await hidden(inv).count(),0);assert.equal(await previous(inv).count(),0);
 assert.equal(await inv.locator('[data-dance-id="neon"]').count(),0);
 assert.equal(await w.locator('#worldVersionNumber').textContent(),WORLD_VERSION.release);
 assert.equal(await frame.evaluate(()=>JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['./retarget-test/itsme-rotation-admin.mjs?v=itsme-connected-467']),'./retarget-test/itsme-rotation-final-475.mjs?v=itsme-final-475-287');
 await inv.evaluate(el=>el.close());
 const publicShop=await openAcademy();
 assert.equal(await hidden(publicShop).count(),1);assert.match(await hidden(publicShop).locator(".dance-buy").textContent(),/3,000/);assert.equal(await previous(publicShop).count(),0);assert.equal(requests.some(x=>x.includes('/itsme-connected/')||x.includes('/itsme-new/')||x.includes('/itsme-test-471/')||x.includes('/itsme-test-472/')||x.includes('/itsme-test-473/')||x.includes('/itsme-test-474/')||x.includes('/itsme-final-475/')),false);
 assert.equal(await publicShop.locator('[data-dance-product="neon-ab"]').count(),1);
 assert.deepEqual(errors,[]);
 await page.goto(origin+'/host?admin');
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const af=page.frames().find(f=>f.url().includes('/world/'));
 assert.equal(await w.locator('#worldVersionNumber').textContent(),WORLD_VERSION.admin);
 assert.equal(await af.evaluate(()=>JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['./retarget-test/itsme-rotation-admin.mjs?v=itsme-connected-467']),'./retarget-test/itsme-rotation-final-475.mjs?v=itsme-final-475-287');
 const adminDance=async()=>{await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();const d=w.locator('#avatarInventory');await d.getByRole('button',{name:'모션',exact:true}).click();await d.locator('[data-tab="dance"]').click();return d;};
 await af.evaluate(()=>window.__nearCoach());
 if(mobile)await w.locator('#touchInteract').tap();else await w.locator('#academyNpcAction').click();
 const shop=w.locator('#motionAcademyDialog');await shop.locator('[data-tab="dance"]').click();
 const row=hidden(shop);assert.equal(await row.count(),1);assert.equal(await previous(shop).count(),0);assert.equal(await retired(shop).count(),0);
 async function visibleRole(picker,value){
   assert.ok(await picker.isVisible());
   assert.equal(await picker.inputValue(),value);
   const style=await picker.evaluate(el=>{
     const c=getComputedStyle(el),arrow=el.nextElementSibling,a=getComputedStyle(arrow),p=el.getBoundingClientRect(),r=arrow.getBoundingClientRect();
     return {appearance:c.appearance,fg:c.color,bg:c.backgroundColor,contentWidth:el.clientWidth-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight),height:p.height,arrow:a.borderRightStyle,arrowWidth:r.width,aria:arrow.getAttribute('aria-hidden'),arrowTarget:a.pointerEvents,inBounds:r.right<p.right&&r.left>p.left&&p.right<=innerWidth};
   });
   assert.equal(style.appearance,'none');assert.notEqual(style.fg,style.bg);
   assert.ok(style.contentWidth>=18&&style.height>=38,JSON.stringify(style));
   assert.ok(style.arrow==='solid'&&style.arrowWidth>4&&style.aria==='true'&&style.arrowTarget==='none'&&style.inBounds,JSON.stringify(style));
 }

 async function expectCast(roles){
  await af.waitForFunction(expected=>{const s=window.__shopActors();return s.time>.15&&s.actors.length===expected.length&&s.actors.every((a,i)=>a.role===expected[i]&&a.skinned);},roles,{timeout:45000});
  assert.equal((await af.evaluate(()=>window.__shopActors())).worldClones,0);
 }
 assert.equal(await previous(shop).count(),0);console.log('Legacy V2 visible row removed; only final 잇츠미.');
 for(const role of ['A','B','C','D','E']){
  await row.locator('[data-dance-preview="itsme-hands-'+role+'"]').click();
  await expectCast(['itsme-hands-'+role]);
 }
 await row.getByRole('button',{name:'듀엣',exact:true}).click();
 assert.equal(await row.getByRole('button',{name:'듀엣',exact:true}).getAttribute('data-mode-selected'),'true');
 assert.ok(['flex-end','flow-end','end'].includes(await row.locator('.dance-product-controls').evaluate(e=>getComputedStyle(e).justifyContent)));
 await visibleRole(row.locator('select').nth(0),'A');
 await visibleRole(row.locator('select').nth(1),'B');

 await row.getByRole('combobox',{name:'듀엣 첫 배역'}).selectOption('E');
 await row.getByRole('combobox',{name:'듀엣 둘째 배역'}).selectOption('E');
 assert.ok(await row.getByRole('button',{name:'듀엣 재생',exact:true}).isDisabled());
 await row.getByRole('combobox',{name:'듀엣 둘째 배역'}).selectOption('C');
 await row.getByRole('button',{name:'듀엣 재생',exact:true}).click();
 await expectCast(['itsme-hands-E','itsme-hands-C']);
 await row.getByRole('button',{name:'5인 군무',exact:true}).click();
 await expectCast(['itsme-hands-A','itsme-hands-B','itsme-hands-C','itsme-hands-D','itsme-hands-E']);
 for(const t of [3.10,4.53,5.97,12.83,14.40,19.93,22.3,22.87,24.63,25.60,26.00,33.23,35.6,39.5,47.0,48.57,50.07,52.10,53.60,57,60,61.8,62.5,64.23,64.43,64.60,64.80,65.20,65.83,66.4,68.1,68.6,69.4,72.3,73.3,74.43,75.1,75.37,81.23,83.10,84.0,85.0,87.7,90.5,100,107.23,108.73,110.83,112.27,113.87,116.0,116.33,116.50,116.73,116.93,117.50,118.30,119.10,119.50,120.17,121.00,122.33,126.50,130.50,134.20,137.5,138.8]){
   await shop.locator('.dance-transport input[type=range]').evaluate((el,t)=>{el.value=String(t);el.dispatchEvent(new Event('input',{bubbles:true}));},t);
   await af.waitForFunction(t=>{const s=window.__shopActors();return s.time>=t-.15&&s.time<t+4&&s.actors.length===5&&s.actors.every(a=>a.skinned);},t,{timeout:10000});
 }
 assert.ok(['A','B','C','D','E'].every(r=>requests.some(x=>x.includes('/itsme-test-471/'+r+'.qdelta'))&&requests.some(x=>x.includes('/itsme-test-472/'+r+'.qdelta'))&&requests.some(x=>x.includes('/itsme-test-473/'+r+'.qdelta'))&&requests.some(x=>x.includes('/itsme-final-475/'+r+'.qdelta'))));assert.ok(requests.some(x=>x.includes('/itsme-test-474/jump-air-sparse-f32.json')));console.log('All prior qdelta and one source jump scalar sidecar requested; jump seeks passed.');
 await shop.locator('.dance-transport input[type=range]').evaluate(el=>{el.value='138.8';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await af.waitForFunction(()=>{const s=window.__shopActors();return s.time>=138.7&&s.actors.length===5;},null,{timeout:10000});
 console.log('Test shop: all solos, selectable duet, 5 unique roles, transport and no world clones.');
 assert.equal(await row.getByRole('button',{name:'5인 v2',exact:true}).count(),0);
 assert.equal(await row.locator('strong').textContent(),'잇츠미');
 const newRow=shop.locator('[data-dance-id="itsme-hands"]');
 assert.equal(await newRow.locator('strong').textContent(),'잇츠미');
 assert.equal(await newRow.locator('[data-dance-preview="itsme-hands-A"]').count(),1);
 await newRow.locator('[data-dance-preview="itsme-hands-A"]').click();
 await expectCast(['itsme-hands-A']);
 await newRow.getByRole('button',{name:'5인 군무',exact:true}).click();
 await expectCast(['itsme-hands-A','itsme-hands-B','itsme-hands-C','itsme-hands-D','itsme-hands-E']);
 await shop.getByRole('button',{name:'닫기',exact:true}).click();
 await af.waitForFunction(()=>!window.__shopActors().active&&window.__shopActors().actors.length===0);
 const states=async expected=>{
   await w.locator('html[data-duet-state="playing"],html[data-duet-state="error"]').waitFor({state:'attached',timeout:60000});
   assert.equal(await w.locator('html').getAttribute('data-duet-state'),'playing',await w.locator('html').getAttribute('data-duet-error')??'');
   const seek=await af.evaluate(()=>window.__itsSeek(138.8));
   assert.ok(seek&&seek.duration>=138.8);
   await af.waitForFunction(n=>{const s=window.__itsQA();return s.time>138.5&&s.roles.length===n;},expected.length,{timeout:15000});
   assert.deepEqual((await af.evaluate(()=>window.__itsQA())).roles,expected);
   await af.evaluate(()=>window.__stopNeon());
 };
 inv=await adminDance();
 await hidden(inv).getByRole('button',{name:'잇츠미 A 춤추기'}).click();
 await states([]);console.log("Usagi inventory solo passed");
 for(const char of ["leni","felix","apprentice"]){const yes=await af.evaluate(id=>window.__selectTest(id),char);assert(yes!==false);await af.waitForFunction(id=>window.__handsState().char===id,char,{timeout:90000});inv=await adminDance();await hidden(inv).getByRole("button",{name:"\uC787\uCE20\uBBF8 A \uCDA4\uCD94\uAE30"}).click();await states([]);console.log("Inventory solo passed",char);}
 await af.evaluate(()=>window.__selectTest("leni"));await af.waitForFunction(()=>window.__handsState().char==="leni",null,{timeout:90000});
 // Each learned clone tier exposes its own slots; all summoned members share one audio clock.
 for(const count of [1,2,3,4]){
  assert.equal(await af.evaluate(n=>window.__itsClones(n,n),count),count);
  inv=await adminDance();const r=hidden(inv),duet=r.getByRole('button',{name:'듀엣',exact:true}),group=r.getByRole('button',{name:'5인 군무',exact:true});
  await duet.click();
  assert.equal(await duet.getAttribute('data-mode-selected'),'true');
  assert.equal(await group.getAttribute('data-mode-selected'),'false');
  assert.ok(['flex-end','flow-end','end'].includes(await r.locator('.itsme-role-controls').evaluate(e=>getComputedStyle(e).justifyContent)));
  assert.equal(await duet.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(112, 84, 146)');
  const roles=r.locator('select');
  for(let i=0;i<=count;i++){await visibleRole(roles.nth(i),'ABCDE'[i]);assert.equal(await roles.nth(i).getAttribute('aria-label'),i?'분신 '+i:'본체');}
  for(let i=count+1;i<5;i++)assert.ok(await roles.nth(i).isHidden());
  const begin=r.getByRole('button',{name:'함께 추기'});
  await roles.nth(0).selectOption('B');assert.ok(await begin.isDisabled());
  await roles.nth(0).selectOption('A');assert.ok(await begin.isEnabled());
  await group.click();assert.equal(await group.getAttribute('data-mode-selected'),'true');assert.equal(await duet.getAttribute('data-mode-selected'),'false');
  if(count<4){assert.ok(await begin.isDisabled());await duet.click();assert.ok(await begin.isEnabled());}
  // Explicit user order, not alphabetical fallback.
  if(count===4){
   await roles.nth(0).selectOption('E');await roles.nth(4).selectOption('A');
   assert.ok(await begin.isEnabled());
  }
  await begin.click();
  const expected=count===4?['B','C','D','A']:'BCDE'.slice(0,count).split('');
  await states(expected.map(x=>'itsme-hands-'+x));
  console.log('Clone tier '+count+' role selection and playback passed');
 }
 inv=await adminDance();
 assert.equal(await hidden(inv).getByRole('button',{name:'5인 v2',exact:true}).count(),0);
 assert.equal(await retired(inv).count(),0);assert.equal(await hidden(inv).count(),1);assert.equal(await previous(inv).count(),0);assert.ok(['A','B','C','D','E'].every(r=>requests.some(x=>x.includes('/itsme-connected/'+r+'.rotation'))));
 assert.deepEqual(errors,[]);
 console.log('Verified purchased-only public inventory and retained paid NEON/Its Me shop; admin preview, solo, duet and five unique roles at source tail.');
}finally{await browser.close();}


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
    const near="window.__directIts=()=>startDuetTest(\"itsme-hands-A\",null,{neonPolish:false});window.__itsGate=()=>itsmeWorldAccess(\"itsme-hands-A\");window.__itsQA=()=>({time:arrest2TestDance?.time??0,roles:formationClones.filter(c=>c.sharedPose).map(c=>c.sharedRole)});window.__itsClones=(n,tier=4)=>{cloneLessonReady=true;cloneLearnedTier=tier;cloneSettings.count=n;selectCloneGroup(cloneGroup(cloneSettings.formation));setCloneFormation(n);return cloneFormation;};window.__itsSeek=t=>{const a=window.__itsAudio;if(!a)return null;a.currentTime=t;return {duration:a.duration};};const ItsTestAudio=window.Audio;window.Audio=new Proxy(ItsTestAudio,{construct(target,args){const a=Reflect.construct(target,args);if(String(args[0]).includes('ITSME_S.m4a'))window.__itsAudio=a;return a;}});"+"window.__pikaRest=()=>{const body=rig.getObjectByName(\"Sculpted seamless head and body\"),rest=body.geometry.getAttribute(\"withRestPosition\"),position=body.geometry.getAttribute(\"position\"),shader={vertexShader:\"#include <begin_vertex>\",fragmentShader:\"#include <tonemapping_fragment>\",uniforms:{}};body.material.onBeforeCompile(shader,renderer);return {wear:body.material.customProgramCacheKey().includes(\"with-pikachu-original-shape\")&&shader.vertexShader.includes(\"vPikaRest = withRestPosition;\"),separate:!!rest&&rest!==position&&rest.array!==position.array,count:rest?.count??null,positionCount:position.count};};window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__handsState=()=>({char:originalPmxTest?.selected||'usagi',id:arrest2TestDance?.danceId,state:document.documentElement.dataset.duetState,time:arrest2TestDance?.time??0});window.__selectTest=async id=>{stopMojiriDance(true);return id==='usagi'?originalPmxTest.restore():await originalPmxTest.select(id);};window.__directNeon=()=>playWorldDance('duet-a');";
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


 const hidden=inv=>inv.locator('[data-dance-id="itsme-hands"]');
 const previous=inv=>inv.locator('[data-dance-id="itsme-new"]');
 let inv=await openDance();
 assert.equal(await hidden(inv).count(),0);assert.equal(await previous(inv).count(),0);
 assert.equal(await frame.evaluate(()=>window.__itsGate()),false);
 await inv.evaluate(el=>el.close());
 await frame.evaluate(()=>window.__directIts());
 assert.notEqual(await frame.evaluate(()=>window.__handsState().state),'playing');
 const shop=await openAcademy(),row=hidden(shop);
 assert.equal(await row.count(),1);assert.equal(await previous(shop).count(),0);assert.equal(await shop.locator('[data-dance-product="neon-ab"]').count(),1);
 assert.equal(await row.locator('strong').textContent(),'\uC787\uCE20\uBBF8');
 assert.equal(await w.locator('#worldVersionNumber').textContent(),WORLD_VERSION.release);assert.match(await frame.evaluate(()=>JSON.parse(document.querySelector('script[type=importmap]').textContent).imports['./retarget-test/itsme-rotation-admin.mjs?v=itsme-connected-467']),/itsme-rotation-final-478/);
 const buy=row.locator('button.dance-buy');await row.locator('button.dance-buy:enabled').waitFor();
 assert.match(await buy.textContent(),/3,000/);
 await buy.click();await w.locator('#withGameConfirmAccept').click();
 await shop.locator('[data-error]').filter({hasText:'\uC704\uB4DC\uCF54\uC778\uC774 \uBD80\uC871\uD569\uB2C8\uB2E4.'}).waitFor();
 assert.deepEqual((await wallet()).ids,[]);
 await frame.evaluate(async()=>{const {createWorldWallet}=await import('/world/with-coin.js?v=itsme-shop-476');const w=createWorldWallet({canAccess:()=>true});try{const r=await w.earn({id:'itsme-purchase-fixture',source:'event',amount:3500});if(!r.ok)throw Error(JSON.stringify(r));}finally{w.dispose();}});
 await buy.click();await w.locator('#withGameConfirmCancel').click();assert.equal((await wallet()).balance,3500);
 await buy.click();assert.match(await w.locator('#withGameConfirmMessage').textContent(),/3,000/);await w.locator('#withGameConfirmAccept').click();
 await row.locator('.dance-shop-owned').waitFor();assert.equal(await buy.count(),0);
 assert.deepEqual(await wallet(),{ok:true,ids:['itsme-hands'],balance:500,revision:2});
 const duplicate=await frame.evaluate(async()=>{const m=await import('/world/with-coin.js?v=itsme-shop-476');const w=m.createWorldWallet({canAccess:()=>true});try{return await w.purchaseDance('itsme-hands',3000);}finally{w.dispose();}});
 assert.equal(duplicate.ok,true);assert.equal(duplicate.duplicate,true);assert.equal(duplicate.balance,500);
 await row.locator('[data-dance-preview="itsme-hands-A"]').click();
 await frame.waitForFunction(()=>window.__shopActors().actors.some(a=>a.role==='itsme-hands-A'&&a.skinned),null,{timeout:45000});
 await shop.evaluate(el=>el.close());
 await frame.evaluate(()=>location.reload()).catch(()=>{});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 inv=await openDance();await hidden(inv).waitFor();assert.equal(await hidden(inv).count(),1);assert.equal(await previous(inv).count(),0);
 assert.equal(await frame.evaluate(()=>window.__itsGate()),true);
 assert.deepEqual((await wallet()).ids,['itsme-hands']);
 for(const role of ['A','B','C','D','E']){
  await hidden(inv).getByRole('button',{name:'\uC787\uCE20\uBBF8 '+role+' \uCDA4\uCD94\uAE30'}).click();
  await frame.waitForFunction(id=>{const s=window.__handsState();return s.id===id&&s.state==='playing'&&s.time>.05;},'itsme-hands-'+role,{timeout:45000});
  await frame.evaluate(()=>window.__stopNeon());inv=await openDance();
 }
 await inv.evaluate(el=>el.close());
 assert.equal(await frame.evaluate(()=>window.__itsClones(4,4)),4);
 inv=await openDance();await hidden(inv).getByRole('button',{name:'5\uC778 \uAD70\uBB34',exact:true}).click();
 await hidden(inv).getByRole('button',{name:'\uD568\uAED8 \uCD94\uAE30'}).click();
 await frame.waitForFunction(()=>{const q=window.__itsQA();return q.time>.05&&q.roles.join(',')==='itsme-hands-B,itsme-hands-C,itsme-hands-D,itsme-hands-E';},null,{timeout:45000});
 for(const t of [12.83,25.60,57.53,58,59.57,60.33,64.43,79.33,79.83,80.5,81.13,81.7,83.10,85,116.5,127.97,128.87,129.07,129.2,129.87,130.5,138.8]){await frame.evaluate(t=>window.__itsSeek(t),t);await frame.waitForFunction(t=>Math.abs(window.__itsQA().time-t)<2,t,{timeout:10000});}
 assert.ok('ABCDE'.split('').every(r=>requests.some(x=>x.includes('/itsme-final-478/'+r+'.sdelta'))&&requests.some(x=>x.includes('/itsme-final-478/'+r+'.qdelta'))));assert.deepEqual(errors,[]);console.log('PASS public shop single row, absent unowned inventory, insufficient/cancel/paid/duplicate/persistence and A-E solo/5-person seek.');
 await page.goto(origin+'/host?admin');
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const af=page.frames().find(f=>f.url().includes('/world/'));
 assert.equal(await w.locator('#worldVersionNumber').textContent(),WORLD_VERSION.admin);
 await af.evaluate(()=>window.__nearCoach());
 if(mobile)await w.locator('#touchInteract').tap();else await w.locator('#academyNpcAction').click();
 const adminShop=w.locator('#motionAcademyDialog');await adminShop.locator('[data-tab="dance"]').click();
 assert.equal(await hidden(adminShop).count(),1);assert.equal(await previous(adminShop).count(),0);assert.equal(await hidden(adminShop).locator('.dance-buy').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS admin single existing free test row; '+(mobile?'mobile':'PC'));
}finally{await browser.close();}

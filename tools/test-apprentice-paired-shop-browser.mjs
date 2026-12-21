
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(),origin='http://127.0.0.1:18788';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.svg':'image/svg+xml'};
try{
 const ctx=await browser.newContext({viewport:{width:1100,height:800}});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  const send=async (f)=>{
   let body=await fs.readFile(f);
   if(u.pathname==='/world/'){
    const src=body.toString('utf8'),start=" touchInteract.addEventListener('click',()=>{";
    assert(src.includes(start));
    body=src.replace(start,"window.__seekApprentice=()=>{const p=academyApprentice;for(let r=.6;r<3;r+=.2)for(let j=0;j<16;j++){const x=p.x+Math.sin(j*Math.PI/8)*r,z=p.z+Math.cos(j*Math.PI/8)*r;player.position.set(x,groundHeightAt(x,z),z);if(nearApprentice())return true;}return false;};window.__cloneState=()=>({learned:cloneLearnedTier,count:cloneFormation,ready:formationClones.length,duet:formationClones.some(c=>c.sharedPose),admin:hasAdminAccess()});window.__stopNeon=()=>stopMojiriDance(true);window.__goStage=()=>{for(let r=0;r<12;r+=.5)for(let j=0;j<16;j++){const x=r*Math.sin(j*Math.PI/8),z=r*Math.cos(j*Math.PI/8),p={x,z},yaw=0,offsets=rotateFormationOffsets(neonPairPlan('A',1).offsets,yaw);if(formationPathClear(p,p,offsets,(a,b,m)=>segmentClear(a,b,obstacles,m),WORLD_LIMIT-PLAYER_RADIUS)){player.position.set(x,groundHeightAt(x,z),z); heading=yaw; player.rotation.y=yaw; return true;}}return false;};"+start);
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
   if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world" src="/world/?map=meadow&house=motion-academy"></iframe><script>window.withWorldAccess=w=>false</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))return r.abort();return await send(f);
  }catch(e){return r.fulfill({status:404,body:e.message});}
 });
 await ctx.addInitScript(()=>{
  const OriginalAudio=window.Audio;
  window.Audio=function(src){const a=new OriginalAudio(src);if(String(src).includes('NEON-upload-audio'))window.__cloneNeonAudio=a;return a;};
  window.Audio.prototype=OriginalAudio.prototype;
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Native modal: '+d.message());void d.dismiss();});
 await page.goto(origin+'/host');
 const w=page.frameLocator('#world');
 await w.locator('#worldVersionNumber').waitFor({state:'attached'});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const frame=page.frames().find(f=>f.url().includes('/world/'));

 const openBag=async()=>{
  await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();
  return w.locator('#avatarInventory');
 };
 const openMotion=async area=>{const inv=await openBag();await inv.getByRole('button',{name:'모션',exact:true}).click();await inv.locator('[data-tab="'+area+'"]').click();return inv;};
 const ap=w.locator('#academyApprenticeDialog');
 const openApprentice=async()=>{assert(await frame.evaluate(()=>window.__seekApprentice()));await w.locator('#academyApprenticeAction').click();await ap.waitFor({state:'visible'});};
 const wallet=async(action)=>frame.evaluate(async action=>{
  const {createWorldWallet}=await import('/world/with-coin.js?v=public-clones1');
  const wallet=createWorldWallet({canAccess:()=>true,canUseCloneLessons:()=>localStorage.getItem('WITH.world.santa-poly.v1')==='learned'});
  try{
   if(action==='unqualified')return await wallet.purchaseCloneLesson(1,2000);
   if(action==='credit')return await wallet.earn({source:'event',id:'clone-browser-fixture',amount:8500});
   if(action==='buy-neon')return await wallet.purchaseDance('neon-ab',3000);
   if(action==='duplicate')return await wallet.purchaseCloneLesson(1,2000);
   if(action==='skip')return await wallet.purchaseCloneLesson(3,5000);
   return await wallet.readCloneLesson();
  }finally{wallet.dispose();}
 },action);
 assert.equal((await frame.evaluate(()=>window.__cloneState())).admin,false);
 assert.equal(await w.locator('[aria-label="군무 성능 진단"]').count(),0);
 await openApprentice();assert.equal(await ap.locator('[data-clone-lessons]').isVisible(),false);
 assert.equal((await wallet('unqualified')).code,'denied');
 await ap.getByRole('button',{name:'대화 마치기',exact:true}).click();
 let inv=await openMotion('clone');
 assert.equal(await inv.getByRole('button',{name:'분신 1개',exact:true}).count(),0);
 await inv.evaluate(el=>el.close());
 // Fixture only: stand in for already completing Santa's legitimate lesson in this test profile.
 await frame.evaluate(()=>{
   localStorage.setItem('WITH.world.santa-poly.v1','received');
   localStorage.setItem('WITH.world.portal-spellbook.v1','received');
  });
  inv=await openBag();
  await inv.getByRole('button',{name:/^\uc77c\ubc18 \uc544\uc774\ud15c/}).click();
  await inv.locator('[data-general-item=polymorph-book]').click();
  await inv.getByRole('button',{name:'\ucc45 \uc77d\uae30',exact:true}).click();
  await inv.getByRole('button',{name:'\ub9c8\ubc95 \ubc30\uc6b0\uae30',exact:true}).click();
  await w.locator('#portalLearnedTitle').getByText(/\ud3f4\ub9ac\ubaa8\ud504/).waitFor();
  await w.locator('#portalLearnedDialog button').click();
  assert.equal(await inv.locator('[data-general-item=polymorph-book]').count(),0);
  await inv.locator('[data-general-item=portal-book]').click();
  await inv.getByRole('button',{name:/\ub9c8\ubc95\uc11c \uc77d\uace0/}).click();
  await w.locator('#portalLearnedTitle').getByText(/\uc21c\uac04\uc774\ub3d9/).waitFor();
  await w.locator('#portalLearnedDialog button').click();
  assert.equal(await inv.locator('[data-general-item=portal-book]').count(),0);
  await inv.evaluate(el=>el.close());
 assert((await wallet('credit')).ok);
 await openApprentice();await ap.locator('[data-clone-lessons]').waitFor({state:'visible'});
 const lessons=ap.locator('[data-lesson-list] .apprentice-product');
 const tier1=lessons.nth(0).getByRole('button'),tier2=lessons.nth(1).getByRole('button');
 await tier1.waitFor();assert.equal(await lessons.count(),4);
 assert.deepEqual((await lessons.locator('.apprentice-price').allTextContents()).map(x=>x.replace(/[^0-9,]/g,'')),['2,000','3,000','5,000','8,000']);
 assert(await tier2.isDisabled());
 await tier1.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 await w.locator("#withGameConfirmCancel").click();
 assert.equal((await wallet()).balance,8500);
 await tier1.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 assert.match(await w.locator("#withGameConfirmMessage").textContent(),/2,000/);
 await w.locator("#withGameConfirmAccept").click();
 await ap.locator('[data-lesson-status]').getByText(/구매 완료/).waitFor();
 let state=await wallet();assert.equal(state.balance,6500);assert.equal(state.tier,0);assert.equal(state.states[0],'owned');assert((await wallet('duplicate')).duplicate);
 assert.equal((await wallet('skip')).code,'prerequisite');assert(await tier2.isDisabled());

 inv=w.locator('#avatarInventory');
 await inv.locator('[data-general-item=clone-1]').waitFor();
 assert.equal(await inv.locator('.general-item-slot').count(),8);
 assert.equal(await inv.getByRole('button',{name:'\uC2A4\uD0AC\uBD81 \uC0AC\uC6A9',exact:true}).isVisible(),false);
 await inv.locator('[data-general-item=clone-1]').click();
 assert.equal(await inv.getAttribute('data-inventory-tab'),'general');
 let a=await ap.boundingBox(),b=await inv.boundingBox();
 assert.ok(a.x+a.width<=b.x+1,JSON.stringify({a,b}));
 const h=await ap.locator('.apprentice-head h2').boundingBox();
 await page.mouse.move(h.x+14,h.y+7);await page.mouse.down();await page.mouse.move(h.x+40,h.y+29,{steps:5});await page.mouse.up();
 assert.ok((await ap.boundingBox()).x>a.x+8);
 await inv.getByRole('button',{name:'\uC2A4\uD0AC\uBD81 \uC0AC\uC6A9',exact:true}).click();
 await w.locator('#portalLearnedTitle').getByText(/\uBD84\uC2E0\uC220 \uC785\uBB38 \uC2B5\uB4DD \uC644\uB8CC/).waitFor();
 await w.locator('#portalLearnedDialog button').click();
 assert.equal((await wallet()).tier,1);
 assert.ok(await tier2.isEnabled());
 assert.equal(await ap.isVisible(),true);

  const preview=ap.locator('.reagent-preview-panel');
  await ap.locator('[data-reagent=leni] button.apprentice-preview').click();
  try{await preview.locator('canvas').waitFor({state:'visible',timeout:20000});}
  catch(e){console.log(await preview.textContent(),await ap.locator('[data-reagent-status]').textContent(),errors);throw e;}
  const view=await preview.locator('.reagent-preview-view').boundingBox();
  assert.ok(view.height<=156&&view.height>=92,JSON.stringify(view));
  await page.mouse.move(view.x+view.width*.5,view.y+view.height*.5);
  await page.mouse.down();await page.mouse.move(view.x+view.width*.5+22,view.y+view.height*.5+8,{steps:4});await page.mouse.up();
  await preview.locator('button').first().click();
  await preview.waitFor({state:'hidden'});
  await ap.locator('[data-reagent=felix] button.apprentice-preview').click();
  await preview.locator('canvas').waitFor({state:'visible',timeout:20000});
  await preview.locator('button').first().click();
  await preview.waitFor({state:'hidden'});
  const reagent=ap.locator('[data-reagent=leni] button.apprentice-buy');
  await reagent.click();
  await w.locator('#withGameConfirmAccept').click();
  await inv.locator('[data-general-item=reagent-leni]').click();
  await inv.getByRole('button',{name:'\uc2dc\uc57d \uc0ac\uc6a9',exact:true}).click();
  await w.locator('#portalLearnedTitle').getByText(/\ub808\ub2c8/).waitFor();
  await w.locator('#portalLearnedDialog button').click();
  assert.equal(await inv.locator('[data-general-item=reagent-leni]').count(),0);
 await page.setViewportSize({width:390,height:800});
 await page.waitForTimeout(250);
 a=await ap.boundingBox();b=await inv.boundingBox();
 assert.ok(a.y+a.height<=b.y+1&&b.y+b.height<=800,JSON.stringify({a,b}));
 await ap.locator('[data-apprentice-x]').click();
 await inv.waitFor({state:'hidden'});
 await page.setViewportSize({width:1100,height:800});
 inv=await openBag();
 await inv.getByRole('button',{name:'\uc544\ubc14\ud0c0',exact:true}).click();
 const outfit=inv.locator('.preset-row').first();
 await outfit.getByRole('button',{name:/\uc800\uc7a5/}).click();
 const overwrite=outfit.getByText('\ub36e\uc5b4\uc4f0\uae30',{exact:true});
 await overwrite.click();
 await w.locator('#withGameConfirm').waitFor({state:'visible'});
 await page.keyboard.press('Escape');
 await w.locator('#withGameConfirm').waitFor({state:'hidden'});
 await outfit.getByRole('button',{name:/\uc0ad\uc81c/}).click();
 await w.locator('#withGameConfirmAccept').click();
 await outfit.getByText('\ube44\uc5b4 \uc788\uc74c',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('Apprentice paired shop passed: purchases immediately appear, direct use unlocks next tier, desktop drag and mobile stacking, close cleanup.');
}finally{await browser.close();}

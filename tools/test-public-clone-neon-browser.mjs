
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
 await frame.evaluate(()=>localStorage.setItem('WITH.world.santa-poly.v1','learned'));
 assert((await wallet('credit')).ok);
 await openApprentice();await ap.locator('[data-clone-lessons]').waitFor({state:'visible'});
 const lessons=ap.locator('[data-lesson-list] .apprentice-product');
 const tier1=lessons.nth(0).getByRole('button'),tier2=lessons.nth(1).getByRole('button');
 await tier1.waitFor();assert.equal(await lessons.count(),4);
 assert.deepEqual((await lessons.locator('.apprentice-price').allTextContents()).map(x=>x.replace(/[^0-9,]/g,'')),['2,000','3,000','5,000','8,000']);
 assert(await tier2.isDisabled());
 await tier1.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 assert.match(await w.locator("#withGameConfirmMessage").textContent(),/2,000/);
 await w.locator("#withGameConfirmAccept").click();
 await ap.locator('[data-lesson-status]').getByText(/구매 완료/).waitFor();
 let state=await wallet();assert.equal(state.balance,6500);assert.equal(state.tier,0);assert.equal(state.states[0],'owned');assert((await wallet('duplicate')).duplicate);
 assert.equal((await wallet('skip')).code,'prerequisite');assert(await tier2.isDisabled());
 inv=w.locator('#avatarInventory');
 await inv.locator('[data-general-item=clone-1]').click();
 await inv.getByRole('button',{name:'스킬북 사용',exact:true}).click();
 await w.locator('#portalLearnedTitle').getByText(/분신술 입문 습득 완료/).waitFor();
 await w.locator('#portalLearnedDialog button').click();
 state=await wallet();assert.equal(state.balance,6500);assert.equal(state.tier,1);assert.equal(state.states[0],'learned');
 await ap.getByRole('button',{name:'대화 마치기',exact:true}).click();
 inv=await openBag();
 await inv.getByRole('button',{name:'모션',exact:true}).click();await inv.locator('[data-tab="clone"]').click();
 assert.equal(await inv.getByRole('button',{name:'분신 2개',exact:true}).count(),0);
 await inv.getByRole('button',{name:'분신 1개',exact:true}).click();
 await frame.waitForFunction(()=>window.__cloneState().ready===1);
 assert.equal((await frame.evaluate(()=>window.__cloneState())).count,1);
 await inv.getByRole('button',{name:'분신 1 캐릭터 선택',exact:true}).click();
 const picker=w.locator('#cloneCharacterPicker');await picker.waitFor({state:'visible'});
 assert.equal(await picker.getByRole('button',{name:'수제자',exact:true}).count(),0);
 assert.equal(await picker.getByRole('button',{name:'레니',exact:true}).count(),0);
 await picker.getByRole('button',{name:'취소',exact:true}).click();
 await inv.locator('[data-tab="dance"]').click();
 assert.equal(await inv.locator('[data-dance-id="neon"]').count(),0);
 assert((await wallet('buy-neon')).ok);
 await inv.locator('[data-tab="move"]').click();await inv.locator('[data-tab="dance"]').click();
 await inv.getByRole('button',{name:'NEON A',exact:true}).isEnabled();
 assert(await frame.evaluate(()=>window.__goStage()));
 await inv.getByRole('button',{name:'듀엣',exact:true}).click();
 await inv.getByRole('button',{name:'내가 A',exact:true}).click();
 await w.locator('html[data-duet-state="playing"],html[data-duet-state="error"]').waitFor({state:'attached',timeout:50000});
 assert.equal(await w.locator('html').getAttribute('data-duet-state'),'playing',await w.locator('html').getAttribute('data-duet-error')??'');
 assert.equal((await frame.evaluate(()=>window.__cloneState())).duet,true);
 await frame.evaluate(()=>{const a=window.__cloneNeonAudio; if(!a||a.duration<24)throw Error('Live NEON media unavailable');a.currentTime=22.20;});
 await frame.waitForFunction(()=>window.__cloneNeonAudio?.currentTime>=24, null, {timeout:15000});
 assert.equal(await frame.evaluate(()=>Boolean(JSON.parse(localStorage.getItem('WITH.world.footsteps.v1')).duet)),false,'Seek and partial playback must not record a completed duet.');
 await frame.waitForFunction(()=>Boolean(JSON.parse(localStorage.getItem('WITH.world.footsteps.v1')).duet), null, {timeout:35000});
 assert.equal(await frame.evaluate(()=>Boolean(JSON.parse(localStorage.getItem('WITH.world.footsteps.v1')).dance)),true);
 assert.equal(await w.locator('html').getAttribute('data-duet-state'),'playing');
 assert.equal((await frame.evaluate(()=>window.__cloneState())).duet,true);
 await frame.evaluate(()=>window.__stopNeon());
 await frame.evaluate(()=>location.reload()).catch(()=>{});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 await frame.waitForFunction(()=>window.__cloneState?.().ready===1);
 assert.equal((await frame.evaluate(()=>window.__cloneState())).learned,1);
 inv=await openMotion('clone');
 await inv.getByRole('button',{name:'분신 0개',exact:true}).click();
 await frame.waitForFunction(()=>window.__cloneState().count===0);
 await inv.locator('[data-tab="dance"]').click();
 await inv.getByRole('button',{name:'듀엣',exact:true}).click();
 await inv.getByText('듀엣을 추려면 분신이 필요해요.').waitFor();
 assert.equal((await wallet()).balance,3500);
 assert.deepEqual(errors,[]);
 console.log('Official clone browser passed: quest requirement, exact tiers, receipt, learning, cap, non-admin appearance, paid duet through walk-off, reload and dismiss');
}finally{await browser.close();}

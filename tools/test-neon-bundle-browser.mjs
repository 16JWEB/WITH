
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
 const route=async r=>{
  const u=new URL(r.request().url());
  const send=async (f)=>{
   let body=await fs.readFile(f);
   if(u.pathname==='/world/'){
    const src=body.toString('utf8'),start=" touchInteract.addEventListener('click',()=>{";
    assert(src.includes(start));
    const near="window.__pikaRest=()=>{const body=rig.getObjectByName(\"Sculpted seamless head and body\"),rest=body.geometry.getAttribute(\"withRestPosition\"),position=body.geometry.getAttribute(\"position\"),shader={vertexShader:\"#include <begin_vertex>\",fragmentShader:\"#include <tonemapping_fragment>\",uniforms:{}};body.material.onBeforeCompile(shader,renderer);return {wear:body.material.customProgramCacheKey().includes(\"with-pikachu-original-shape\")&&shader.vertexShader.includes(\"vPikaRest = withRestPosition;\"),separate:!!rest&&rest!==position&&rest.array!==position.array,count:rest?.count??null,positionCount:position.count};};window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__directNeon=()=>playWorldDance('duet-a');";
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
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Native modal: '+d.message());void d.dismiss();});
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
  await w.locator('#academyNpcAction').click();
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
 let inv=await openDance();
 await inv.getByText('보유한 춤이 없습니다.',{exact:true}).waitFor();
 assert.equal(await inv.locator('[data-dance-id="neon"]').count(),0);
 assert.equal(await inv.locator('[data-tab="clone"]').count(),1);
 await frame.evaluate(()=>window.__directNeon());
 assert.notEqual(await w.locator('html').getAttribute('data-duet-state'),'playing');
 await inv.evaluate(el=>el.close());
 let shop=await openAcademy();
 const shopRow=shop.locator('[data-dance-product="neon-ab"]');
 assert.equal(await shopRow.count(),1);
 assert.deepEqual(await shopRow.locator('[data-dance-preview]').allTextContents(),['A','B','듀엣']);
 for(const [label,roles] of [['A',['duet-a']],['B',['duet-b']],['듀엣',['duet-a','duet-b']]]){
  await shopRow.getByRole('button',{name:'NEON '+label+' 미리보기'}).click();
  try{await frame.waitForFunction(n=>window.__shopActors().actors.length===n&&window.__shopActors().time>.15,roles.length,{timeout:18000});}catch(e){console.log(label,await frame.evaluate(()=>({transport:window.__shopActors(),status:document.querySelector('.preview-status')?.textContent})));throw e;}
  const preview=await frame.evaluate(()=>window.__shopActors());
  assert.deepEqual(preview.actors.map(a=>a.role),roles);
  assert.ok(preview.actors.every(a=>a.id==='usagi'&&a.skinned&&a.items.includes('head')),JSON.stringify(preview));
  assert.equal(preview.worldClones,0);
 }
 let buy=shopRow.locator('button.dance-buy');
 await shopRow.locator('button.dance-buy:enabled').waitFor();
 assert.equal(await shop.locator('button.dance-buy:enabled').count(),2);assert.match(await shop.locator('[data-dance-product="itsme-hands"] .dance-buy').textContent(),/3,000/);
 await buy.waitFor();
 assert.match(await buy.textContent(),/3,000/);
 await buy.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 assert.match(await w.locator("#withGameConfirmMessage").textContent(),/3,000/);
 await w.locator("#withGameConfirmAccept").click();
 await shop.getByText('위드코인이 부족합니다.').waitFor();
 assert.deepEqual((await wallet()).ids,[]);
 await frame.evaluate(async()=>{
  const {createWorldWallet}=await import('/world/with-coin.js?v=neon-ab-paid1');
  const w=createWorldWallet({canAccess:()=>true});try{const got=await w.earn({id:'neon-bundle-browser-fixture',source:'event',amount:3500});if(!got.ok)throw Error(got.code);}finally{w.dispose();}
 });
 await buy.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 assert.match(await w.locator("#withGameConfirmMessage").textContent(),/3,000/);
 await w.locator("#withGameConfirmCancel").click();
 assert.equal((await wallet()).balance,3500);
 await buy.click();
 await w.locator("#withGameConfirm").waitFor({state:"visible"});
 assert.match(await w.locator("#withGameConfirmMessage").textContent(),/3,000/);
 await w.locator("#withGameConfirmAccept").click();
 await shop.getByText(/구매 완료.*500/).waitFor();
 assert.equal(await buy.count(),0);
 await shopRow.getByText('보유 중',{exact:true}).waitFor();
 assert.equal(await shopRow.locator('[data-dance-preview]').count(),3);
 assert.deepEqual(await wallet(),{ok:true,ids:['neon-ab'],balance:500,revision:2});
 await shop.getByRole('button',{name:'닫기',exact:true}).click();
 await frame.waitForFunction(()=>!window.__shopActors().active&&window.__shopActors().actors.length===0);
 inv=await openDance();
 await inv.locator('[data-dance-id="neon"]').waitFor();
 assert.equal(await inv.locator('[data-dance-id="neon"]').count(),1);
 await inv.getByRole('button',{name:'듀엣',exact:true}).click();
 await inv.getByText('듀엣을 추려면 분신이 필요해요.').waitFor();
 assert.equal(await inv.getByRole('button',{name:'내가 A',exact:true}).count(),0);
 for(const role of ['A','B']){
  await inv.getByRole('button',{name:'NEON '+role,exact:true}).click();
  await w.locator('html[data-duet-state="playing"],html[data-duet-state="error"]').waitFor({state:'attached',timeout:50000});
  assert.equal(await w.locator('html').getAttribute('data-duet-state'),'playing',await w.locator('html').getAttribute('data-duet-error')??'');
  assert.equal(await w.locator('html').getAttribute('data-duet-id'),'duet-'+role.toLowerCase());
  await frame.evaluate(()=>window.__stopNeon());
  if(role==='A')inv=await openDance();
 }
 assert.equal((await wallet()).balance,500);
 await frame.evaluate(()=>location.reload()).catch(()=>{});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 inv=await openDance();
 await inv.locator('button[aria-label="NEON B"]:enabled').waitFor();
 assert.equal((await wallet()).balance,500);
 await verifyPikachu(frame,w,false);
 assert.deepEqual(errors,[]);
 const mobile=await browser.newContext({viewport:{width:920,height:510},isMobile:true,hasTouch:true});
 await mobile.route('**/*',route);
 const mPage=await mobile.newPage(),mErrors=[];mPage.on('pageerror',e=>mErrors.push(e.message));await mPage.goto(origin+'/host?admin');
 const mw=mPage.frameLocator('#world');await mw.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const mf=mPage.frames().find(f=>f.url().includes('/world/'));
 await mf.evaluate(async()=>{window.__nearCoach();const m=await import('/world/with-coin.js');const account=m.createAdminWallet({canAccess:()=>true});try{await account.earn({source:'event',id:'neon-mobile-fixture',amount:6000});for(const [id,price] of [['firestarter',2000],['neon-ab',3000]]){const r=await account.purchaseDance(id,price);if(!r.ok)throw Error(r.code);}}finally{account.dispose();}});
 await mw.locator('#touchInteract').tap();
 const ms=mw.locator('#motionAcademyDialog');
 await ms.locator('[data-tab="dance"]').tap();
 const neon=ms.locator('[data-dance-product="neon-ab"]');
 await neon.getByText('보유 중',{exact:true}).waitFor();
 assert.equal(await neon.locator('button.dance-buy').count(),0);
 const fire=ms.locator('.dance-product-row').filter({hasText:'FIRESTARTER'});
 await fire.getByText('보유 중',{exact:true}).waitFor();
 assert.equal(await fire.locator('button.dance-buy').count(),0);
 for(const [label,role] of [['A','duet-a'],['B','duet-b'],['듀엣',null]]){
  await neon.getByRole('button',{name:'NEON '+label+' 미리보기'}).tap();
  await mf.waitForFunction(role=>window.__shopActors().actors.length===(role?1:2)&&window.__shopActors().time>.12,role,{timeout:45000});
  const review=await mf.evaluate(()=>window.__shopActors());
  assert.deepEqual(review.actors.map(a=>a.role),role?[role]:['duet-a','duet-b']);
  assert.ok(review.actors.every(a=>a.id==='usagi'&&a.items.includes('head')));
  assert.equal(review.worldClones,0);
 }
 await fire.locator('[data-dance-preview="firestarter"]').tap();
 await mf.waitForFunction(()=>window.__shopActors().actors[0]?.role==='firestarter'&&window.__shopActors().time>.12,null,{timeout:45000});
 await ms.getByRole('button',{name:'닫기',exact:true}).tap();
 await mf.waitForFunction(()=>!window.__shopActors().active&&window.__shopActors().actors.length===0);
 await verifyPikachu(mf,mw,true);
 assert.deepEqual(mErrors,[]);
 console.log('Mobile test shop: grouped NEON, same equipped hat on independent A/B rigs, shared clock, cleanup and owned FIRESTARTER preview.');
 await mobile.close();
 console.log('Official world browser passed: non-admin lock, real academy catalog, insufficient/cancel/payment, one receipt, A/B animation playback, no-clone guidance, reload persistence');
}finally{await browser.close();}


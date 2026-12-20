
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
    body=src.replace(start,"window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__directNeon=()=>playWorldDance('duet-a');"+start);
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
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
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
 const wallet=()=>frame.evaluate(async()=>{const {createWorldWallet}=await import('/world/with-coin.js?v=neon-ab-paid1');const w=createWorldWallet({canAccess:()=>true});try{return await w.readDanceOwnership();}finally{w.dispose();}});
 let inv=await openDance();
 assert(await inv.getByRole('button',{name:'NEON A',exact:true}).isDisabled());
 assert(await inv.getByRole('button',{name:'NEON B',exact:true}).isDisabled());
 assert.equal(await inv.locator('[data-tab="clone"]').count(),1);
 await frame.evaluate(()=>window.__directNeon());
 assert.notEqual(await w.locator('html').getAttribute('data-duet-state'),'playing');
 await inv.evaluate(el=>el.close());
 let shop=await openAcademy();
 let buy=shop.locator('[data-dance-product="neon-ab"] button');
 await shop.locator('[data-dance-product="neon-ab"] button:enabled').waitFor();
 assert.equal(await shop.locator('button.dance-buy:enabled').count(),1);
 await buy.waitFor();
 assert.match(await buy.textContent(),/3,000/);
 page.once('dialog',async d=>{assert.match(d.message(),/3,000/);await d.accept();});
 await buy.click();
 await shop.getByText('위드코인이 부족합니다.').waitFor();
 assert.deepEqual((await wallet()).ids,[]);
 await frame.evaluate(async()=>{
  const {createWorldWallet}=await import('/world/with-coin.js?v=neon-ab-paid1');
  const w=createWorldWallet({canAccess:()=>true});try{const got=await w.earn({id:'neon-bundle-browser-fixture',source:'event',amount:3500});if(!got.ok)throw Error(got.code);}finally{w.dispose();}
 });
 page.once('dialog',async d=>{assert.match(d.message(),/3,000/);await d.dismiss();});
 await buy.click();
 assert.equal((await wallet()).balance,3500);
 page.once('dialog',async d=>{assert.match(d.message(),/3,000/);await d.accept();});
 await buy.click();
 await shop.getByText(/구매 완료.*500/).waitFor();
 assert(await buy.isDisabled());
 assert.deepEqual(await wallet(),{ok:true,ids:['neon-ab'],balance:500,revision:2});
 await shop.getByRole('button',{name:'닫기',exact:true}).click();
 inv=await openDance();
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
 assert.deepEqual(errors,[]);
 console.log('Official world browser passed: non-admin lock, real academy catalog, insufficient/cancel/payment, one receipt, A/B animation playback, no-clone guidance, reload persistence');
}finally{await browser.close();}


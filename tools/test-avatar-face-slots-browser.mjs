import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const origin='http://127.0.0.1:18948', root=process.cwd(),vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const rotated=process.argv.includes('--rotated'),portrait=process.argv.includes('--portrait'), desktop=process.argv.includes('--desktop');
const viewport={width:1100,height:750};
const source=await fs.readFile('world/index.html','utf8'),marker='  function commit(message){';
assert(source.includes(marker));
const probe=`  window.__faceQA=()=>({state:{...equipped},presets,clone:cloneSettings.members[0]?.avatar,world:Object.fromEntries(['gamst-goggles','mojiri-marker','santa-hat'].map(id=>[id,!!cache.get(id)?.visible])),preview:Object.fromEntries(['gamst-goggles','mojiri-marker','santa-hat'].map(id=>[id,!!(fashionMode?fashionPreviewItems:previewItems).get(id)?.visible]))});window.__nearFashion=()=>{player.position.set(0,0,-2.5);return requestFashion();};\n`;
const html=source.replace(marker,probe+marker);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--autoplay-policy=user-gesture-required','--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  try{
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/'))return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(vendor,u.pathname.split('three@0.170.0/')[1]))});
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("#world");const admin=location.search.includes("admin");window.withWorldAccess=w2=>admin&&w2===w.contentWindow;window.withWorldDirection=()=>"landscape";w.src="/world/?map=meadow&ui=2"+"&house=with-fashion"+(admin?"&admin=1":"");</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(),errors=[],requests=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 const w=page.frameLocator('#world'),inv=w.locator('#avatarInventory'),item=inv.locator('[data-item-id="usagi-mint-dino"]');
 async function enter(admin){
   await page.goto(origin+'/host'+(admin?'?admin=1':''),{waitUntil:'commit'});
   await w.locator('#loading').waitFor({state:'hidden',timeout:120000});
   assert.equal(await w.locator('#worldVersionNumber').textContent(),admin?WORLD_VERSION.admin:WORLD_VERSION.release);
   await inv.waitFor({state:'attached',timeout:120000});if(admin){await w.locator('#worldMenuToggle').evaluate(e=>e.click());await w.locator('#avatarToggle').evaluate(e=>e.click());await inv.waitFor({state:'visible',timeout:90000});}
   return page.frames().find(f=>f.url().includes('/world/'));
 }
 const official=await enter(false);
 await official.evaluate(async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{const r=await w.earn({id:'face-slots-fixture',source:'event',amount:1200});if(!r.ok)throw Error(JSON.stringify(r));for(const [id,amount] of [['gamst-goggles',1000],['mojiri-marker',200]]){const p=await w.purchaseFashion(id,amount);if(!p.ok)throw Error(JSON.stringify(p));}}finally{w.dispose();}for(const prefix of ['WITH.world','WITH.admin.world']){localStorage.setItem(prefix+'.christmas-gift.v1','claimed');localStorage.setItem(prefix+'.avatar.v1',JSON.stringify({head:'gamst-goggles',face:'mojiri-marker',neck:'winter-scarf'}));localStorage.setItem(prefix+'.avatar.presets.v1',JSON.stringify([{head:'gamst-goggles',face:'mojiri-marker'}]));}for(const prefix of ['WITH.world','WITH.admin'])localStorage.setItem(prefix+'.clone.formations.v2',JSON.stringify({members:[{character:'usagi',avatarMode:'custom',avatar:{head:'gamst-goggles',face:'mojiri-marker'}}]}));});
 for(const admin of [false,true]){
  const frame=await enter(admin);
  if(!admin){await w.locator('#worldMenuToggle').evaluate(e=>e.click());await w.locator('#avatarToggle').evaluate(e=>e.click());await inv.waitFor({state:'visible'});}
  const face1=inv.locator('[data-equipment-slot="face"]'),face2=inv.locator('[data-equipment-slot="face2"]'),head=inv.locator('[data-equipment-slot="head"]');
  assert.match(await face1.getAttribute('aria-label'),/얼굴1.*물안경/);assert.match(await face2.getAttribute('aria-label'),/얼굴2.*모지리/);
  const migrated=await frame.evaluate(()=>window.__faceQA());assert.equal(migrated.state.face,'gamst-goggles');assert.equal(migrated.state.face2,'mojiri-marker');assert.equal(migrated.state.neck,'winter-scarf');assert.equal(migrated.presets[0].face2,'mojiri-marker');assert.equal(migrated.clone.face,'gamst-goggles');assert.equal(migrated.clone.face2,'mojiri-marker');
  const saved=await frame.evaluate(admin=>JSON.parse(localStorage.getItem((admin?'WITH.admin.world':'WITH.world')+'.avatar.v1')),admin);assert.equal(saved.head,undefined);assert.equal(saved.face2,'mojiri-marker');
  const hat=inv.locator('[data-item-id="santa-hat"]');await hat.waitFor({state:'visible'});assert.equal(await hat.isEnabled(),true,'Fixture must own the welcome-gift hat');await hat.evaluate(e=>e.click());await hat.evaluate(e=>e.click());const worn=await frame.evaluate(()=>window.__faceQA());console.log('HAT EQUIP '+JSON.stringify(worn));assert.equal(worn.state.head,'santa-hat');await frame.waitForFunction(()=>{const q=window.__faceQA();return Object.values(q.world).every(Boolean)&&Object.values(q.preview).every(Boolean);});
  await face2.evaluate(e=>e.click());await frame.waitForFunction(()=>{const q=window.__faceQA();return q.world['gamst-goggles']&&!q.world['mojiri-marker']&&q.world['santa-hat'];});
  const mouth=inv.locator('[data-item-id="mojiri-marker"]');await mouth.evaluate(e=>e.click());await mouth.evaluate(e=>e.click());await frame.waitForFunction(()=>Object.values(window.__faceQA().world).every(Boolean));
  await inv.locator('[data-close]').evaluate(e=>e.click());assert.equal(await frame.evaluate(()=>window.__nearFashion()),true);
  const shop=w.locator('#fashionShop');await shop.waitFor({state:'visible'});
  await shop.locator('[data-category="face"]').evaluate(e=>e.click());const g=shop.locator('[data-fashion-product="gamst-goggles"]');await g.waitFor({state:'visible'});assert.equal(await shop.locator('[data-fashion-product="mojiri-marker"]').count(),0);
  await shop.locator('[data-category="face2"]').evaluate(e=>e.click());const m=shop.locator('[data-fashion-product="mojiri-marker"]');await m.waitFor({state:'visible'});assert.equal(await shop.locator('[data-fashion-product="gamst-goggles"]').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS '+(admin?'TEST':'PUBLIC')+' face1 goggles, face2 mouth, legacy migration, preset/clone, hat coexistence, independent removal, shop categories');
 }
}finally{await browser.close();}

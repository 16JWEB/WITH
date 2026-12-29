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
const probe=`  window.__dinoQA=(id=adminWorld?'usagi-mint-dino':'usagi-dino-original')=>{const get=model=>{const r=model===rig?cache.get(id):(fashionMode?fashionPreviewItems:previewItems).get(id);return {exists:!!r,visible:!!r?.visible,parts:r?.children.length||0,snout:!!r?.getObjectByName('Plush_Dino_Snout'),crest:!!r?.getObjectByName('Mint_Dino_Dorsal_Crests'),egg:!!r?.getObjectByName('Cream_Scalloped_Egg_Hood'),bound:r?.children.filter(n=>n.isSkinnedMesh).every(n=>{const names={'L_Sleeve':'L arm skin','R_Sleeve':'R arm skin','L_Foot_Cover':'L leg skin','R_Foot_Cover':'R leg skin'};return n.skeleton===model.getObjectByName(names[n.name])?.skeleton;})??false,ears:['Ear L','Ear R','Tail'].map(n=>model?.getObjectByName(n)?.visible)};};return {world:get(rig),preview:get(previewRig)};};window.__nearFashion=()=>{player.position.set(0,0,-2.5);return requestFashion();};\n`;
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
 const official=await enter(false);assert.equal(await item.count(),0);assert.equal(requests.some(u=>u.includes('usagi-mint-dino-candidate.glb')),false,'Official world requested test asset');
 const releaseItem=inv.locator('[data-item-id="usagi-dino-original"]');
 assert.equal(await releaseItem.evaluate(e=>e.disabled&&e.style.display==='none'),true,'No paid item in inventory before buying');
 assert.equal(await official.evaluate(()=>window.__nearFashion()),true);
 const shop=w.locator('#fashionShop');await shop.waitFor({state:'visible'});
 await shop.locator('[data-category="top"]').evaluate(e=>e.click());
 const product=shop.locator('[data-fashion-product="usagi-dino-original"]');
 await product.waitFor({state:'visible'});assert.match(await product.textContent(),/1,500 WC/);
 await product.evaluate(e=>e.click());await official.waitForFunction(()=>window.__dinoQA().preview.visible);
 const fitting=await official.evaluate(()=>window.__dinoQA());assert.equal(fitting.world.visible,false);assert.equal(fitting.preview.parts,13);assert.equal(fitting.preview.snout,true);assert.equal(fitting.preview.bound,true);assert.deepEqual(fitting.preview.ears,[false,false,false]);
 const wallet=()=>official.evaluate(async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{return await w.readFashionOwnership();}finally{w.dispose();}});
 await official.evaluate(async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{const r=await w.earn({id:'dino-purchase-fixture',source:'event',amount:1800});if(!r.ok)throw Error(JSON.stringify(r));}finally{w.dispose();}});
 const buy=shop.locator('.fashion-buy');await shop.locator('[data-balance]').filter({hasText:'1,800 WC'}).waitFor();
 await buy.evaluate(e=>e.click());await w.locator('#fashionConfirm [data-yes]').evaluate(e=>e.click());
 await shop.locator('.fashion-purchase-status').filter({hasText:'구매 완료'}).waitFor();
 const purchased=await wallet();assert.equal(purchased.balance,300);assert.ok(purchased.ids.includes('usagi-dino-original'));assert.equal(await buy.isDisabled(),true);
 await shop.locator('[data-close]').evaluate(e=>e.click());
 await w.locator('#worldMenuToggle').evaluate(e=>e.click());await w.locator('#avatarToggle').evaluate(e=>e.click());await inv.waitFor({state:'visible'});
 await releaseItem.waitFor({state:'visible'});const releaseBase=await official.evaluate(()=>window.__dinoQA());await releaseItem.evaluate(e=>e.click());await releaseItem.evaluate(e=>e.click());await official.waitForFunction(()=>window.__dinoQA().world.visible);
 const live=await official.evaluate(()=>window.__dinoQA());console.log('PUBLIC EQUIPPED',JSON.stringify(live));assert.equal(live.world.parts,13);assert.equal(live.world.snout,true);assert.equal(live.world.bound,true);assert.deepEqual(live.world.ears,[false,false,false]);assert.equal(live.preview.bound,true);
 await releaseItem.evaluate(e=>e.click());await official.waitForFunction(()=>!window.__dinoQA().world.visible);assert.deepEqual((await official.evaluate(()=>window.__dinoQA())).world.ears,releaseBase.world.ears);assert.deepEqual(errors,[]);
 console.log('PASS public fitting, 1500 WC purchase, inventory, equip and restore');
 const frame=await enter(true);await item.waitFor({state:'visible',timeout:60000});
 assert.equal(await releaseItem.evaluate(e=>e.disabled&&e.style.display==='none'),true,'Admin new outfit requires its own receipt');
 const base=await frame.evaluate(()=>window.__dinoQA());assert.equal(base.world.visible,false);
 await inv.evaluate(e=>e.close());
 assert.equal(await frame.evaluate(()=>window.__nearFashion()),true);
 await shop.waitFor({state:'visible'});await shop.locator('[data-category="top"]').evaluate(e=>e.click());
 await product.waitFor({state:'visible'});assert.match(await product.textContent(),/1,500 WC/);
 await product.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA('usagi-dino-original').preview.visible);
 const testFitting=await frame.evaluate(()=>window.__dinoQA('usagi-dino-original'));assert.equal(testFitting.preview.parts,13);assert.equal(testFitting.preview.bound,true);assert.deepEqual(testFitting.preview.ears,[false,false,false]);
 const adminWallet=()=>frame.evaluate(async()=>{const m=await import('/world/with-coin.js');const w=m.createAdminWallet({canAccess:()=>true});try{return await w.readFashionOwnership();}finally{w.dispose();}});
 await shop.locator('[data-balance]').filter({hasText:'1,000,000 WC'}).waitFor();
 const before=await adminWallet();await buy.evaluate(e=>e.click());await w.locator('#fashionConfirm [data-yes]').evaluate(e=>e.click());
 await shop.locator('.fashion-purchase-status').filter({hasText:'구매 완료'}).waitFor();
 const after=await adminWallet();assert.equal(after.balance,before.balance-1500);assert.ok(after.ids.includes('usagi-dino-original'));assert.equal(await buy.isDisabled(),true);
 await shop.locator('[data-close]').evaluate(e=>e.click());await w.locator('#worldMenuToggle').evaluate(e=>e.click());await w.locator('#avatarToggle').evaluate(e=>e.click());await inv.waitFor({state:'visible'});await releaseItem.waitFor({state:'visible'});
 await item.evaluate(e=>e.click());await item.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA().world.visible===true);
 const wearing=await frame.evaluate(()=>window.__dinoQA());console.log('EQUIPPED',JSON.stringify(wearing));
 assert.equal(wearing.world.parts,8);assert.equal(wearing.world.crest,true);assert.equal(wearing.world.egg,false);assert.equal(wearing.world.bound,true);assert.deepEqual(wearing.world.ears,[false,false,false]);
 assert.equal(wearing.preview.parts,8);assert.equal(wearing.preview.crest,true);assert.equal(wearing.preview.egg,false);assert.equal(wearing.preview.bound,true);assert.deepEqual(wearing.preview.ears,[false,false,false]);
 assert.equal(await item.getAttribute('aria-pressed'),'true');
 // Switch both directions without first removing the costume: ears and tail must remain hidden.
 await releaseItem.evaluate(e=>e.click());await releaseItem.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA('usagi-dino-original').world.visible&&!window.__dinoQA().world.visible);
 const newWearing=await frame.evaluate(()=>window.__dinoQA('usagi-dino-original'));assert.equal(newWearing.world.parts,13);assert.equal(newWearing.world.bound,true);assert.equal(newWearing.preview.bound,true);assert.deepEqual(newWearing.world.ears,[false,false,false]);assert.deepEqual(newWearing.preview.ears,[false,false,false]);
 await item.evaluate(e=>e.click());await item.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA().world.visible&&!window.__dinoQA('usagi-dino-original').world.visible);
 const oldAgain=await frame.evaluate(()=>window.__dinoQA());assert.deepEqual(oldAgain.world.ears,[false,false,false]);assert.deepEqual(oldAgain.preview.ears,[false,false,false]);
 await item.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA().world.visible===false);
 const restored=await frame.evaluate(()=>window.__dinoQA());console.log('RESTORED',JSON.stringify(restored));
 assert.deepEqual(restored.world.ears,base.world.ears);assert.equal(restored.preview.visible,false);assert.deepEqual(errors,[]);
 console.log('PASS test shop 1500 WC purchase, both inventory outfits, switch in both directions, original limb binding and ears/tail restore; no old asset request in release');
}finally{await browser.close();}

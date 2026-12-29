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
const probe=`  window.__dinoQA=()=>{const get=model=>{const r=model?.getObjectByName('Usagi Mint Dino Outfit');return {exists:!!r,visible:!!r?.visible,parts:r?.children.length||0,crest:!!r?.getObjectByName('Mint_Dino_Dorsal_Crests'),egg:!!r?.getObjectByName('Cream_Scalloped_Egg_Hood'),bound:r?.children.filter(n=>n.isSkinnedMesh).every(n=>{const names={'L_Sleeve':'L arm skin','R_Sleeve':'R arm skin','L_Foot_Cover':'L leg skin','R_Foot_Cover':'R leg skin'};return n.skeleton===model.getObjectByName(names[n.name])?.skeleton;})??false,ears:['Ear L','Ear R','Tail'].map(n=>model?.getObjectByName(n)?.visible)};};return {world:get(rig),preview:get(previewRig)};};\n`;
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
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("#world");const admin=location.search.includes("admin");window.withWorldAccess=w2=>admin&&w2===w.contentWindow;window.withWorldDirection=()=>"landscape";w.src="/world/?map=meadow&ui=2"+(admin?"&admin=1":"");</script>'});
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
 await enter(false);assert.equal(await item.count(),0);assert.equal(requests.some(u=>u.includes('usagi-mint-dino-candidate.glb')),false,'Official world requested test asset');
 const frame=await enter(true);await item.waitFor({state:'visible',timeout:60000});
 const base=await frame.evaluate(()=>window.__dinoQA());assert.equal(base.world.visible,false);
 await item.evaluate(e=>e.click());await item.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA().world.visible===true);
 const wearing=await frame.evaluate(()=>window.__dinoQA());console.log('EQUIPPED',JSON.stringify(wearing));
 assert.equal(wearing.world.parts,8);assert.equal(wearing.world.crest,true);assert.equal(wearing.world.egg,false);assert.equal(wearing.world.bound,true);assert.deepEqual(wearing.world.ears,[false,false,false]);
 assert.equal(wearing.preview.parts,8);assert.equal(wearing.preview.crest,true);assert.equal(wearing.preview.egg,false);assert.equal(wearing.preview.bound,true);assert.deepEqual(wearing.preview.ears,[false,false,false]);
 assert.equal(await item.getAttribute('aria-pressed'),'true');
 await item.evaluate(e=>e.click());await frame.waitForFunction(()=>window.__dinoQA().world.visible===false);
 const restored=await frame.evaluate(()=>window.__dinoQA());console.log('RESTORED',JSON.stringify(restored));
 assert.deepEqual(restored.world.ears,base.world.ears);assert.equal(restored.preview.visible,false);assert.deepEqual(errors,[]);
 console.log('PASS test-only inventory, equip, original limb skeleton binding, preview and restore; no asset request in release');
}finally{await browser.close();}

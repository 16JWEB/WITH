import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import fs from 'node:fs/promises';
import path from 'node:path';
const repo=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const deps=process.env.WITH_TEST_DEPS||path.join(repo,'node_modules');
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const origin=process.env.FAN_TEST_ORIGIN||'http://fan-ab.local';
const local=!process.env.FAN_TEST_ORIGIN;
const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg'};

const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio','--enable-gpu','--use-angle=d3d11']});
const equippedKey=admin=>admin?'WITH.admin.world.avatar.v1':'WITH.world.avatar.v1';
try{
 for(const admin of [false,true]){
  const ctx=await b.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  if(local){
   await ctx.route('**/*',route=>route.abort());
   await ctx.route(origin+'/**',async route=>{
    const url=new URL(route.request().url()),encoded=decodeURIComponent(url.pathname),rel=encoded.endsWith('/')?encoded+'index.html':encoded;
    const file=path.resolve(repo,'.'+rel);
    if(!file.startsWith(repo+path.sep))return route.abort();
    try{return route.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}
    catch{return route.fulfill({status:404});}
   });
  }
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(deps,'three',rel))});}catch{return r.abort();}});
  await ctx.route(origin+'/__fan_shop__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/__fan_shop__');
  const setup=async(seed)=>{
   if(!seed){await page.evaluate(async admin=>{
    const {createWorldWallet,createAdminWallet}=await import('/world/with-coin.js');
    const w=(admin?createAdminWallet:createWorldWallet)({canAccess:()=>true});
    if(admin)await w.provisionAdminTestCoins();else{
     const e=await w.earn({source:'event',id:'fan-style-local-test',amount:2000});if(!e.ok)throw Error(JSON.stringify(e));
    }
    w.dispose();
   },admin);}
   await page.locator('#world').evaluate((el,admin)=>{
    const k=admin?'WITH.admin.world.checkpoint.v1':'WITH.world.checkpoint.v1';
    localStorage.setItem(k,JSON.stringify({version:1,map:'meadow',house:'with-fashion',position:{x:0,z:-2.4,heading:Math.PI},camera:null}));
    el.src='/world/?map=meadow&house=with-fashion&ui=2&resume=1'+(admin?'&admin=1':'');
   },admin);
   await page.frameLocator('#world').locator('#loading').waitFor({state:'hidden',timeout:120000});
  };
  const f=page.frameLocator('#world'),shop=f.locator('#fashionShop'),world=f.locator('canvas[aria-label="우사기 3D 월드"]'),preview=shop.locator('.avatar-preview canvas');
  const open=async()=>{await f.locator('#touchInteract').filter({hasText:'상점'}).tap({timeout:45000});await shop.waitFor({state:'visible'});await shop.locator('button[data-category="hands"]').tap();await shop.locator('button[data-fashion-product="royal-fan"]').tap();};
  const select=async(id,pose='open')=>{
   const control=shop.locator('.avatar-preview-section button[data-fan-style="'+id+'"]');await control.tap();
   await shop.locator('.avatar-preview canvas[data-royal-fan-style="'+id+'"][data-royal-fan-pose="'+pose+'"]').waitFor({timeout:35000});
   assert.equal(await shop.locator('button[data-fan-style="'+id+'"]').getAttribute('aria-pressed'),'true');
  };
  const close=async()=>{await shop.locator('[data-close]').tap();await shop.waitFor({state:'hidden'});};
  const wallet=()=>page.evaluate(async admin=>{
   const {createWorldWallet,createAdminWallet}=await import('/world/with-coin.js'),w=(admin?createAdminWallet:createWorldWallet)({canAccess:()=>true});
   await w.refresh();const s=w.snapshot,o=await w.readFashionOwnership();w.dispose();return {balance:s.balance,royalFan:o.ids.filter(id=>id==='royal-fan').length};
  },admin);
  await setup(false);
  const before=await wallet();assert.equal(before.royalFan,0);
  await open();
  assert.deepEqual(await shop.locator('button[data-fan-style]').evaluateAll(nodes=>nodes.map(n=>n.dataset.fanStyle)),['black_lacquer','jade_nacre']);
  assert.match(await shop.innerText(),/A, B 디자인 포함/);
  await select('black_lacquer');
  assert.match(await shop.locator('.fashion-buy').textContent(),/900 WC/);
  assert.equal(await shop.locator('[data-royal-fan-equip]').count(),0,'Purchase-free variant fitting must not bypass item entitlement');
  await shop.locator('button[data-fan-preview-pose="closed"]').tap();
  await shop.locator('.avatar-preview canvas[data-royal-fan-style="black_lacquer"][data-royal-fan-pose="closed"]').waitFor({timeout:30000});
  await select('jade_nacre','closed');
  await shop.locator('button[data-fan-preview-pose="open"]').tap();
  await shop.locator('.avatar-preview canvas[data-royal-fan-style="jade_nacre"][data-royal-fan-pose="open"]').waitFor({timeout:30000});
  await shop.locator('.fashion-buy').tap();const confirm=f.locator('#fashionConfirm[open]');
  await confirm.waitFor();assert.match(await confirm.locator('[data-summary]').textContent(),/900 WC/);
  await confirm.locator('[data-yes]').tap();await confirm.waitFor({state:'hidden'});
  await shop.locator('[data-royal-fan-equip]').waitFor();await shop.locator('[data-royal-fan-equip]').tap();
  assert.equal(await world.getAttribute('data-royal-fan-style'),'jade_nacre');
  assert.deepEqual(await wallet(),{balance:before.balance-900,royalFan:1});
  await select('black_lacquer');
  assert.equal(await world.getAttribute('data-royal-fan-style'),'jade_nacre','Preview does not silently equip');
  await shop.locator('[data-royal-fan-equip]').tap();assert.equal(await world.getAttribute('data-royal-fan-style'),'black_lacquer');
  assert.deepEqual(await wallet(),{balance:before.balance-900,royalFan:1},'Styles must never create extra charges or receipts');
  if(process.env.FAN_EVIDENCE){
   await fs.mkdir(process.env.FAN_EVIDENCE,{recursive:true});
   await shop.locator('.avatar-preview-section').screenshot({path:path.join(process.env.FAN_EVIDENCE,(admin?'admin':'public')+'-A-open.png')});
   await shop.locator('button[data-fan-preview-pose="closed"]').tap();await preview.screenshot({path:path.join(process.env.FAN_EVIDENCE,(admin?'admin':'public')+'-A-closed.png')});
  }
  await close();assert.equal(await world.getAttribute('data-royal-fan-style'),'black_lacquer');
  // Reload the scene with the true persisted world equipment and receipt.
  await page.goto(origin+'/__fan_shop__');await setup(true);
  await f.locator('canvas[aria-label="우사기 3D 월드"][data-royal-fan-style="black_lacquer"]').waitFor();
  await f.locator('#worldMenuToggle').tap();await f.locator('#avatarToggle').tap();
  const inventory=f.locator('#avatarInventory[open]');
  const hand=inventory.locator('[data-equipment-slot="hands"]'),cell=inventory.locator('[data-item-id="royal-fan"]');
  const tip=inventory.locator('#avatarBagNameTooltip'),colors=tip.locator('[data-item-color]'),swatch=id=>tip.locator('[data-item-color="'+id+'"]');
  const options=()=>tip.getByRole('button',{name:'색상 선택',exact:true}),remove=()=>tip.getByRole('button',{name:'해제',exact:true});
  const worn=()=>world.getAttribute('data-royal-fan-style'),stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),equippedKey(admin));
  await cell.tap();
  await options().waitFor();await remove().waitFor();assert.equal(await colors.count(),0,'Equipped item first opens actions; no automatic swatch/equip change');
  assert.equal(await worn(),'black_lacquer');assert.equal(await cell.getAttribute('aria-expanded'),'true');
  await options().tap();await swatch('black_lacquer').waitFor();
  assert.equal(await swatch('black_lacquer').getAttribute('aria-pressed'),'true');
  assert.match(await swatch('black_lacquer').textContent(),/✓/);assert.equal(await worn(),'black_lacquer');
  await swatch('jade_nacre').tap();await tip.waitFor({state:'hidden'});
  assert.equal(await worn(),'jade_nacre');assert.deepEqual(await stored(),{hands:'royal-fan',royalFanStyle:'jade_nacre'});
  // Tapping the worn slot also opens the two actions, not immediate removal.
  await hand.tap();await options().waitFor();assert.equal(await worn(),'jade_nacre');
  if(process.env.FAN_EVIDENCE)await tip.screenshot({path:path.join(process.env.FAN_EVIDENCE,(admin?'admin':'public')+'-inventory-actions.png'),timeout:12000});
  await remove().tap();assert.equal(await worn(),'');assert.deepEqual(await stored(),{royalFanStyle:'jade_nacre'});
  await cell.tap();await swatch('jade_nacre').waitFor();assert.equal(await colors.count(),2);assert.equal(await worn(),'');
  assert.equal(await swatch('jade_nacre').getAttribute('aria-pressed'),'true','Previously chosen color stays selected while unequipped');
  if(process.env.FAN_EVIDENCE)await tip.screenshot({path:path.join(process.env.FAN_EVIDENCE,(admin?'admin':'public')+'-inventory-swatches.png'),timeout:12000});
  assert.deepEqual(await colors.evaluateAll(nodes=>nodes.map(n=>n.dataset.itemColor)),['black_lacquer','jade_nacre']);
  await inventory.locator('[data-close]').tap();
  // Unequipped stays unequipped on re-entry, but B remains remembered and can be worn again.
  await page.goto(origin+'/__fan_shop__');await setup(true);
  await f.locator('canvas[aria-label="우사기 3D 월드"][data-royal-fan-style=""]').waitFor();
  assert.deepEqual(await stored(),{royalFanStyle:'jade_nacre'});
  await f.locator('#worldMenuToggle').tap();await f.locator('#avatarToggle').tap();
  await cell.tap();await swatch('jade_nacre').waitFor();assert.equal(await swatch('jade_nacre').getAttribute('aria-pressed'),'true');
  await swatch('jade_nacre').tap();assert.equal(await worn(),'jade_nacre');
  await inventory.locator('[data-close]').tap();
  await page.goto(origin+'/__fan_shop__');await setup(true);
  await f.locator('canvas[aria-label="우사기 3D 월드"][data-royal-fan-style="jade_nacre"]').waitFor();
  assert.deepEqual(await stored(),{hands:'royal-fan',royalFanStyle:'jade_nacre'});
  const save=async value=>page.evaluate(({k,v})=>{localStorage.setItem(k,JSON.stringify(v));},{k:equippedKey(admin),v:value});
  // Explicit old saves: same receipt, legacy classic or missing design. Do not drop other slots or fields.
  for(const legacy of [{hands:'royal-fan',head:'royal-hat',custom:7,royalFanStyle:'classic'},{hands:'royal-fan'}]){
   await save(legacy);await page.goto(origin+'/__fan_shop__');await setup(true);
   await f.locator('canvas[aria-label="우사기 3D 월드"][data-royal-fan-style="black_lacquer"]').waitFor();
   assert.deepEqual(await stored(),{...legacy,royalFanStyle:'black_lacquer'});
  }
  // Migration remembers an allowed preference without turning it into equipment.
  await save({royalFanStyle:'classic'});await page.goto(origin+'/__fan_shop__');await setup(true);
  await f.locator('canvas[aria-label="우사기 3D 월드"][data-royal-fan-style=""]').waitFor();
  assert.deepEqual(await stored(),{royalFanStyle:'black_lacquer'});
  assert.deepEqual(await wallet(),{balance:before.balance-900,royalFan:1});
  assert.deepEqual(errors,[]);
  console.log(admin?'admin':'public','both designs, open/fold, unowned preview, one 900-WC entitlement, change/reload/unequip/legacy save verified');
  await ctx.close();
 }
}finally{await b.close();}

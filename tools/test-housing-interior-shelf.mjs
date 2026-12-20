import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {HOUSING_INTERIOR_CATALOG} from '../world/housing-interior-ledger.mjs';

assert.ok(HOUSING_INTERIOR_CATALOG.length>=5);
assert.ok(HOUSING_INTERIOR_CATALOG.filter(offer=>offer.category!=='lighting').every(offer=>offer.price===null));
if(!process.env.WITH_TEST_DEPS)throw Error('Set WITH_TEST_DEPS to the existing Playwright installation.');
const base=process.cwd(),deps=process.env.WITH_TEST_DEPS,origin='http://localhost:43417';
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const fixture='<!doctype html><meta charset=utf-8><main id="main"></main><script type="module">'+
'import {mountHousingInteriorShelf} from "/world/housing-interior-shelf.mjs";'+
'import {HOUSING_INTERIOR_CATALOG} from "/world/housing-interior-ledger.mjs";'+
'import {createWorldWallet} from "/world/with-coin.js";'+
'const main=document.querySelector("#main");let shelf;window.changed=[];window.occupancy={};window.priceCatalog=HOUSING_INTERIOR_CATALOG.map(o=>({...o,price:o.id==="fireplace"?1200:o.id==="finish:wall:sage-panels"?900:null}));'+
'window.walletFor=(catalog)=>createWorldWallet({canAccess:()=>true,housingInteriorCatalog:catalog,housingInteriorOccupancy:({id})=>window.occupancy[id]??{ok:true,placed:false}});'+
'window.wallet=walletFor(priceCatalog);window.render=(wallet,catalog)=>{shelf?.dispose();shelf=mountHousingInteriorShelf({host:main,wallet,catalog,canAccess:()=>true,onChanged:e=>changed.push(e)});return shelf.refresh();};window.refresh=()=>shelf.refresh();'+
'window.ready=true;</script>';
try{
 const context=await browser.newContext({viewport:{width:420,height:740},hasTouch:true});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture});
  const file=path.resolve(base,'.'+u.pathname);if(!file.startsWith(base+path.sep))return route.abort();
  try{return route.fulfill({contentType:'text/javascript',body:await fs.readFile(file)});}catch{return route.fulfill({status:404});}
 });
 const page=await context.newPage(),errors=[],native=[];
 page.on('pageerror',error=>errors.push(String(error)));
 page.on('dialog',dialog=>{native.push(dialog.message());void dialog.dismiss();});
 await page.goto(origin);await page.waitForFunction(()=>window.ready);
 await page.evaluate(async()=>{const a=walletFor(undefined);await render(a,undefined);a.dispose();});
 assert.equal(await page.locator('button:not([disabled])').count(),3,'default: only the three approved lights can be purchased');
 assert.ok(await page.locator('[data-housing-interior-shelf]').getByText('판매 준비 중').count()>4);
 await page.evaluate(async()=>{await wallet.earn({source:'event',id:'interior-shelf-fixture',amount:5000});await render(wallet,priceCatalog);});
 const fireplace=page.locator('[data-housing-interior-sku="fireplace"]'),panel=page.locator('[data-housing-interior-sku="finish:wall:sage-panels"]');
 const request=async row=>{await row.locator('button').click();await page.locator('#withGameConfirm[open]').waitFor();};
 const accept=()=>page.locator('#withGameConfirmAccept').click(),cancel=()=>page.locator('#withGameConfirmCancel').click();
 const balance=async()=> (await page.evaluate(()=>wallet.readHousingInterior('fireplace'))).balance;
 await request(fireplace);assert.match(await page.locator('#withGameConfirmMessage').textContent(),/1,200 위드코인/);
 await cancel();assert.equal(await balance(),5000);assert.equal(await page.evaluate(()=>changed.length),0);
 await request(fireplace);
 // A simultaneous buyer has already paid; the shelf's stale prompt must not charge twice.
 assert.equal((await page.evaluate(()=>wallet.purchaseHousingInterior('fireplace',1200))).ok,true);
 await accept();
 await page.getByRole('status').getByText('이미 보유한 물품이에요.').waitFor();
 assert.equal(await balance(),3800);assert.equal(await page.evaluate(()=>changed.length),0);
 await page.evaluate(async()=>{occupancy.fireplace={ok:true,placed:true};await refresh();});
 assert.equal(await fireplace.locator('button').isDisabled(),true);
 await fireplace.getByText('배치한 가구를 회수한 뒤 판매할 수 있어요.').waitFor();
 await page.evaluate(async()=>{occupancy.fireplace={ok:false};await refresh();});
 assert.equal(await fireplace.locator('button').isDisabled(),true);
 await page.evaluate(async()=>{occupancy.fireplace={ok:true,placed:false};await refresh();});
 await request(fireplace);assert.match(await page.locator('#withGameConfirmMessage').textContent(),/1,200 위드코인을 전액/);
 await accept();await page.getByRole('status').getByText('1,200 위드코인을 돌려받았어요.').waitFor();
 assert.equal(await balance(),5000);
 // Approve a finish, then enable sale only after unapplying it.
 await page.getByText('벽 마감재',{exact:true}).click();
 await request(panel);await accept();
 await page.getByRole('status').getByText('구매했어요. 하우징에서 사용할 수 있어요.').waitFor();
 assert.equal(await balance(),4100);
 await page.evaluate(async()=>{occupancy['finish:wall:sage-panels']={ok:true,placed:true};await refresh();});
 await panel.getByText('적용 중인 마감재를 해제한 뒤 판매할 수 있어요.').waitFor();
 assert.equal(await panel.locator('button').isDisabled(),true);
 assert.deepEqual(await page.evaluate(()=>changed.map(({id,action})=>[id,action])),[['fireplace','sell'],['finish:wall:sage-panels','buy']]);
 // Resolve an older list refresh after a newer response; its stale ownership must not re-enable buy.
 const stale=await page.evaluate(async()=>{
  const sku=priceCatalog.find(x=>x.id==='fireplace');let call=0,release;
  const snapshot=owned=>({ok:true,id:sku.id,category:sku.category,owned,cycle:owned?1:0,paid:owned?1200:null,placementKnown:true,placed:owned,balance:3800,revision:9});
  const setup=render({readHousingInterior:async()=>++call===1?await new Promise(r=>{release=r;}):snapshot(true)},[sku]);
  await new Promise(r=>setTimeout(r,0));await refresh();release(snapshot(false));await setup;
  return {button:document.querySelector('[data-housing-interior-sku="fireplace"] button').textContent,disabled:document.querySelector('[data-housing-interior-sku="fireplace"] button').disabled};
 });
 assert.deepEqual(stale,{button:'보유 중',disabled:true});
 assert.deepEqual(native,[]);assert.deepEqual(errors,[]);
 console.log('Chrome DOM + IndexedDB: dormant catalog, themed cancellation, duplicate-safe purchase, reclaimed resale, applied finish block, stale refresh discarded.');
}finally{await browser.close();}

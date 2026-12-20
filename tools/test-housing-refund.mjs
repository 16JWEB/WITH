import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {housingWindowPlan,housingWindowCyclePlan} from '../world/with-coin.js';
const w={id:'wallet',balance:500,revision:0};
const old=housingWindowPlan(w,undefined,true,500,100);
assert.equal(housingWindowCyclePlan(w,undefined,[],'sell',500,0).code,'not-owned');
assert.equal(housingWindowCyclePlan({...w,balance:0},undefined,[],'buy',500).code,'insufficient');
assert.equal(housingWindowCyclePlan(old.next,old.receipt,[]).owned,true);
const sold=housingWindowCyclePlan(old.next,old.receipt,[],'sell',500,1,200);
assert.equal(sold.balance,500);assert.equal(sold.owned,false);
assert.equal(housingWindowCyclePlan(sold.next,old.receipt,[sold.receipt],'sell',500,1).code,'not-owned');
const bought=housingWindowCyclePlan(sold.next,old.receipt,[sold.receipt],'buy',500,null,300);
const records=[sold.receipt,bought.receipt];
assert.equal(bought.balance,0);assert.equal(bought.cycle,2);assert.equal(bought.owned,true);
assert.equal(housingWindowCyclePlan(bought.next,old.receipt,records,'sell',500,1).code,'stale');
assert.equal(housingWindowCyclePlan(bought.next,old.receipt,records,'sell',500,2).receipt.amount,500);
assert.equal(housingWindowCyclePlan(bought.next,old.receipt,[{...sold.receipt,amount:501},bought.receipt]).code,'corrupt');
console.log('Legacy receipt, exact original price, insufficient, duplicate, rebuy, stale cycle, and corruption pass.');
if(!process.env.WITH_TEST_DEPS)process.exit(0);
const deps=process.env.WITH_TEST_DEPS,base=process.cwd(),origin='http://localhost:43100';
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const context=await browser.newContext();
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><body><script type=module>import * as c from "/world/with-coin.js";import * as p from "/world/housing-placement.mjs";Object.assign(window,{wallet:c.createWorldWallet({canAccess:()=>true}),admin:c.createAdminWallet({canAccess:()=>true}),p,room:{limit:11,door:{x:0}}});</script>'});
  const f=path.resolve(base,'.'+u.pathname);if(!f.startsWith(base+path.sep))return route.abort();
  try{return route.fulfill({contentType:'text/javascript',body:await fs.readFile(f)});}catch{return route.fulfill({status:404});}
 });
 const a=await context.newPage(),b=await context.newPage();
 for(const page of [a,b]){await page.goto(origin);await page.waitForFunction(()=>window.wallet);assert.equal(await page.evaluate(()=>!!navigator.locks),true);}
 assert.equal((await a.evaluate(()=>wallet.purchaseHousingWindow(500))).code,'insufficient');
 await a.evaluate(()=>wallet.earn({source:'event',id:'refund-fixture',amount:500}));
 assert.equal((await a.evaluate(()=>wallet.purchaseHousingWindow(500))).cycle,1);
 await a.reload();await a.waitForFunction(()=>window.wallet);
 assert.equal((await a.evaluate(()=>wallet.readHousingWindow())).owned,true);
 const place=()=>p.commitHousingWindowPlacement({room,wallet,placement:{id:'glass-window',wall:'south',offset:5}});
 assert.equal((await a.evaluate(place)).ok,true);
 assert.equal((await b.evaluate(()=>wallet.sellHousingWindow(500,1))).code,'placed');
 assert.equal((await a.evaluate(()=>p.commitHousingWindowPlacement({room,wallet,placement:null}))).ok,true);
 const sells=await Promise.all([a,b].map(page=>page.evaluate(()=>wallet.sellHousingWindow(500,1))));
 assert.equal(sells.filter(x=>x.ok).length,1);assert.equal(sells.filter(x=>x.code==='not-owned').length,1);
 await b.reload();await b.waitForFunction(()=>window.wallet);
 assert.deepEqual(await b.evaluate(()=>wallet.readHousingWindow()),{ok:true,owned:false,cycle:1,paid:null,balance:500,revision:3,placementKnown:true,placed:false});
 const adminRecord=await b.evaluate(()=>admin.readHousingWindow());
 assert.equal(adminRecord.owned,false);assert.equal(adminRecord.balance,0);
 assert.equal((await a.evaluate(()=>wallet.purchaseHousingWindow(500))).cycle,2);
 assert.equal((await b.evaluate(()=>wallet.sellHousingWindow(500,1))).code,'stale');
 // A pre-upgrade tab can write legacy storage after the original item was sold.
 await b.evaluate(()=>localStorage.setItem(p.housingPlacementKey(),JSON.stringify({version:1,items:[{id:'glass-window',wall:'south',offset:5}]})));
 assert.equal(await a.evaluate(async()=>p.readWindowPlacement({room,cycle:(await wallet.readHousingWindow()).cycle})),null);
 assert.equal((await a.evaluate(()=>wallet.readHousingWindow())).placed,false);
 const [placement,resale]=await Promise.all([a.evaluate(place),b.evaluate(()=>wallet.sellHousingWindow(500,2))]);
 assert.notEqual(resale.ok,placement.ok);
 const ownership=await a.evaluate(()=>wallet.readHousingWindow());
 assert.equal(ownership.owned,placement.ok);assert.equal(ownership.placed,placement.ok);assert.equal(ownership.balance,placement.ok?0:500);
 console.log('Chrome two tabs: real IndexedDB/Web Locks, exact-once parallel resale, placement-vs-sale exclusion, rebuy, reload, admin/public isolation.');
}finally{await browser.close();}

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const deps=process.env.WITH_TEST_DEPS;
if(!deps)throw Error('Set WITH_TEST_DEPS to local Playwright');
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--no-sandbox']});
const origin='http://with-test-wallet.invalid',root=process.cwd();
try{
 for(const migration of [false,true]){
  const ctx=await browser.newContext();
  try{
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test wallet</title>'});
    const f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({contentType:'text/javascript',body:await fs.readFile(f)});}catch{return route.fulfill({status:404});}
   });
   const page=await ctx.newPage();await page.goto(origin+'/');
   const result=await page.evaluate(async migration=>{
    const m=await import('/world/with-coin.js');
    const mk=()=>m.createAdminWallet({canAccess:()=>true});
    const a=mk(),b=mk(),p=m.createWorldWallet({canAccess:()=>true});
    try{
     if(migration)await a.earn({source:'test',id:'old-local-wallet-balance-fixture',amount:1_050_000});
     const expected=migration?1_050_000:1_000_000;
     const before=(await p.refresh()).balance;
     const denied=await p.provisionAdminTestCoins();
     const runs=await Promise.all([a.provisionAdminTestCoins(),b.provisionAdminTestCoins()]);
     const spent=await a.purchaseDance('firestarter',2000);
     const c=mk();
     try{
      const retry=await c.provisionAdminTestCoins();
      const state=await c.readDanceOwnership();
      return {expected,before,denied,runs,spent,retry,state,publicAfter:(await p.refresh()).balance};
     }finally{c.dispose();}
    }finally{a.dispose();b.dispose();p.dispose();}
   },migration);
   assert.equal(result.denied.code,'denied');
   assert.equal(result.before,result.publicAfter);
   assert.equal(result.runs.filter(x=>x.duplicate).length,1);
   assert.ok(result.runs.every(x=>x.ok&&x.balance===result.expected));
   assert.equal(result.spent.ok,true);
   assert.equal(result.retry.duplicate,true);
   assert.equal(result.retry.balance,result.expected-2000);
   assert.deepEqual(result.state.ids,['firestarter']);
  }finally{await ctx.close();}
 }
 assert(!((await fs.readFile('world/index.html','utf8')).includes('santa-quest-complete-v1')));
 console.log('Test wallet: one simultaneous grant, no repeat or official wallet changes; higher balances preserved. Santa reward removed.');
}finally{await browser.close();}

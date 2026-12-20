import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {HOUSING_INTERIOR_CATALOG,housingInteriorOffer,housingInteriorPlan} from '../world/housing-interior-ledger.mjs';
import {applyOperation} from '../world/with-coin.js';

const sofa='sage-sofa',oak='finish:floor:oak-herringbone',unpriced='fireplace';
assert.ok(HOUSING_INTERIOR_CATALOG.filter(p=>p.category!=='lighting').every(p=>p.price===null));
assert.equal(housingInteriorOffer([{id:oak,category:'wall',price:700}],oak),null);
const positive={id:oak,category:'floor',price:700};
const b={id:'wallet',balance:1000,revision:1};
let r=housingInteriorPlan({wallet:b,records:[],offer:positive,action:'buy',expected:700,apply:applyOperation});
assert.equal(r.balance,300);
assert.equal(r.receipt.cycle,1);
const refund=housingInteriorPlan({wallet:r.next,records:[r.receipt],offer:{...positive,price:900},action:'sell',expected:700,expectedCycle:1,apply:applyOperation});
assert.equal(refund.balance,1000);
assert.equal(housingInteriorPlan({wallet:refund.next,records:[r.receipt,{...refund.receipt,amount:900}],offer:positive,apply:applyOperation}).code,'corrupt');
console.log('Interior planner: default unpriced catalog, namespace, refund at paid price after catalog change, modified journal rejected.');
if(!process.env.PLAYWRIGHT_PATH)process.exit(0);
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH);
const repo=process.cwd(),server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<title>WITH local IndexedDB fixture</title>');return;}
  const file=path.resolve(repo,'.'+decodeURIComponent(url.pathname));
  assert.ok(file.startsWith(repo+path.sep));res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async({sofa,oak,unpriced})=>{
  const {createAdminWallet,createWorldWallet}=await import('/world/with-coin.js');
  const {withHousingInteriorLock}=await import('/world/housing-interior-ledger.mjs');
  const catalog=[{id:sofa,category:'furniture',price:700},{id:oak,category:'floor',price:600},{id:unpriced,category:'furniture',price:null}];
  let authorized=true,fault=false;const placed=new Set();
  const config={canAccess:()=>authorized,housingInteriorCatalog:catalog,housingInteriorOccupancy:({id,cycle})=>fault?{ok:false,code:'storage'}:{ok:true,placed:placed.has(id+':'+cycle)}};
  const publicA=createWorldWallet(config),publicB=createWorldWallet(config),admin=createAdminWallet(config),noProof=createWorldWallet({...config,housingInteriorOccupancy:undefined}),noLock=createWorldWallet({...config,housingLocks:{}});
  await publicA.earn({source:'event',id:'interior-test-fixture',amount:1000});
  const race=await Promise.all([publicA.purchaseHousingInterior(sofa,700),publicB.purchaseHousingInterior(sofa,700),publicB.purchaseHousingInterior(oak,600)]);
  const before=await publicB.readHousingInterior(sofa),other=await publicA.readHousingInterior(oak);
  const preview=await publicA.purchaseHousingInterior(unpriced,700);
  const generic=await publicA.earn({source:'shop',id:'housing-interior-v1:east-south:sage-sofa:1:sell',amount:700});
  const noLockResult=await noLock.purchaseHousingInterior(oak,600);
  const noProofResult=await noProof.sellHousingInterior(sofa,700,1);
  const isolated=await admin.readHousingInterior(sofa);
  const place=withHousingInteriorLock(false,async()=>{
   const owned=await publicA.readHousingInterior(sofa);
   await new Promise(r=>setTimeout(r,45));if(owned.owned)placed.add(sofa+':'+owned.cycle);
  });
  const blockedPromise=publicB.sellHousingInterior(sofa,700,1);
  await place;
  const blocked=await blockedPromise;
  await withHousingInteriorLock(false,()=>placed.delete(sofa+':1'));
  fault=true;const corrupt=await publicA.sellHousingInterior(sofa,700,1);fault=false;
  const refunds=await Promise.all([publicA.sellHousingInterior(sofa,700,1),publicB.sellHousingInterior(sofa,700,1)]);
  const rebuy=await publicA.purchaseHousingInterior(sofa,700);
  const stale=await publicB.sellHousingInterior(sofa,700,1);
  let unblock;const barrier=new Promise(r=>{unblock=r;});
  let ready;const holding=new Promise(r=>{ready=r;});
  const hold=withHousingInteriorLock(false,()=>{ready();return barrier;});await holding;
  const revoked=publicA.sellHousingInterior(sofa,700,2);authorized=false;unblock();await hold;
  const denied=await revoked;authorized=true;
  const ended=await publicB.readHousingInterior(sofa);
  for(const w of [publicA,publicB,admin,noProof,noLock])w.dispose();
  return {race,before,other,preview,generic,noLockResult,noProofResult,isolated,blocked,corrupt,refunds,rebuy,stale,denied,ended};
 },{sofa,oak,unpriced});
 assert.equal(result.race.filter(r=>r.ok&&!r.duplicate).length,1);
 assert.equal(result.race.filter(r=>r.ok&&r.duplicate).length,1);
 assert.equal(result.race.filter(r=>r.code==='insufficient').length,1);
 assert.equal(result.before.balance,300);
 assert.equal(result.other.owned,false);
 assert.equal(result.preview.code,'preview-only');
 assert.equal(result.generic.code,'invalid');
 assert.equal(result.noLockResult.code,'lock');
 assert.equal(result.noProofResult.code,'storage');
 assert.equal(result.isolated.owned,false);
 assert.equal(result.blocked.code,'placed');
 assert.equal(result.corrupt.code,'storage');
 assert.equal(result.refunds.filter(r=>r.ok&&r.balance===1000).length,1);
 assert.equal(result.refunds.filter(r=>r.code==='not-owned').length,1);
 assert.equal(result.rebuy.cycle,2);
 assert.equal(result.stale.code,'stale');
 assert.equal(result.denied.code,'denied');
 assert.equal(result.ended.balance,300);
 assert.equal(result.ended.owned,true);
 console.log('Chrome IndexedDB/Web Locks: concurrent purchase/insufficient, placement-vs-sale, exact-once refund, stale cycle/guard denial, corruption and access isolation verified.');
}finally{await browser?.close();server.closeAllConnections();server.close();}

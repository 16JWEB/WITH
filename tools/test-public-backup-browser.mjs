import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext(),page=await context.newPage(),other=await context.newPage();
 for(const p of [page,other]){await p.route('http://127.0.0.1:8765/backup-fixture',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Isolated backup test</title>'}));await p.goto('http://127.0.0.1:8765/backup-fixture');}
 const result=await page.evaluate(async()=>{
  const {capture,fingerprint,summary}=await import('/world/with-backup-core.mjs');
  const {createRestore}=await import('/world/with-backup-restore.mjs');
  const {createWorldWallet,createAdminWallet}=await import('/world/with-coin.js');
  const ok=(v,m)=>{if(!v)throw Error(m);};let n=0;
  const check=(v,m)=>{ok(v,m);n++;};
  const empty=await capture();check(summary(empty).balance===0,'blank');
  const wallet=createWorldWallet({canAccess:()=>true}),admin=createAdminWallet({canAccess:()=>true});
  check((await wallet.earn({source:'event',id:'fixture-earn',amount:3000})).ok,'earn');
  check((await wallet.spend({source:'shop',id:'fixture-spend',amount:120})).ok,'spend');
  check((await admin.earn({source:'test',id:'fixture-admin',amount:999})).ok,'admin earn');
  localStorage.setItem('WITH.world.avatar.v1','{"head":"fixture"}');localStorage.setItem('WITH.admin.world.avatar.v1','admin-only');
  const before=await capture();check(summary(before).balance===2880,'wallet capture');check(summary(before).receipts===2,'receipts capture');
  check(!Object.hasOwn(before.local,'WITH.admin.world.avatar.v1'),'exclude admin');
  const target=structuredClone(before);target.local['WITH.world.avatar.v1']='{"head":"new"}';
  const restore=createRestore();await restore.restore(target,{expectedLocal:fingerprint(before)});check(fingerprint(await capture())===fingerprint(target),'restore exact');check(localStorage.getItem('WITH.admin.world.avatar.v1')==='admin-only','admin local untouched');check((await admin.refresh()).balance===999,'admin wallet untouched');
  let stale=false;try{await restore.restore(before,{expectedLocal:fingerprint(before)});}catch{stale=true;}check(stale,'stale confirmation');
  let fail=true;const storage={get length(){return localStorage.length;},key:i=>localStorage.key(i),getItem:k=>localStorage.getItem(k),removeItem:k=>localStorage.removeItem(k),setItem(k,v){if(fail&&k==='WITH.world.avatar.v1'){fail=false;throw Error('injected write failure');}localStorage.setItem(k,v);}};
  const faulty=createRestore({storage});let rolled=false;try{await faulty.restore(before);}catch(e){rolled=e.message.includes('기존 데이터 복구 완료');}check(rolled,'rollback');check(fingerprint(await capture())===fingerprint(target),'rollback exact');check(!await faulty.pending(),'journal cleared');
  return n;
 });assert.equal(result,14);
 await other.evaluate(async()=>{const {acquireGameLock}=await import('/world/with-save-lock.mjs');window.release=await acquireGameLock(navigator.locks);});
 const blocked=await page.evaluate(async()=>{const {withExclusiveSave}=await import('/world/with-save-lock.mjs');try{await withExclusiveSave(()=>true);return false;}catch{return true;}});
 assert(blocked);await other.evaluate(()=>window.release());await other.close();
 assert(await page.evaluate(async()=>{const {withExclusiveSave}=await import('/world/with-save-lock.mjs');return withExclusiveSave(()=>true);}));
 console.log('Browser backup checks passed:',result+2);
}finally{await browser.close();}

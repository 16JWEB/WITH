import {HOUSING_INTERIOR_CATALOG,INTERIOR_RECEIPT_PREFIX,housingInteriorOffer,interiorJournalPrefix,housingInteriorPlan,withHousingInteriorLock} from './housing-interior-ledger.mjs';
import {HOUSING_HOME_PRICE,HOUSING_HOME_RECEIPT,HOUSING_HOME_ADOPTION,isLegacyHousingResident} from './housing-ownership.mjs?v=1';
import {checkpointKey} from './world-checkpoint.js?v=2-floor';
import {HOUSING_FLOOR_RECEIPT,HOUSING_SECOND_FLOOR_PRICE} from './housing-floor.mjs?v=1';
import {HOUSING_WINDOWS,SMALL_HOUSING_WINDOW,housingWindow,housingWindowReceipt} from './housing-window-products.mjs?v=full-wall-1';
import {readHousingItemOccupancy,withHousingItemLock} from './housing-item-lock.mjs?v=4-full-wall';
import {HOUSING_UPGRADES} from './housing-expansion.mjs?v=1';
import {DANCE_PRODUCTS,danceProduct,canPurchaseDance} from './with-dance-products.mjs?v=itsme-shop-476';
import {normalizeGamePerformance,growthGameResult,growthResults} from './arcade-growth-result.mjs?v=2';
import {PLAY_BONUS_GAMES,playBonusPlan} from './game-play-bonus.js?v=2';
import {PAID_FASHION_PRICES,paidFashion,FASHION_PURCHASES_ENABLED,fashionPurchaseParts,TEST_ONLY_FASHION} from './with-fashion-products.js?v=dino-release-296';
import {SLED_REWARD_CAP} from './winter-sled-values.mjs?v=2';
// WITH COIN: separate device-local public and administrator wallets.
export const COIN_NAME='위드코인', COIN_CODE='WITH COIN', ADMIN_WALLET_DB='WITH.admin.currency.v1', PUBLIC_WALLET_DB='WITH.world.currency.v1';
const sources=new Set(['abc','field','quest','event','shop','test','word-catch','word-alchemist','word-matching','sled']);
const validInt=n=>Number.isSafeInteger(n)&&n>=0;
const fail=code=>({ok:false,code});
const blank=()=>({id:'wallet',balance:0,revision:0});
const validWallet=w=>w?.id==='wallet'&&validInt(w.balance)&&validInt(w.revision);
export function validOperation(kind,op){return ['earn','spend'].includes(kind)&&!!op&&sources.has(op.source)&&typeof op.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9:._-]{0,159}$/.test(op.id)&&Number.isSafeInteger(op.amount)&&op.amount>0&&(op.source!=='sled'||kind==='earn'&&op.amount<=SLED_REWARD_CAP);}
export function applyOperation(w,existing,kind,op,now=Date.now()){
 if(!validWallet(w))return fail('corrupt');if(!validOperation(kind,op))return fail('invalid');
 const id=op.source+':'+op.id;
 if(existing!==undefined){if(existing?.id!==id||existing.kind!==kind||existing.amount!==op.amount||existing.source!==op.source)return fail('conflict');return {ok:true,duplicate:true,balance:w.balance,revision:w.revision,receipt:{...existing}};}
 if(kind==='spend'&&op.amount>w.balance)return fail('insufficient');
 const balance=w.balance+(kind==='earn'?op.amount:-op.amount),revision=w.revision+1;
 if(!validInt(balance)||!validInt(revision))return fail('overflow');
 return {ok:true,duplicate:false,balance,revision,receipt:{id,source:op.source,kind,amount:op.amount,balanceAfter:balance,revision,createdAt:now},next:{id:'wallet',balance,revision}};
}
export function housingFloorPlan(w,receipt,buy=false,expected=null,now=Date.now()){
 if(!validWallet(w))return fail('corrupt');
 const owned=receipt!==undefined;
 if(owned&&(receipt?.id!==HOUSING_FLOOR_RECEIPT||receipt.kind!=='spend'||receipt.source!=='shop'||receipt.floor!==2||receipt.amount!==HOUSING_SECOND_FLOOR_PRICE))return fail('corrupt');
 const state={ok:true,owned,balance:w.balance,revision:w.revision};
 if(!buy)return state;
 if(expected!==HOUSING_SECOND_FLOOR_PRICE)return fail('price-changed');
 if(owned)return {...state,duplicate:true};
 const p=applyOperation(w,undefined,'spend',{source:'shop',id:HOUSING_FLOOR_RECEIPT.slice(5),amount:HOUSING_SECOND_FLOOR_PRICE},now);
 return p.ok?{...p,owned:true,receipt:{...p.receipt,floor:2}}:p;
}
export function housingHomePlan(w,{proof,adoption,prior=false,legacy=false,buy=false,expected=null,now=Date.now()}={}){
 if(!validWallet(w))return fail('corrupt');
 if(proof!==undefined&&(proof?.id!==HOUSING_HOME_RECEIPT||proof.kind!=='spend'||proof.source!=='shop'||proof.houseId!=='east-south'||proof.amount!==HOUSING_HOME_PRICE))return fail('corrupt');
 if(adoption!==undefined&&(adoption?.id!==HOUSING_HOME_ADOPTION||adoption.kind!=='housing-adoption'||adoption.houseId!=='east-south'||adoption.amount!==0))return fail('corrupt');
 if(proof&&adoption)return fail('corrupt');
 const state={ok:true,owned:!!(proof||adoption),balance:w.balance,revision:w.revision};
 if(state.owned)return {...state,...(buy?{duplicate:true}:{})};
 if(prior||legacy)return {...state,owned:true,adopted:true,receipt:{id:HOUSING_HOME_ADOPTION,kind:'housing-adoption',houseId:'east-south',amount:0,reason:prior?'prior-purchase':'legacy-checkpoint',createdAt:now}};
 if(!buy)return state;
 if(expected!==HOUSING_HOME_PRICE)return fail('price-changed');
 const p=applyOperation(w,undefined,'spend',{source:'shop',id:HOUSING_HOME_RECEIPT.slice(5),amount:HOUSING_HOME_PRICE},now);
 return p.ok?{...p,owned:true,receipt:{...p.receipt,houseId:'east-south'}}:p;
}
export function housingWindowPlan(w,record,purchase=false,expected=null,now=Date.now(),id=SMALL_HOUSING_WINDOW,price=housingWindow(id)?.price){
 if(!validWallet(w)||!housingWindow(id))return fail('corrupt');
 const receipt=housingWindowReceipt(id);
 if(record!==undefined&&(record?.id!==receipt||record.source!=='shop'||record.kind!=='spend'||!validInt(record.amount)||!record.amount||id===SMALL_HOUSING_WINDOW&&record.amount!==500||record.productId!==id))return fail('corrupt');
 const owned=record!==undefined;
 if(!purchase)return {ok:true,owned,balance:w.balance,revision:w.revision};
 if(!validInt(price)||price===0)return fail('preview-only');
 if(expected!==price)return fail('price-changed');
 if(owned)return {ok:true,duplicate:true,owned,balance:w.balance,revision:w.revision};
 const p=applyOperation(w,undefined,'spend',{source:'shop',id:receipt.slice(5),amount:price},now);
 return p.ok?{...p,owned:true,receipt:{...p.receipt,productId:id}}:p;
}
const windowJournal=id=>housingWindowReceipt(id)+':cycle:';
const windowCycleId=(id,cycle,action)=>windowJournal(id)+cycle+':'+action;
export function housingWindowCyclePlan(w,legacy,records,action=null,expected=null,expectedCycle=null,now=Date.now(),id=SMALL_HOUSING_WINDOW,price=housingWindow(id)?.price){
 const baseline=housingWindowPlan(w,legacy,false,null,now,id,price);
 if(!baseline.ok)return baseline;
 if(!Array.isArray(records)||!baseline.owned&&records.length)return fail('corrupt');
 let owned=baseline.owned,cycle=owned?1:0,paid=legacy?.amount??null,last=legacy?.revision??0;
 const ordered=[...records].sort((a,b)=>(a?.revision??0)-(b?.revision??0));
 for(const record of ordered){
  const nextAction=owned?'sell':'buy',nextCycle=owned?cycle:cycle+1;
  if(record?.id!==windowCycleId(id,nextCycle,nextAction)||record.source!=='shop'||record.productId!==id||record.cycle!==nextCycle||
   record.kind!==(owned?'earn':'spend')||!validInt(record.revision)||record.revision<=last||record.revision>w.revision||
   !validInt(record.amount)||!record.amount||owned&&record.amount!==paid)return fail('corrupt');
  owned=!owned;cycle=nextCycle;paid=owned?record.amount:null;last=record.revision;
 }
 const state={ok:true,owned,cycle,paid,balance:w.balance,revision:w.revision};
 if(!action)return state;
 if(action==='buy'&&owned)return {...state,duplicate:true};
 if(action==='sell'&&!owned)return fail('not-owned');
 if(action==='sell'&&expectedCycle!==cycle)return fail('stale');
 if(action==='buy'&&(!validInt(price)||price===0))return fail('preview-only');
 if(action==='buy'&&expected!==price||action==='sell'&&expected!==paid)return fail('price-changed');
 if(action==='buy'&&!cycle)return {...housingWindowPlan(w,legacy,true,expected,now,id,price),cycle:1,paid:expected};
 const nextCycle=action==='buy'?cycle+1:cycle;
 if(!validInt(nextCycle))return fail('overflow');
 const p=applyOperation(w,undefined,action==='buy'?'spend':'earn',{source:'shop',id:windowCycleId(id,nextCycle,action).slice(5),amount:expected},now);
 return p.ok?{...p,owned:action==='buy',cycle:nextCycle,paid:action==='buy'?expected:null,receipt:{...p.receipt,productId:id,cycle:nextCycle}}:p;
}
const housingReceiptId=tier=>'shop:housing-expansion-v1:east-south:'+tier;
function validHousingReceipt(r,offer){return r?.id===housingReceiptId(offer.to)&&r.kind==='spend'&&r.source==='shop'&&r.fromTier===offer.from&&r.housingTier===offer.to&&r.amount===offer.price;}
export function housingExpansionPlan(w,records,requested=null,expected=null,now=Date.now()){
 if(!validWallet(w)||!Array.isArray(records)||records.length!==HOUSING_UPGRADES.length)return fail('corrupt');
 let tier=100;
 for(let i=0;i<HOUSING_UPGRADES.length;i++){
  const offer=HOUSING_UPGRADES[i],r=records[i];
  if(r===undefined)continue;
  if(tier!==offer.from||!validHousingReceipt(r,offer))return fail('corrupt');
  tier=offer.to;
 }
 if(requested===null)return {ok:true,tier,balance:w.balance,revision:w.revision};
 const offer=HOUSING_UPGRADES.find(x=>x.to===requested);
 if(!offer)return fail('invalid');
 if(expected!==offer.price)return fail('price-changed');
 if(requested<=tier)return {ok:true,duplicate:true,tier,balance:w.balance,revision:w.revision};
 if(offer.from!==tier)return fail('locked');
 const plan=applyOperation(w,undefined,'spend',{source:'shop',id:housingReceiptId(requested).slice(5),amount:offer.price},now);
 return plan.ok?{...plan,tier:requested,receipt:{...plan.receipt,fromTier:offer.from,housingTier:offer.to}}:plan;
}
const validFashionReceipt=(old,id)=>old?.id==='shop:fashion-v1:'+id&&old.kind==='spend'&&old.source==='shop'&&old.productId===id&&validInt(old.amount)&&old.amount>0;
export function fashionPurchasePlan(w,old,id,now=Date.now()){
 if(!paidFashion(id))return fail('invalid');if(!validWallet(w))return fail('corrupt');
 if(old!==undefined){if(!validFashionReceipt(old,id))return fail('corrupt');return {ok:true,duplicate:true,balance:w.balance,revision:w.revision,productId:id};}
 const r=applyOperation(w,undefined,'spend',{source:'shop',id:'fashion-v1:'+id,amount:PAID_FASHION_PRICES[id]},now);
 return r.ok?{...r,receipt:{...r.receipt,productId:id},productId:id}:r;
}
// A set is one transaction containing individual immutable ownership receipts.
export function fashionBatchPlan(w,old,id,expected=null,now=Date.now()){
 const parts=fashionPurchaseParts(id);if(!parts||!validWallet(w)||!Array.isArray(old)||old.length!==parts.length)return fail('invalid');
 for(let i=0;i<parts.length;i++)if(old[i]!==undefined&&!validFashionReceipt(old[i],parts[i]))return fail('corrupt');
 const remaining=parts.filter((p,i)=>old[i]===undefined),amount=remaining.reduce((n,p)=>n+PAID_FASHION_PRICES[p],0);
 if(!remaining.length)return {ok:true,duplicate:true,balance:w.balance,revision:w.revision,amount:0,receipts:[]};
 if(expected!==null&&expected!==amount)return fail('price-changed');
 if(amount>w.balance)return fail('insufficient');
 let next=w;const receipts=[];
 for(const p of remaining){const r=fashionPurchasePlan(next,undefined,p,now);if(!r.ok)return r;next=r.next;receipts.push(r.receipt);}
 return {ok:true,duplicate:false,balance:next.balance,revision:next.revision,amount,receipts,next};
}
const validDanceReceipt=(old,id)=>old?.id==='shop:dance-v1:'+id&&old.kind==='spend'&&old.source==='shop'&&old.productId===id&&validInt(old.amount)&&old.amount>0;
export function dancePurchasePlan(w,old,id,expected=null,now=Date.now(),adminTest=false){
 const product=danceProduct(id);if(!product)return fail('invalid');if(!validWallet(w))return fail('corrupt');
 if(old!==undefined){if(!validDanceReceipt(old,id))return fail('corrupt');return {ok:true,duplicate:true,balance:w.balance,revision:w.revision,productId:id};}
 if(!canPurchaseDance(id)&&!adminTest)return fail('preview-only');if(expected!==null&&expected!==product.price)return fail('price-changed');
 const r=applyOperation(w,undefined,'spend',{source:'shop',id:'dance-v1:'+id,amount:product.price},now);
 return r.ok?{...r,receipt:{...r.receipt,productId:id},productId:id}:r;
}
// Administrator skillbook pricing. Legacy lessons remain learned.
export const CLONE_LESSON_PRICES=Object.freeze([2000,3000,5000,8000]);
const cloneReceiptId=t=>'shop:clone-lesson-v1:'+t;
const validCloneReceipt=(r,t)=>r?.id===cloneReceiptId(t)&&r.source==='shop'&&r.kind==='spend'&&r.tier===t&&Number.isSafeInteger(r.amount)&&r.amount>0;
function cloneLearned(old){let n=0;for(let i=0;i<4;i++){if(old[i]!==undefined){if(!validCloneReceipt(old[i],i+1)||n!==i)return -1;n++;}}return n;}
export function cloneLessonPlan(w,old,tier,expected=null,now=Date.now()){
 if(!validWallet(w)||!Array.isArray(old)||old.length!==4)return fail('corrupt');
 if(!Number.isInteger(tier)||tier<1||tier>4)return fail('invalid');
 const learned=cloneLearned(old);if(learned<0)return fail('corrupt');
 if(tier<=learned)return {ok:true,duplicate:true,tier:learned,balance:w.balance,revision:w.revision};
 if(tier!==learned+1)return fail('prerequisite');
 const amount=CLONE_LESSON_PRICES[tier-1];if(expected!==null&&expected!==amount)return fail('price-changed');
 const p=applyOperation(w,undefined,'spend',{source:'shop',id:'clone-lesson-v1:'+tier,amount},now);
 return p.ok?{...p,tier,receipt:{...p.receipt,tier}}:p;
}
export function cloneBookState(legacy,bought,used){
 if(![legacy,bought,used].every(a=>Array.isArray(a)&&a.length===4))return null;
 const states=[];let tier=0;
 for(let i=0;i<4;i++){
  const n=i+1,l=legacy[i],b=bought[i],u=used[i];
  if(l!==undefined&&(!l||l.id!=='shop:clone-lesson-v1:'+n||l.source!=='shop'||l.kind!=='spend'||l.tier!==n||!Number.isSafeInteger(l.amount)||l.amount<=0))return null;
  if(b!==undefined&&(!b||b.id!=='shop:clone-book-v1:'+n||b.source!=='shop'||b.kind!=='spend'||b.tier!==n||b.amount!==CLONE_LESSON_PRICES[i]))return null;
  if(u!==undefined&&(!b||!u||u.id!=='clone-book-use-v1:'+n||u.kind!=='clone-book-unlock'||u.tier!==n))return null;
  if(l!==undefined&&(b!==undefined||u!==undefined))return null;
  const state=l||u?'learned':b?'owned':'none';
  if(state!=='none'&&tier!==i)return null;
  if(state==='learned')tier++;
  states.push(state);
 }
 return {tier,states};
}
export function cloneBookPlan(w,legacy,bought,used,tier,action,expected=null,now=Date.now()){
 if(!validWallet(w))return fail('corrupt');
 const s=cloneBookState(legacy,bought,used);if(!s)return fail('corrupt');
 if(!Number.isInteger(tier)||tier<1||tier>4||!['buy','use'].includes(action))return fail('invalid');
 const state=s.states[tier-1];
 if(state==='learned'||action==='buy'&&state==='owned')return {ok:true,duplicate:true,...s,balance:w.balance,revision:w.revision};
 if(tier!==s.tier+1)return fail('prerequisite');
 if(action==='buy'){
  const amount=CLONE_LESSON_PRICES[tier-1];if(expected!==null&&expected!==amount)return fail('price-changed');
  const p=applyOperation(w,undefined,'spend',{source:'shop',id:'clone-book-v1:'+tier,amount},now);
  if(!p.ok)return p;s.states[tier-1]='owned';return {...p,...s,receipt:{...p.receipt,tier}};
 }
 if(state!=='owned')return fail('not-owned');
 s.states[tier-1]='learned';s.tier=tier;
 return {ok:true,duplicate:false,...s,balance:w.balance,revision:w.revision,receipt:{id:'clone-book-use-v1:'+tier,kind:'clone-book-unlock',tier,createdAt:now}};
}
export const POLYMORPH_PRODUCTS=Object.freeze({leni:3000,felix:3000});
const validPolymorphReceipt=(old,id)=>old?.id==='shop:polymorph-v1:'+id&&old.kind==='spend'&&old.source==='shop'&&old.productId===id&&old.amount===POLYMORPH_PRODUCTS[id];
export function polymorphPurchasePlan(w,old,id,expected=null,now=Date.now()){
 if(!Object.hasOwn(POLYMORPH_PRODUCTS,id)||!validWallet(w))return fail('invalid');
 if(old!==undefined)return validPolymorphReceipt(old,id)?{ok:true,duplicate:true,balance:w.balance,revision:w.revision,productId:id}:fail('corrupt');
 const price=POLYMORPH_PRODUCTS[id];if(expected!==null&&expected!==price)return fail('price-changed');
 const r=applyOperation(w,undefined,'spend',{source:'shop',id:'polymorph-v1:'+id,amount:price},now);
 return r.ok?{...r,receipt:{...r.receipt,productId:id},productId:id}:r;
}
export const POLYMORPH_REAGENTS=Object.freeze({leni:Object.freeze({name:'폴리모프시약 : 레니',price:3000,onSale:true}),felix:Object.freeze({name:'폴리모프시약 : 펠릭스',price:3000,onSale:true})});
const reagentIds=Object.keys(POLYMORPH_REAGENTS),reagentKey=id=>'shop:polymorph-v1:'+id,useReagentKey=id=>'polymorph-use-v1:'+id;
export function reagentState(id,bought,used){
 if(!Object.hasOwn(POLYMORPH_REAGENTS,id))return 'invalid';
 if(bought!==undefined&&(!bought||bought.id!==reagentKey(id)||bought.kind!=='spend'||bought.source!=='shop'||bought.amount!==3000||(bought.productId!==undefined&&bought.productId!==id)))return 'corrupt';
 if(used!==undefined&&(!bought||used?.id!==useReagentKey(id)||used.kind!=='polymorph-unlock'||used.character!==id))return 'corrupt';
 return used?'learned':bought?'owned':'none';
}
export function reagentPlan(w,id,bought,used,action,expected=null,now=Date.now()){
 if(!validWallet(w))return fail('corrupt');const state=reagentState(id,bought,used);
 if(state==='invalid'||state==='corrupt')return fail(state);
 if(action==='buy'){if(state!=='none')return {ok:true,duplicate:true,state,balance:w.balance,revision:w.revision};if(!POLYMORPH_REAGENTS[id].onSale)return fail('preview-only');const p=polymorphPurchasePlan(w,undefined,id,expected,now);return p.ok?{...p,state:'owned'}:p;}
 if(action==='use'){if(state==='none')return fail('not-owned');if(state==='learned')return {ok:true,duplicate:true,state,balance:w.balance,revision:w.revision};return {ok:true,duplicate:false,state:'learned',balance:w.balance,revision:w.revision,receipt:{id:useReagentKey(id),kind:'polymorph-unlock',character:id,createdAt:now}};}
 return fail('invalid');
}
export function createAdminWallet(options={}){return createWallet(ADMIN_WALLET_DB,options);}
export function createWorldWallet(options={}){return createWallet(PUBLIC_WALLET_DB,options);}
function createWallet(database,{canAccess,canUseCloneLessons=()=>false,idb,channelFactory,housingStorage=()=>globalThis.localStorage,housingLocks,housingInteriorCatalog=HOUSING_INTERIOR_CATALOG,housingInteriorOccupancy}={}){
 if(typeof canAccess!=='function')throw Error('Access guard required');
 const access=()=>{try{return canAccess()===true;}catch{return false;}};
 let db=null,opening=null,channel=null,disposed=false,snapshot=Object.freeze({available:false,balance:null,revision:null,code:'loading'});
 const listeners=new Set();
 function publish(s){if(disposed||s.available&&snapshot.available&&s.revision<snapshot.revision||Object.keys(s).every(k=>s[k]===snapshot[k]))return;snapshot=Object.freeze(s);for(const fn of listeners)try{fn(snapshot);}catch{}}
 const unavailable=code=>publish({available:false,balance:null,revision:null,code});
 function getDB(){
  if(disposed||!access())return Promise.reject(Error('denied'));if(db)return Promise.resolve(db);if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   let req;try{req=(idb??globalThis.indexedDB).open(database,1);}catch(e){reject(e);return;}
   let blocked=false;
   req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('wallet'))d.createObjectStore('wallet',{keyPath:'id'}).add(blank());if(!d.objectStoreNames.contains('receipts'))d.createObjectStore('receipts',{keyPath:'id'});};
   req.onblocked=()=>{blocked=true;reject(Error('blocked'));};req.onerror=()=>reject(req.error||Error('storage'));
   req.onsuccess=()=>{const d=req.result;if(blocked||disposed||!access()){d.close();reject(Error('denied'));return;}db=d;d.onversionchange=()=>{d.close();if(db===d)db=null;unavailable('storage');};d.onclose=()=>{if(db===d){db=null;unavailable('storage');}};resolve(d);};
  }).finally(()=>{opening=null;});return opening;
 }
 // Both stores participate in one transaction: failed receipt insertion rolls back balance changes.
 function transaction(d,mode,work){return new Promise((resolve,reject)=>{
  let tx,result,cause;try{tx=d.transaction(['wallet','receipts'],mode);}catch(e){reject(e);return;}
  const abort=e=>{cause=e;try{tx.abort();}catch{}};
  const run=fn=>()=>{try{fn();}catch(e){abort(e);}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(cause||tx.error||Error('storage'));tx.onerror=()=>{};
  try{work(tx,run,v=>{result=v;});}catch(e){abort(e);}
 });}
 async function refresh(){
  if(disposed||!access()){unavailable('denied');return snapshot;}
  try{const d=await getDB(),s=await transaction(d,'readonly',(tx,run,done)=>{const q=tx.objectStore('wallet').get('wallet');q.onsuccess=run(()=>{if(!validWallet(q.result))throw Error('corrupt');done(q.result);});});
   if(!access()||disposed){unavailable('denied');return snapshot;}publish({available:true,balance:s.balance,revision:s.revision,code:null});
  }catch(e){unavailable(e.message==='corrupt'?'corrupt':'storage');}return snapshot;
 }
 async function provisionAdminTestCoins(){
  if(database!==ADMIN_WALLET_DB||disposed||!access())return fail('denied');
  try{const d=await getDB();const r=await transaction(d,'readwrite',(tx,run,done)=>{
   const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),w=wallets.get('wallet'),old=receipts.get('test:admin-entry-1000000-v1');let n=0;
   const finish=run(()=>{if(++n!==2)return;if(!access()||disposed){done(fail('denied'));return;}if(!validWallet(w.result))throw Error('corrupt');
    if(old.result){done({ok:true,duplicate:true,balance:w.result.balance,revision:w.result.revision});return;}
    const amount=Math.max(0,1_000_000-w.result.balance);
    if(amount){const r=applyOperation(w.result,undefined,'earn',{source:'test',id:'admin-entry-1000000-v1',amount});if(!r.ok){done(r);return;}wallets.put(r.next);receipts.add(r.receipt);done({ok:true,balance:r.balance,revision:r.revision});}
    else{receipts.add({id:'test:admin-entry-1000000-v1',source:'test',kind:'completion',amount:0,revision:w.result.revision,createdAt:Date.now()});done({ok:true,balance:w.result.balance,revision:w.result.revision});}
   });w.onsuccess=finish;old.onsuccess=finish;
  });if(r.ok&&access()){publish({available:true,balance:r.balance,revision:r.revision,code:null});try{channel?.postMessage({type:'changed'});}catch{}}return r;}catch(e){return fail('storage');}
 }
 async function mutate(kind,input){
  if(disposed||!access())return fail('denied');if(!validOperation(kind,input)||database===PUBLIC_WALLET_DB&&input.source==='test'||input.source==='sled'&&(kind!=='earn'||input.amount>SLED_REWARD_CAP))return fail('invalid');
  const op={source:input.source,id:input.id,amount:input.amount};
  if(op.source==='shop'&&(op.id.startsWith('fashion-v1:')||op.id.startsWith('dance-v1:')||op.id.startsWith('polymorph-v1:')||op.id.startsWith('housing-expansion-v1:')||op.id.startsWith('housing-window-v1:')||op.id.startsWith('housing-floor-v1:')||op.id.startsWith('housing-home-v1:')||op.id.startsWith(INTERIOR_RECEIPT_PREFIX)))return fail('invalid');
  try{const d=await getDB();if(disposed||!access())return fail('denied');
   const r=await transaction(d,'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=wallets.get('wallet'),b=receipts.get(op.source+':'+op.id);let count=0;
    const proceed=run(()=>{if(++count!==2)return;if(disposed||!access()){done(fail('denied'));return;}
     const r=applyOperation(a.result,b.result,kind,op);if(r.ok&&!r.duplicate){wallets.put(r.next);receipts.add(r.receipt);delete r.next;}done(r);
    });a.onsuccess=proceed;b.onsuccess=proceed;
   });
   if(r.ok){if(access())publish({available:true,balance:r.balance,revision:r.revision,code:null});else unavailable('denied');if(!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}
   else if(r.code==='corrupt')unavailable('corrupt');return r;
  }catch(e){unavailable('storage');return fail('storage');}
 }
 // ABC completion and reward commit in the same IndexedDB transaction.
 // Keep one aggregate row; existing receipts remain necessary for exact-once rewards.
 const abcModes=['practice','normal','hard','hell'];
 const statsBlank=()=>({id:'abc-stats',completed:0,modes:{}});
 const validStats=s=>s?.id==='abc-stats'&&validInt(s.completed)&&s.modes&&typeof s.modes==='object'&&!Array.isArray(s.modes);
 function updateStats(stats,mode,score){
  if(!validStats(stats))throw Error('corrupt');
  const prev=stats.modes[mode]??{completed:0,bestHits:0,bestAccuracy:0,bestCombo:0};
  if(!['completed','bestHits','bestAccuracy','bestCombo'].every(k=>validInt(prev[k])))throw Error('corrupt');
  if(!validInt(stats.completed+1)||!validInt(prev.completed+1))throw Error('overflow');
  return {id:'abc-stats',completed:stats.completed+1,modes:{...stats.modes,[mode]:{completed:prev.completed+1,bestHits:Math.max(prev.bestHits,score.hits),bestAccuracy:Math.max(prev.bestAccuracy,score.accuracy),bestCombo:Math.max(prev.bestCombo,score.best)}}};
 }
 async function settleAbc(input){
  if(disposed||!access())return fail('denied');
  const {id,mode,score,amount}=input||{};
  if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9:._-]{0,159}$/.test(id)||!abcModes.includes(mode)||!validInt(amount)||!score||!['hits','misses','wrong','best','accuracy'].every(k=>validInt(score[k]))||score.hits+score.misses!==26||score.best>score.hits||score.accuracy>100)return fail('invalid');
  const key='abc:'+id,op={source:'abc',id,amount},details={mode,hits:score.hits,misses:score.misses,wrong:score.wrong,best:score.best,accuracy:score.accuracy};
  try{
   const d=await getDB();
   if(disposed||!access())return fail('denied');
   const result=await transaction(d,'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=wallets.get('wallet'),b=receipts.get(key),c=wallets.get('abc-stats');let count=0;
    const proceed=run(()=>{if(++count!==3)return;
     if(disposed||!access()){done(fail('denied'));return;}
     const w=a.result,old=b.result;if(!validWallet(w))throw Error('corrupt');
     if(old!==undefined){
      if(old.id!==key||old.source!=='abc'||old.amount!==amount||old.kind!==(amount?'earn':'completion')||(old.abcMode&&old.abcMode!==mode)||(old.abc&&Object.keys(details).some(k=>old.abc[k]!==details[k]))){done(fail('conflict'));return;}
      done({ok:true,duplicate:true,balance:w.balance,revision:w.revision});return;
     }
     const stats=updateStats(c.result??statsBlank(),mode,score);
     if(amount){const r=applyOperation(w,undefined,'earn',op);if(!r.ok){done(r);return;}wallets.put(r.next);receipts.add({...r.receipt,abcMode:mode});done({ok:true,duplicate:false,balance:r.balance,revision:r.revision});}
     else{receipts.add({id:key,source:'abc',kind:'completion',amount:0,revision:w.revision,createdAt:Date.now(),abcMode:mode});done({ok:true,duplicate:false,balance:w.balance,revision:w.revision});}
     wallets.put(stats);
    });a.onsuccess=proceed;b.onsuccess=proceed;c.onsuccess=proceed;
   });
   if(result.ok&&access()){publish({available:true,balance:result.balance,revision:result.revision,code:null});if(!result.duplicate&&amount)try{channel?.postMessage({type:'changed'});}catch{}}
   return result;
  }catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function readAbcStats(){
  if(disposed||!access())return fail('denied');
  try{const d=await getDB(),stats=await transaction(d,'readonly',(tx,run,done)=>{const q=tx.objectStore('wallet').get('abc-stats');q.onsuccess=run(()=>{const v=q.result??statsBlank();if(!validStats(v))throw Error('corrupt');done(v);});});return access()&&!disposed?{ok:true,stats}:fail('denied');}catch{return fail('storage');}
 }
 // Completion and milestone reward commit atomically across tabs.
 async function settleGamePlay(game,id,mode=null,performance=null){
  if(disposed||!access())return fail('denied');
  if(!PLAY_BONUS_GAMES.includes(game)||typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(id))return fail('invalid');
  const resultPerformance=performance===null?null:normalizeGamePerformance(performance);if(performance!==null&&!resultPerformance)return fail('invalid');
  const key='game-play-v1:'+game,receiptId=key+':'+id;
  const qualified=['normal','hard','hell'].includes(mode);
  try{const d=await getDB();if(disposed||!access())return fail('denied');
   const r=await transaction(d,'readwrite',(tx,run,done)=>{
    const w=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=w.get('wallet'),b=w.get(key),c=receipts.get(receiptId);let loaded=0;
    const next=run(()=>{if(++loaded!==3)return;if(disposed||!access()){done(fail('denied'));return;}const wallet=a.result;if(!validWallet(wallet))throw Error('corrupt');
     const completed=b.result?.count??0,normalPlus=b.result?.normalPlus??0;if(!validInt(completed)||!validInt(normalPlus)||normalPlus>completed)throw Error('corrupt');
     if(c.result){if(c.result.id!==receiptId||c.result.kind!=='game-play'||!validInt(c.result.amount)||!validInt(c.result.count))throw Error('corrupt');done({ok:true,duplicate:true,count:completed,amount:c.result.amount,balance:wallet.balance,revision:wallet.revision,growth:growthGameResult(c.result)});return;}
     const {count,amount}=playBonusPlan(completed,game),balance=wallet.balance+amount,revision=wallet.revision+(amount?1:0);if(!validInt(balance)||!validInt(revision))throw Error('overflow');
     const nextNormalPlus=normalPlus+(qualified?1:0);if(!validInt(nextNormalPlus))throw Error('overflow');
     w.put({id:key,count,normalPlus:nextNormalPlus});if(amount)w.put({id:'wallet',balance,revision});const receipt={id:receiptId,kind:'game-play',source:'event',game,count,mode,amount,balanceAfter:balance,revision,createdAt:Date.now(),...(resultPerformance?{performance:resultPerformance}:{})};receipts.add(receipt);
     done({ok:true,duplicate:false,count,amount,balance,revision,growth:growthGameResult(receipt)});
    });a.onsuccess=next;b.onsuccess=next;c.onsuccess=next;
   });if(r.ok&&access()){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(!r.duplicate&&r.amount)try{channel?.postMessage({type:'changed'});}catch{}}return r;
  }catch{return fail('storage');}
 }
 async function readGameResults({since=0,until=Number.MAX_SAFE_INTEGER}={}){
  if(disposed||!access())return fail('denied');
  try{const d=await getDB(),results=await transaction(d,'readonly',(tx,run,done)=>{const q=tx.objectStore('receipts').getAll(IDBKeyRange.bound('game-play-v1:','game-play-v1:\uffff'));q.onsuccess=run(()=>done(growthResults(q.result,{since,until})));});return access()&&!disposed?{ok:true,results}:fail('denied');}catch{return fail('storage');}
 }
 // Read only the selected quest month's immutable earned-coin receipts.
 async function readDailyQuestCoins(month){
  if(disposed||!access())return fail('denied');
  if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return fail('invalid');
  const prefix='quest:daily-arcade-v1:'+month+'-';
  try{const d=await getDB(),coins=await transaction(d,'readonly',(tx,run,done)=>{
   const q=tx.objectStore('receipts').getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'));
   q.onsuccess=run(()=>{let total=0;for(const r of q.result){const tail=r.id.slice(prefix.length),parts=tail.split(':');if(r.source!=='quest'||r.kind!=='earn'||!validInt(r.amount)||!/^\d{2}$/.test(parts[0])||!PLAY_BONUS_GAMES.includes(parts[1])||parts.length!==2)throw Error('corrupt');total+=r.amount;}if(!validInt(total))throw Error('overflow');done(total);});
  });return access()&&!disposed?{ok:true,coins}:fail('denied');}catch{return fail('storage');}
 }
 async function readGamePlay(game,{normalOrHigher=false}={}){
  if(disposed||!access()||!PLAY_BONUS_GAMES.includes(game))return fail('denied');
  try{const d=await getDB(),count=await transaction(d,'readonly',(tx,run,done)=>{const q=tx.objectStore('wallet').get('game-play-v1:'+game);q.onsuccess=run(()=>{const n=q.result?.count??0,normalPlus=q.result?.normalPlus??0;if(!validInt(n)||!validInt(normalPlus)||normalPlus>n)throw Error('corrupt');done(normalOrHigher?normalPlus:n);});});return access()&&!disposed?{ok:true,count}:fail('denied');}catch{return fail('storage');}
 }
 // Read-only, administrator-only field receipt lookup. No schema migration.
 async function readFieldReceipts(ids){
  if(database!==ADMIN_WALLET_DB||disposed||!access())return fail('denied');
  if(!Array.isArray(ids)||ids.length>64||ids.some(id=>!validOperation('earn',{source:'field',id,amount:1})))return fail('invalid');
  try{const d=await getDB();const found=await transaction(d,'readonly',(tx,run,done)=>{
    const list=[],store=tx.objectStore('receipts');let left=ids.length;if(!left){done(list);return;}
    for(const id of ids){const q=store.get('field:'+id);q.onsuccess=run(()=>{if(q.result!==undefined){if(q.result?.id!=='field:'+id||q.result.source!=='field'||q.result.kind!=='earn')throw Error('corrupt');list.push(id);}if(!--left)done(list);});}
   });if(disposed||!access())return fail('denied');return {ok:true,ids:found};
  }catch{return fail('storage');}
 }
 // The immutable spend receipt IS ownership, in the same atomic transaction as the balance.
 async function readFashionOwnership(){
  if(disposed||!access())return fail('denied');
  try{const d=await getDB(),r=await transaction(d,'readonly',(tx,run,done)=>{
   const ids=Object.keys(PAID_FASHION_PRICES).filter(id=>database===ADMIN_WALLET_DB||!TEST_ONLY_FASHION(id)),owned=[],w=tx.objectStore('wallet').get('wallet'),store=tx.objectStore('receipts');let remaining=ids.length+1;
   const finish=()=>{if(--remaining===0){if(!validWallet(w.result))throw Error('corrupt');done({ok:true,ids:owned,balance:w.result.balance,revision:w.result.revision});}};
   w.onsuccess=run(finish);
   for(const id of ids){const q=store.get('shop:fashion-v1:'+id);q.onsuccess=run(()=>{if(q.result!==undefined){if(!validFashionReceipt(q.result,id))throw Error('corrupt');owned.push(id);}finish();});}
  });return access()&&!disposed?r:fail('denied');}catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function purchaseFashion(id,expected=null){
  if(disposed||!access())return fail('denied');if(!FASHION_PURCHASES_ENABLED)return fail('preview-only');const parts=fashionPurchaseParts(id);if(!parts)return fail('invalid');if(database!==ADMIN_WALLET_DB&&parts.some(TEST_ONLY_FASHION))return fail('denied');
  try{const d=await getDB();if(disposed||!access())return fail('denied');
   const r=await transaction(d,'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=wallets.get('wallet'),qs=parts.map(p=>receipts.get('shop:fashion-v1:'+p));let n=0;
    const proceed=run(()=>{if(++n!==qs.length+1)return;if(disposed||!access()){done(fail('denied'));return;}
     const p=fashionBatchPlan(a.result,qs.map(q=>q.result),id,expected);if(p.ok&&!p.duplicate){wallets.put(p.next);for(const receipt of p.receipts)receipts.add(receipt);delete p.next;}done(p);
    });a.onsuccess=proceed;for(const q of qs)q.onsuccess=proceed;
   });
   if(r.ok&&access()){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}
   return r;
  }catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function readDanceOwnership(includeFirst=false){
  if(disposed||!access())return fail('denied');
  try{const d=await getDB(),r=await transaction(d,'readonly',(tx,run,done)=>{
   const ids=Object.keys(DANCE_PRODUCTS),owned=[],learned=[],store=tx.objectStore('receipts'),w=tx.objectStore('wallet').get('wallet');let left=ids.length+1;
   const finish=()=>{if(--left===0){if(!validWallet(w.result))throw Error('corrupt');const extra=includeFirst?{first:learned.sort((a,b)=>a.revision-b.revision||(a.at??Infinity)-(b.at??Infinity)||a.id.localeCompare(b.id))[0]??null}:{};done({ok:true,ids:owned,...extra,balance:w.result.balance,revision:w.result.revision});}};
   w.onsuccess=run(finish);for(const id of ids){const q=store.get('shop:dance-v1:'+id);q.onsuccess=run(()=>{if(q.result!==undefined){if(!validDanceReceipt(q.result,id))throw Error('corrupt');owned.push(id);if(includeFirst)learned.push({id,at:Number.isSafeInteger(q.result.createdAt)&&q.result.createdAt>0?q.result.createdAt:null,revision:Number.isSafeInteger(q.result.revision)&&q.result.revision>0?q.result.revision:Infinity});}finish();});}
  });return access()&&!disposed?r:fail('denied');}catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function purchaseDance(id,expected=null){
  if(disposed||!access())return fail('denied');if(!danceProduct(id))return fail('invalid');if(!canPurchaseDance(id)&&database!==ADMIN_WALLET_DB)return fail('preview-only');
  try{const d=await getDB();if(disposed||!access())return fail('denied');
   const r=await transaction(d,'readwrite',(tx,run,done)=>{const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=wallets.get('wallet'),b=receipts.get('shop:dance-v1:'+id);let n=0;
    const proceed=run(()=>{if(++n!==2)return;if(disposed||!access()){done(fail('denied'));return;}const p=dancePurchasePlan(a.result,b.result,id,expected,Date.now(),database===ADMIN_WALLET_DB);if(p.ok&&!p.duplicate){wallets.put(p.next);receipts.add(p.receipt);delete p.next;}done(p);});a.onsuccess=proceed;b.onsuccess=proceed;
   });if(r.ok&&access()){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}return r;
  }catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function readPolymorphOwnership(){
  if(disposed||!access())return fail('denied');
  try{const d=await getDB(),r=await transaction(d,'readonly',(tx,run,done)=>{
   const ids=Object.keys(POLYMORPH_PRODUCTS),owned=[],store=tx.objectStore('receipts'),w=tx.objectStore('wallet').get('wallet');let left=ids.length+1;
   const finish=()=>{if(--left===0){if(!validWallet(w.result))throw Error('corrupt');done({ok:true,ids:owned,balance:w.result.balance,revision:w.result.revision});}};
   w.onsuccess=run(finish);for(const id of ids){const q=store.get('shop:polymorph-v1:'+id);q.onsuccess=run(()=>{if(q.result!==undefined){if(!validPolymorphReceipt(q.result,id))throw Error('corrupt');owned.push(id);}finish();});}
  });return access()&&!disposed?r:fail('denied');}catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function purchasePolymorph(id,expected=null){
  if(disposed||!access())return fail('denied');if(!Object.hasOwn(POLYMORPH_PRODUCTS,id))return fail('invalid');if(database!==ADMIN_WALLET_DB||!POLYMORPH_REAGENTS[id]?.onSale)return fail('preview-only');
  try{const d=await getDB();if(disposed||!access())return fail('denied');
   const r=await transaction(d,'readwrite',(tx,run,done)=>{const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),a=wallets.get('wallet'),b=receipts.get('shop:polymorph-v1:'+id);let n=0;
    const proceed=run(()=>{if(++n!==2)return;if(disposed||!access()){done(fail('denied'));return;}const p=polymorphPurchasePlan(a.result,b.result,id,expected);if(p.ok&&!p.duplicate){wallets.put(p.next);receipts.add(p.receipt);delete p.next;}done(p);});a.onsuccess=proceed;b.onsuccess=proceed;
   });if(r.ok&&access()){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}return r;
  }catch(e){return fail(e.message==='corrupt'?'corrupt':'storage');}
 }
 async function cloneLessonTransaction(tier=null,expected=null,action='buy',includeDates=false){
  const eligible=()=>!disposed&&access()&&(database===ADMIN_WALLET_DB||database===PUBLIC_WALLET_DB&&(includeDates&&tier===null||canUseCloneLessons()===true));
  if(!eligible())return fail('denied');
  try{const d=await getDB();if(!eligible())return fail('denied');
   const r=await transaction(d,tier===null?'readonly':'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),w=wallets.get('wallet'),ns=[1,2,3,4],qs=[...ns.map(t=>receipts.get(cloneReceiptId(t))),...ns.map(t=>receipts.get('shop:clone-book-v1:'+t)),...ns.map(t=>receipts.get('clone-book-use-v1:'+t))];let n=0;
    const proceed=run(()=>{if(++n!==qs.length+1)return;if(!eligible()){done(fail('denied'));return;}const old=qs.map(q=>q.result),legacy=old.slice(0,4),bought=old.slice(4,8),used=old.slice(8);
     if(tier===null){const state=cloneBookState(legacy,bought,used);if(!validWallet(w.result)||!state){done(fail('corrupt'));return;}const dates=includeDates?{learnedDates:ns.slice(0,state.tier).map((_,i)=>{const proofs=[legacy[i]?.createdAt,used[i]?.createdAt].filter(t=>Number.isSafeInteger(t)&&t>0);return proofs.length?Math.min(...proofs):null;})}:{};done({ok:true,...state,...dates,balance:w.result.balance,revision:w.result.revision});return;}
     const p=cloneBookPlan(w.result,legacy,bought,used,tier,action,expected);if(p.ok&&!p.duplicate){if(p.next){wallets.put(p.next);delete p.next;}receipts.add(p.receipt);}done(p);
    });w.onsuccess=proceed;for(const q of qs)q.onsuccess=proceed;
   });if(disposed||!access())return fail('denied');if(r.ok){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(tier!==null&&!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}return r;
  }catch{return fail('storage');}
 }
 async function reagentTransaction(id=null,action=null,expected=null){
  if(disposed||!access())return fail('denied');if(id!==null&&!reagentIds.includes(id))return fail('invalid');
  try{const d=await getDB();if(disposed||!access())return fail('denied');const ids=id===null?reagentIds:[id];
   const r=await transaction(d,action?'readwrite':'readonly',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),q=wallets.get('wallet'),qs=ids.flatMap(k=>[receipts.get(reagentKey(k)),receipts.get(useReagentKey(k))]);let n=0;
    const proceed=run(()=>{if(++n!==qs.length+1)return;if(disposed||!access()){done(fail('denied'));return;}if(!validWallet(q.result)){done(fail('corrupt'));return;}
     if(!action){const states={};for(let i=0;i<ids.length;i++){const state=reagentState(ids[i],qs[i*2].result,qs[i*2+1].result);if(state==='corrupt'){done(fail('corrupt'));return;}states[ids[i]]=state;}done({ok:true,states,balance:q.result.balance,revision:q.result.revision});return;}
     const plan=reagentPlan(q.result,id,qs[0].result,qs[1].result,action,expected);if(plan.ok&&!plan.duplicate){if(plan.next){wallets.put(plan.next);delete plan.next;}receipts.add(plan.receipt);}done(plan);
    });q.onsuccess=proceed;for(const x of qs)x.onsuccess=proceed;
   });if(disposed||!access())return fail('denied');if(r.ok){publish({available:true,balance:r.balance,revision:r.revision,code:null});if(action&&!r.duplicate)try{channel?.postMessage({type:'changed'});}catch{}}return r;
  }catch{return fail('storage');}
 }
 async function housingTransaction(tier=null,expected=null){
  const allowed=()=>!disposed&&access();
  if(!allowed())return fail('denied');
  try{
   const d=await getDB();if(!allowed())return fail('denied');
   const r=await transaction(d,tier===null?'readonly':'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),w=wallets.get('wallet'),rows=HOUSING_UPGRADES.map(o=>receipts.get(housingReceiptId(o.to)));let pending=rows.length+1;
    const next=run(()=>{
     if(--pending)return;
     if(!allowed()){done(fail('denied'));return;}
     const result=housingExpansionPlan(w.result,rows.map(r=>r.result),tier,expected);
     if(result.ok&&result.next){wallets.put(result.next);receipts.add(result.receipt);delete result.next;}
     done(result);
    });
    w.onsuccess=next;for(const q of rows)q.onsuccess=next;
   });
   if(!allowed())return fail('denied');
   if(r.ok&&tier!==null&&!r.duplicate){publish({available:true,balance:r.balance,revision:r.revision,code:null});try{channel?.postMessage({type:'changed'});}catch{}}
   return r;
  }catch{return fail('storage');}
 }
 // Existing residents are adopted atomically, before any charge or outdoor checkpoint can replace their old one.
 // Journal lookup never adopts an unowned home or derives acquisition from a route/checkpoint.
 async function readHousingHomeMilestone(){
  if(disposed||!access())return fail('denied');
  try{
   const d=await getDB();
   if(disposed||!access())return fail('denied');
   const result=await transaction(d,'readonly',(tx,run,done)=>{
    const receipts=tx.objectStore('receipts'),w=tx.objectStore('wallet').get('wallet');
    const proof=receipts.get(HOUSING_HOME_RECEIPT),adoption=receipts.get(HOUSING_HOME_ADOPTION);let pending=3;
    const read=run(()=>{
     if(--pending)return;
     if(disposed||!access()){done(fail('denied'));return;}
     const plan=housingHomePlan(w.result,{proof:proof.result,adoption:adoption.result});
     if(!plan.ok){done(plan);return;}
     const stamp=proof.result?.createdAt;
     done({ok:true,owned:plan.owned,at:Number.isSafeInteger(stamp)&&stamp>0?stamp:null});
    });
    w.onsuccess=proof.onsuccess=adoption.onsuccess=read;
   });
   return !disposed&&access()?result:fail('denied');
  }catch{return fail('storage');}
 }
 async function housingHomeTransaction(buy=false,expected=null){
  const allowed=()=>!disposed&&access(),admin=database===ADMIN_WALLET_DB;
  if(!allowed())return fail('denied');
  try{
   const d=await getDB();if(!allowed())return fail('denied');
   const result=await transaction(d,'readwrite',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts');
    const w=wallets.get('wallet'),proof=receipts.get(HOUSING_HOME_RECEIPT),adoption=receipts.get(HOUSING_HOME_ADOPTION),floor=receipts.get(HOUSING_FLOOR_RECEIPT);
    const priorWindows=HOUSING_WINDOWS.map(({id})=>receipts.get(housingWindowReceipt(id)));
    const tiers=HOUSING_UPGRADES.map(o=>receipts.get(housingReceiptId(o.to))),all=[w,proof,adoption,floor,...priorWindows,...tiers];let pending=all.length;
    const next=run(()=>{
     if(--pending)return;if(!allowed()){done(fail('denied'));return;}
     const wallet=w.result;
     const hadFloor=housingFloorPlan(wallet,floor.result),area=housingExpansionPlan(wallet,tiers.map(x=>x.result));
     if(!hadFloor.ok||!area.ok){done(fail('corrupt'));return;}
     let legacy=false;
     try{legacy=isLegacyHousingResident(JSON.parse(housingStorage().getItem(checkpointKey(admin))??'null'));}catch{}
     const priorWindow=priorWindows.some((q,i)=>housingWindowPlan(wallet,q.result,false,null,Date.now(),HOUSING_WINDOWS[i].id)?.owned===true);
     const p=housingHomePlan(wallet,{proof:proof.result,adoption:adoption.result,prior:hadFloor.owned||priorWindow||area.tier>100,legacy,buy,expected});
     if(p.ok&&p.receipt){if(p.next){wallets.put(p.next);delete p.next;}receipts.add(p.receipt);}
     done(p);
    });
    for(const q of all)q.onsuccess=next;
   });
   if(!allowed())return fail('denied');
   if(result.ok&&result.receipt){publish({available:true,balance:result.balance,revision:result.revision,code:null});try{channel?.postMessage({type:'changed'});}catch{}}
   return result;
  }catch{return fail('storage');}
 }
 async function housingFloorTransaction(buy=false,expected=null){
  const allowed=()=>!disposed&&access();if(!allowed())return fail('denied');
  try{
   const d=await getDB();if(!allowed())return fail('denied');
   const result=await transaction(d,buy?'readwrite':'readonly',(tx,run,done)=>{
    const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts');
    const wallet=wallets.get('wallet'),proof=receipts.get(HOUSING_FLOOR_RECEIPT);let pending=2;
    const next=run(()=>{
     if(--pending)return;if(!allowed()){done(fail('denied'));return;}
     const p=housingFloorPlan(wallet.result,proof.result,buy,expected);
     if(p.ok&&p.next){wallets.put(p.next);receipts.add(p.receipt);delete p.next;}
     done(p);
    });
    wallet.onsuccess=next;proof.onsuccess=next;
   });
   if(!allowed())return fail('denied');
   if(result.ok&&buy&&!result.duplicate){publish({available:true,balance:result.balance,revision:result.revision,code:null});try{channel?.postMessage({type:'changed'});}catch{}}
   return result;
  }catch{return fail('storage');}
 }
 async function housingWindowTransaction(action=null,expected=null,cycle=null,id=SMALL_HOUSING_WINDOW){
  if(!housingWindow(id))return fail('invalid');
  const receipt=housingWindowReceipt(id),journalKey=windowJournal(id);
  const allowed=()=>!disposed&&access(),admin=database===ADMIN_WALLET_DB;
  if(!allowed())return fail('denied');
  const transact=async()=>{
   try{
    const d=await getDB();if(!allowed())return fail('denied');
    const r=await transaction(d,action?'readwrite':'readonly',(tx,run,done)=>{
     const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),w=wallets.get('wallet'),old=receipts.get(receipt),journal=receipts.getAll(IDBKeyRange.bound(journalKey,journalKey+'\uffff'));
     let pending=3;
     const next=run(()=>{
      if(--pending)return;
      if(!allowed()){done(fail('denied'));return;}
      const result=housingWindowCyclePlan(w.result,old.result,journal.result,action,expected,cycle,Date.now(),id);
      if(!result.ok){done(result);return;}
      const placement=readHousingItemOccupancy(housingStorage,admin,result.cycle,id);
      if(action==='sell'&&(!placement.ok||placement.placed)){done(fail(placement.ok?'placed':placement.code));return;}
      if(result.next){wallets.put(result.next);receipts.add(result.receipt);delete result.next;}
      done(result.ok?{...result,placementKnown:placement.ok,placed:placement.placed===true,...(placement.floor?{floor:placement.floor}:{})}:result);
     });
     w.onsuccess=next;old.onsuccess=next;journal.onsuccess=next;
    });
    if(!allowed())return fail('denied');
    if(r.ok&&action&&!r.duplicate){publish({available:true,balance:r.balance,revision:r.revision,code:null});try{channel?.postMessage({type:'changed'});}catch{}}
    return r;
   }catch{return fail('storage');}
  };
  return action==='sell'?withHousingItemLock(admin,transact,housingLocks):transact();
 }
 // Each product has an immutable journal; inventory is derived, not stored as a mutable flag.
 async function housingInteriorTransaction(id,action=null,expected=null,expectedCycle=null){
  const offer=housingInteriorOffer(housingInteriorCatalog,id),admin=database===ADMIN_WALLET_DB,eligible=()=>!disposed&&access();
  if(!eligible())return fail('denied');
  if(!offer)return fail('invalid');
  const journal=interiorJournalPrefix(offer.id);
  const transact=async()=>{
   if(!eligible())return fail('denied');
   try{
    const d=await getDB();
    if(!eligible())return fail('denied');
    const result=await transaction(d,action?'readwrite':'readonly',(tx,run,done)=>{
     const wallets=tx.objectStore('wallet'),receipts=tx.objectStore('receipts'),w=wallets.get('wallet'),entries=receipts.getAll(IDBKeyRange.bound(journal,journal+'\uffff'));
     let pending=2;
     const read=run(()=>{
      if(--pending)return;
      if(!eligible()){done(fail('denied'));return;}
      const plan=housingInteriorPlan({wallet:w.result,records:entries.result,offer,action,expected,expectedCycle,apply:applyOperation});
      if(!plan.ok){done(plan);return;}
      let occupancy=null;
      if(plan.owned||action==='sell')try{occupancy=housingInteriorOccupancy?.({storage:housingStorage,admin,id:offer.id,category:offer.category,cycle:plan.cycle});}catch{}
      const placementKnown=occupancy?.ok===true&&typeof occupancy.placed==='boolean';
      if(action==='sell'&&(!placementKnown||occupancy.placed)){done(fail(placementKnown?'placed':'storage'));return;}
      if(!eligible()){done(fail('denied'));return;}
      const {receipt,next,...result}=plan;
      if(next){wallets.put(next);receipts.add(receipt);}
      done({...result,placementKnown,placed:placementKnown&&occupancy.placed});
     });
     w.onsuccess=read;entries.onsuccess=read;
    });
    if(!eligible())return fail('denied');
    if(result.ok&&action&&!result.duplicate){
     publish({available:true,balance:result.balance,revision:result.revision,code:null});
     try{channel?.postMessage({type:'changed'});}catch{}
    }
    return result;
   }catch{return fail('storage');}
  };
  return action?withHousingInteriorLock(admin,transact,housingLocks):transact();
 }
 function subscribe(fn){listeners.add(fn);fn(snapshot);return ()=>listeners.delete(fn);}
 if(access())try{channel=(channelFactory??(n=>typeof BroadcastChannel==='function'?new BroadcastChannel(n):null))(database);if(channel)channel.onmessage=e=>{if(e.data?.type==='changed')void refresh();};}catch{}
 function dispose(){disposed=true;listeners.clear();try{channel?.close();db?.close();}catch{}channel=db=null;}
 return Object.freeze({name:COIN_NAME,code:COIN_CODE,get snapshot(){return access()&&!disposed?snapshot:Object.freeze({available:false,balance:null,revision:null,code:'denied'});},refresh,subscribe,provisionAdminTestCoins,earn:op=>mutate('earn',op),spend:op=>mutate('spend',op),readFieldReceipts,settleAbc,readAbcStats,settleGamePlay,readGamePlay,readGameResults,readDailyQuestCoins,readFashionOwnership,purchaseFashion,readDanceOwnership:()=>readDanceOwnership(),readFirstDanceLesson:()=>readDanceOwnership(true),purchaseDance,readHousingInterior:id=>housingInteriorTransaction(id),purchaseHousingInterior:(id,expected)=>housingInteriorTransaction(id,'buy',expected),sellHousingInterior:(id,expected,cycle)=>housingInteriorTransaction(id,'sell',expected,cycle),readHousingHome:()=>housingHomeTransaction(),readHousingHomeMilestone,purchaseHousingHome:expected=>housingHomeTransaction(true,expected),readHousingFloor:()=>housingFloorTransaction(),purchaseHousingFloor:expected=>housingFloorTransaction(true,expected),readHousingWindow:id=>housingWindowTransaction(null,null,null,id),purchaseHousingWindow:(expected,id)=>housingWindowTransaction('buy',expected,null,id),sellHousingWindow:(expected,cycle,id)=>housingWindowTransaction('sell',expected,cycle,id),readHousingExpansion:()=>housingTransaction(),purchaseHousingExpansion:(tier,expected)=>housingTransaction(tier,expected),readCloneLesson:()=>cloneLessonTransaction(),readCloneLessonDates:()=>cloneLessonTransaction(null,null,'buy',true),purchaseCloneLesson:(tier,expected)=>cloneLessonTransaction(tier,expected,'buy'),useCloneBook:tier=>cloneLessonTransaction(tier,null,'use'),readPolymorphOwnership,purchasePolymorph,readPolymorphReagents:()=>reagentTransaction(),purchasePolymorphReagent:(id,expected)=>reagentTransaction(id,'buy',expected),usePolymorphReagent:id=>reagentTransaction(id,'use'),dispose});
}

import assert from 'node:assert/strict';
import {MOON_ITEMS} from '../world/moon-costume-admin.js';
import {PAID_FASHION_PRICES,fashionPurchaseParts,TEST_ONLY_FASHION} from '../world/with-fashion-products.js';
import {fashionCatalog,fashionSetQuote,fittingToggle,fittingVisible,MOON_SET} from '../world/with-fashion-shop-admin.js';
import {fashionBatchPlan,createWorldWallet} from '../world/with-coin.js';
import {AVATAR_SETS,equipOwnedSet} from '../world/avatar-set-shortcuts.js';
const ids=MOON_ITEMS.map(i=>i.id),set=MOON_SET.id;
assert.deepEqual(fashionPurchaseParts(set),ids);
assert.deepEqual(ids.map(id=>PAID_FASHION_PRICES[id]),[500,600,400,300,200]);
assert.equal(fashionCatalog(MOON_ITEMS).length,0);
const catalog=fashionCatalog(MOON_ITEMS,{allowMoon:true});
assert.equal(catalog.length,6);assert.equal(catalog[0].price,2000);
const fitted=fittingToggle({costume:'pikachu-outfit'},catalog[0]);assert(fittingVisible(catalog[0],fitted));assert.equal(fitted.costume,undefined);assert.deepEqual(fittingToggle(fitted,catalog[0]),{});
const w={id:'wallet',balance:3000,revision:0};const bought=fashionBatchPlan(w,ids.map(()=>undefined),set,2000,1);
assert(bought.ok);assert.equal(bought.balance,1000);assert.equal(bought.receipts.length,5);
assert.equal(fashionBatchPlan(bought.next,bought.receipts,set,0).duplicate,true);
// Legacy test receipts retain ownership; only unowned components use the new prices.
const legacyHair={...bought.receipts[0],amount:600};
const partial=fashionBatchPlan(w,[legacyHair,undefined,undefined,undefined,undefined],set,1500,1);
assert(partial.ok);assert.equal(partial.amount,1500);assert.equal(partial.receipts.length,4);assert.equal(partial.balance,1500);
assert.equal(fashionBatchPlan(w,ids.map(()=>undefined),set,1999).code,'price-changed');
for(let mask=0;mask<32;mask++){const owned=new Set(ids.filter((_,i)=>mask&(1<<i)));assert.equal(fashionSetQuote(set,id=>owned.has(id)).price,ids.filter(id=>!owned.has(id)).reduce((a,id)=>a+PAID_FASHION_PRICES[id],0));}
const inv=AVATAR_SETS.find(s=>s.id==='moon');assert.equal(equipOwnedSet({},inv,MOON_ITEMS,()=>true).count,5);assert.equal(equipOwnedSet({},inv,MOON_ITEMS,()=>false),null);
const publicWallet=createWorldWallet({canAccess:()=>true,channelFactory:()=>null,idb:{open(){throw Error('Simulated storage unavailable');}}});
for(const id of [...ids,set]){assert.equal(TEST_ONLY_FASHION(id),false);assert.notEqual((await publicWallet.purchaseFashion(id)).code,'denied');}publicWallet.dispose();
console.log('Moon public and admin shop: 2000 WC, 32 partial ownership quotes, receipts, fitting, public purchase eligibility passed');

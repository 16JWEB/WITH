import assert from 'node:assert/strict';
import {DANCE_PRICE,DANCE_PRODUCTS,NEON_BUNDLE_ID,NEON_BUNDLE_PRICE,ITSME_BUNDLE_ID,ITSME_BUNDLE_PRICE,canPurchaseDance} from '../world/with-dance-products.mjs';
import {dancePurchasePlan} from '../world/with-coin.js';
const starting={id:'wallet',balance:3500,revision:1};
assert.equal(NEON_BUNDLE_PRICE,3000);
assert.equal(DANCE_PRICE,2000);
assert(canPurchaseDance(NEON_BUNDLE_ID));
for(const id of ['arrest','arrest2','firestarter']){
 assert.equal(DANCE_PRODUCTS[id].price,2000);
 assert.deepEqual(dancePurchasePlan(starting,undefined,id),{ok:false,code:'preview-only'});
}
for(const id of ['duet-a','duet-b','unknown'])assert.deepEqual(dancePurchasePlan(starting,undefined,id),{ok:false,code:'invalid'});
assert.deepEqual(dancePurchasePlan(starting,undefined,NEON_BUNDLE_ID,2000),{ok:false,code:'price-changed'});
assert.deepEqual(dancePurchasePlan({...starting,balance:2999},undefined,NEON_BUNDLE_ID,3000),{ok:false,code:'insufficient'});
const paid=dancePurchasePlan(starting,undefined,NEON_BUNDLE_ID,3000,42);
assert.equal(paid.balance,500);
assert.equal(paid.receipt.id,'shop:dance-v1:neon-ab');
assert.equal(paid.receipt.amount,3000);
assert.deepEqual(dancePurchasePlan(paid.next,paid.receipt,NEON_BUNDLE_ID,3000),{ok:true,duplicate:true,balance:500,revision:2,productId:NEON_BUNDLE_ID});
assert.deepEqual(dancePurchasePlan(paid.next,{...paid.receipt,productId:'duet-a'},NEON_BUNDLE_ID,3000),{ok:false,code:'corrupt'});
assert.equal(starting.balance,3500);
console.log('NEON: exact price, one receipt, no second charge, insufficient/retired/invalid/incorrect-price gates pass');

assert.equal(DANCE_PRODUCTS[ITSME_BUNDLE_ID].price,3000);
assert(canPurchaseDance(ITSME_BUNDLE_ID));
assert.deepEqual(dancePurchasePlan({...starting,balance:2999},undefined,ITSME_BUNDLE_ID,3000),{ok:false,code:'insufficient'});
assert.deepEqual(dancePurchasePlan(starting,undefined,ITSME_BUNDLE_ID,1),{ok:false,code:'price-changed'});
const its=dancePurchasePlan(starting,undefined,ITSME_BUNDLE_ID,3000,43);
assert.equal(its.balance,500);assert.equal(its.receipt.id,'shop:dance-v1:itsme-hands');
assert.deepEqual(dancePurchasePlan(its.next,its.receipt,ITSME_BUNDLE_ID,3000),{ok:true,duplicate:true,balance:500,revision:2,productId:ITSME_BUNDLE_ID});
for(const id of ['itsme-hands-A','itsme-new-A','itsme-hands-B'])assert.deepEqual(dancePurchasePlan(starting,undefined,id),{ok:false,code:'invalid'});
console.log('PASS Its Me exact price, duplicate, role ids not separately purchasable');

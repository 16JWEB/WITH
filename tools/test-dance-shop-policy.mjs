import assert from 'node:assert/strict';
import {DANCE_PRICE,DANCE_PRODUCTS,canPurchaseDance} from '../world/with-dance-products.mjs';
import {dancePurchasePlan} from '../world/with-coin.js';
assert.equal(DANCE_PRICE,2000);
const w={id:'wallet',balance:6000,revision:1};
for(const [id,p] of Object.entries(DANCE_PRODUCTS)){assert.equal(p.price,2000);assert.equal(canPurchaseDance(id),false);assert.deepEqual(dancePurchasePlan(w,undefined,id),{ok:false,code:'preview-only'});}
assert.deepEqual(dancePurchasePlan(w,undefined,'unknown'),{ok:false,code:'invalid'});
assert.equal(w.balance,6000);console.log('Dance price and unreleased purchase gate OK');

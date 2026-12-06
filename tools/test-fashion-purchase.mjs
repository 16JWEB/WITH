import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../world/with-fashion-products.js',import.meta.url),'utf8');
const url='data:text/javascript;base64,'+Buffer.from(src).toString('base64');
const {fashionOwned,FASHION_PURCHASES_ENABLED}=await import(url);
const wallet=await readFile(new URL('../world/with-coin.js',import.meta.url),'utf8');
const {fashionPurchasePlan,createAdminWallet}=await import('data:text/javascript;base64,'+Buffer.from(wallet.replace('./with-fashion-products.js?v=2',url)).toString('base64'));
const w={id:'wallet',balance:1000,revision:4},id='fashion-lavender-hat';
const p=fashionPurchasePlan(w,undefined,id,1);assert.equal(p.balance,740);assert.equal(p.receipt.productId,id);assert.equal(p.next.revision,5);
const dup=fashionPurchasePlan(p.next,p.receipt,id);assert.equal(dup.duplicate,true);assert.equal(dup.balance,740);assert.equal(dup.next,undefined);
assert.equal(fashionPurchasePlan({...w,balance:10},undefined,id).code,'insufficient');
assert.equal(fashionPurchasePlan(w,undefined,'elsa-dress').code,'invalid');
assert.equal(fashionPurchasePlan(w,{...p.receipt,productId:'wrong'},id).code,'corrupt');
assert.equal(fashionOwned('elsa-dress',new Set()),true);assert.equal(fashionOwned(id,new Set()),false);assert.equal(fashionOwned(id,new Set([id])),true);
console.log('Fashion purchase plan: pass');

assert.equal(FASHION_PURCHASES_ENABLED,false);
const locked=createAdminWallet({canAccess:()=>true,channelFactory:()=>null,idb:{open(){throw Error('Must not access storage for blocked purchase');}}});
assert.equal((await locked.purchaseFashion(id)).code,'preview-only');locked.dispose();

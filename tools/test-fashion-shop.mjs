// Run: node tools/test-fashion-shop.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../world/with-fashion-shop-admin.js',import.meta.url),'utf8');
import {fashionCatalog,fittingVisible,fittingToggle,FASHION_PRICES,FASHION_SET_PRICES,FASHION_SET_PARTS,fashionSetQuote} from '../world/with-fashion-shop-admin.js';
const products=[['santa-hat','head'],['winter-scarf','neck'],['pikachu-outfit','costume'],['pikachu-tail','back'],['elsa-hair','head'],['elsa-dress','costume'],['elsa-cape','back'],['elsa-shoes','feet']].map(([id,slot])=>({id,slot}));
const byId=id=>products.find(p=>p.id===id);
const item=byId('santa-hat'),original=Object.freeze({head:item.id,neck:'winter-scarf'});
let state=fittingToggle(original,byId('pikachu-outfit'));
assert.equal(original.costume,undefined);assert.equal(fittingVisible(item,state),false);
state=fittingToggle(state,byId('pikachu-tail'));assert.equal(fittingVisible(byId('pikachu-tail'),state),true);
state=fittingToggle(state,byId('elsa-hair'));assert.equal(state.costume,undefined);assert.equal(state.head,'elsa-hair');
state=fittingToggle(state,byId('elsa-dress'));assert.equal(fittingVisible(byId('winter-scarf'),state),false);
state=fittingToggle(state,byId('elsa-cape'));assert.equal(fittingVisible(byId('elsa-cape'),state),true);
state=fittingToggle(state,byId('elsa-shoes'));assert.equal(fittingVisible(byId('elsa-shoes'),state),true);
state=fittingToggle(state,byId('winter-scarf'));assert.equal(state.costume,undefined);assert.equal(fittingVisible(byId('winter-scarf'),state),true);
state=fittingToggle(state,byId('winter-scarf'));assert.equal(state.neck,undefined);
const catalog=fashionCatalog([...products,{id:'unknown',slot:'face'}]);assert.equal(catalog.length,11);assert.ok(!catalog.some(p=>p.id==='unknown'));
const set=fashionCatalog(products).find(p=>p.id==='pikachu-preview-set');assert.equal(set.previewOnly,false);
const full=fittingToggle(original,set);assert.equal(full.costume,'pikachu-outfit');assert.equal(full.back,'pikachu-tail');assert(fittingVisible(set,full));assert.equal(original.costume,undefined);assert.equal(fittingToggle(full,set).costume,undefined);assert.equal(fittingToggle(full,set).back,undefined);
assert.equal(fashionCatalog(products.filter(p=>p.id!=='pikachu-tail')).some(p=>p.id===set.id),false);
assert(Object.values(FASHION_PRICES).every(n=>Number.isSafeInteger(n)&&n>0));
assert(!/localStorage|sessionStorage|\.debit\(|\.grant\(/.test(source));
console.log('WITH FASHION: catalog, equipment compatibility, immutable original, no direct storage writes passed');

// Verify every purchased-component combination, without counting free test ownership.
for(const [id,parts] of Object.entries(FASHION_SET_PARTS)){
 for(let mask=0;mask<2**parts.length;mask++){
  const bought=new Set(parts.filter((_,i)=>mask&(1<<i))),q=fashionSetQuote(id,p=>bought.has(p));
  assert.equal(q.deduction,[...bought].reduce((n,p)=>n+FASHION_PRICES[p],0));
  assert.equal(q.base,q.individualTotal);assert.equal(q.price,parts.filter(p=>!bought.has(p)).reduce((n,p)=>n+FASHION_PRICES[p],0));
  assert.equal(q.price,bought.size===parts.length?0:Math.max(0,FASHION_SET_PRICES[id]-q.deduction));
  assert.equal(q.complete,bought.size===parts.length);assert.equal(q.remaining.length,parts.length-bought.size);
  if(!q.complete)assert(q.price>0);
 }
}
assert.equal(fashionSetQuote('elsa-preview-set',id=>id==='elsa-hair').price,FASHION_SET_PRICES['elsa-preview-set']-FASHION_PRICES['elsa-hair']);
assert.equal(fashionSetQuote('elsa-preview-set').price,FASHION_SET_PRICES['elsa-preview-set']);
console.log('All current bundle purchase combinations passed');

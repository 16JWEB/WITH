import assert from 'node:assert/strict';
import {createSantaQuest,SANTA_GAMES,SANTA_TARGET} from '../world/santa-polymorph.mjs';
const data=new Map(),storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
assert.equal(SANTA_TARGET,3);
const counts=[3,3,3,2];let allowed=true;
const opts={canAccess:()=>allowed,storage,readGame:async id=>({ok:true,count:counts[SANTA_GAMES.findIndex(g=>g[0]===id)]})};
const q=createSantaQuest(opts);assert.equal(q.state,'none');assert.equal(await q.claim(),false);assert.equal(q.accept(),true);assert.equal(q.accept(),false);
await q.refresh();assert.equal(q.ready,false);assert.equal(await q.claim(),false);counts[3]=3;assert.equal(await q.claim(),true);assert.equal(await q.claim(),false);assert.equal(q.state,'received');assert.equal(q.learn(),true);assert.equal(q.learn(),false);assert.equal(createSantaQuest(opts).learned,true);assert.equal(createSantaQuest({...opts,admin:true}).state,'none');allowed=false;assert.equal(q.learned,false);assert.equal(await q.refresh(),null);console.log('Santa quest state, completion threshold, one-time rewards, persistence and admin isolation passed');

import {reagentPlan,reagentState,POLYMORPH_REAGENTS} from '../world/with-coin.js';
const balance={id:'wallet',balance:6000,revision:0};const buy=reagentPlan(balance,'leni',undefined,undefined,'buy',3000,1);assert.equal(buy.ok,true);assert.equal(buy.balance,3000);assert.equal(reagentState('leni',buy.receipt,undefined),'owned');assert.equal(reagentPlan(buy.next,'leni',buy.receipt,undefined,'buy',3000).duplicate,true);const use=reagentPlan(buy.next,'leni',buy.receipt,undefined,'use');assert.equal(use.state,'learned');assert.equal(use.balance,3000);assert.equal(reagentState('leni',buy.receipt,use.receipt),'learned');assert.equal(reagentPlan(buy.next,'leni',buy.receipt,use.receipt,'use').duplicate,true);assert.equal(reagentPlan(balance,'felix',undefined,undefined,'use').ok,false);assert.equal(reagentPlan({...balance,balance:2999},'felix',undefined,undefined,'buy',3000).ok,false);console.log('Polymorph reagent receipt lifecycle passed');

assert.deepEqual(Object.keys(POLYMORPH_REAGENTS).filter(id=>POLYMORPH_REAGENTS[id].onSale),['leni','felix']);
const felixBuy=reagentPlan(balance,'felix',undefined,undefined,'buy',3000);assert.equal(felixBuy.ok,true);assert.equal(felixBuy.balance,3000);assert.equal(reagentState('felix',felixBuy.receipt,undefined),'owned');assert.equal(reagentPlan(felixBuy.next,'felix',felixBuy.receipt,undefined,'use').state,'learned');
const oldFelix={id:'shop:polymorph-v1:felix',kind:'spend',source:'shop',amount:3000,productId:'felix'};
assert.equal(reagentState('felix',oldFelix,undefined),'owned');assert.equal(reagentPlan(buy.next,'felix',oldFelix,undefined,'use').state,'learned');assert.equal(reagentPlan(buy.next,'felix',oldFelix,undefined,'buy',3000).duplicate,true);
console.log('Leni and Felix reagent sales and preserved ownership passed');

// Test shortcut must be disabled for both public and unauthorized admin access.
let testPermission=false,failStore=false;
const testData=new Map(),testStorage=()=>({
 getItem:k=>testData.get(k)??null,
 setItem:(k,v)=>{if(failStore)throw Error('blocked');testData.set(k,v);},
 removeItem:k=>testData.delete(k)
});
const testOpts={...opts,admin:true,storage:testStorage,canAccess:()=>true,canTest:()=>testPermission};
const forTest=createSantaQuest(testOpts),forPublic=createSantaQuest({...testOpts,admin:false,canTest:()=>true});
counts.splice(0,4,5,7,9,11);await forPublic.refresh();assert.equal(forPublic.ready,true);
const legacy=createSantaQuest({...testOpts,storage:()=>({getItem:()=>'received',setItem:()=>{}})});assert.equal(legacy.state,'received');
assert.equal(forTest.finishForTest(),false);
assert.equal(forPublic.finishForTest(),false);
testPermission=true;failStore=true;
assert.equal(forTest.finishForTest(),false);assert.equal(forTest.state,'none');
failStore=false;
assert.equal(forTest.finishForTest(),true);
assert.equal(forTest.state,'learned');
assert.equal(await forTest.claim(),false);
assert.equal(forTest.learn(),false);
assert.equal(createSantaQuest(testOpts).learned,true);
assert.equal(forPublic.state,'none');
console.log('Authenticated test shortcut persists the learned state without creating ordinary book rewards');

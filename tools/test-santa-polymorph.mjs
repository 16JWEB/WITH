import assert from 'node:assert/strict';
import {createSantaQuest,SANTA_GAMES} from '../world/santa-polymorph.mjs';
const data=new Map(),storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
const counts=[10,10,10,9];let allowed=true;
const opts={canAccess:()=>allowed,storage,readGame:async id=>({ok:true,count:counts[SANTA_GAMES.findIndex(g=>g[0]===id)]})};
const q=createSantaQuest(opts);assert.equal(q.state,'none');assert.equal(await q.claim(),false);assert.equal(q.accept(),true);assert.equal(q.accept(),false);
await q.refresh();assert.equal(q.ready,false);assert.equal(await q.claim(),false);counts[3]=10;assert.equal(await q.claim(),true);assert.equal(await q.claim(),false);assert.equal(q.state,'received');assert.equal(q.learn(),true);assert.equal(q.learn(),false);assert.equal(createSantaQuest(opts).learned,true);assert.equal(createSantaQuest({...opts,admin:true}).state,'none');allowed=false;assert.equal(q.learned,false);assert.equal(await q.refresh(),null);console.log('Santa quest state, completion threshold, one-time rewards, persistence and admin isolation passed');

import {reagentPlan,reagentState,POLYMORPH_REAGENTS} from '../world/with-coin.js';
const balance={id:'wallet',balance:6000,revision:0};const buy=reagentPlan(balance,'leni',undefined,undefined,'buy',3000,1);assert.equal(buy.ok,true);assert.equal(buy.balance,3000);assert.equal(reagentState('leni',buy.receipt,undefined),'owned');assert.equal(reagentPlan(buy.next,'leni',buy.receipt,undefined,'buy',3000).duplicate,true);const use=reagentPlan(buy.next,'leni',buy.receipt,undefined,'use');assert.equal(use.state,'learned');assert.equal(use.balance,3000);assert.equal(reagentState('leni',buy.receipt,use.receipt),'learned');assert.equal(reagentPlan(buy.next,'leni',buy.receipt,use.receipt,'use').duplicate,true);assert.equal(reagentPlan(balance,'felix',undefined,undefined,'use').ok,false);assert.equal(reagentPlan({...balance,balance:2999},'felix',undefined,undefined,'buy',3000).ok,false);console.log('Polymorph reagent receipt lifecycle passed');

assert.deepEqual(Object.keys(POLYMORPH_REAGENTS).filter(id=>POLYMORPH_REAGENTS[id].onSale),['leni','felix']);
const felixBuy=reagentPlan(balance,'felix',undefined,undefined,'buy',3000);assert.equal(felixBuy.ok,true);assert.equal(felixBuy.balance,3000);assert.equal(reagentState('felix',felixBuy.receipt,undefined),'owned');assert.equal(reagentPlan(felixBuy.next,'felix',felixBuy.receipt,undefined,'use').state,'learned');
const oldFelix={id:'shop:polymorph-v1:felix',kind:'spend',source:'shop',amount:3000,productId:'felix'};
assert.equal(reagentState('felix',oldFelix,undefined),'owned');assert.equal(reagentPlan(buy.next,'felix',oldFelix,undefined,'use').state,'learned');assert.equal(reagentPlan(buy.next,'felix',oldFelix,undefined,'buy',3000).duplicate,true);
console.log('Leni and Felix reagent sales and preserved ownership passed');

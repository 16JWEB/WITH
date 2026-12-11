import assert from 'node:assert/strict';
import {createSantaQuest,SANTA_GAMES} from '../world/santa-polymorph.mjs';
const data=new Map(),storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
const counts=[10,10,10,9];let allowed=true;
const opts={canAccess:()=>allowed,storage,readGame:async id=>({ok:true,count:counts[SANTA_GAMES.findIndex(g=>g[0]===id)]})};
const q=createSantaQuest(opts);assert.equal(q.state,'none');assert.equal(await q.claim(),false);assert.equal(q.accept(),true);assert.equal(q.accept(),false);
await q.refresh();assert.equal(q.ready,false);assert.equal(await q.claim(),false);counts[3]=10;assert.equal(await q.claim(),true);assert.equal(await q.claim(),false);assert.equal(q.state,'received');assert.equal(q.learn(),true);assert.equal(q.learn(),false);assert.equal(createSantaQuest(opts).learned,true);assert.equal(createSantaQuest({...opts,admin:true}).state,'none');allowed=false;assert.equal(q.learned,false);assert.equal(await q.refresh(),null);console.log('Santa quest state, completion threshold, one-time rewards, persistence and admin isolation passed');

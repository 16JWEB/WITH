import assert from 'node:assert/strict';
import { newSledRun,stepSled,completedSledReward,currentSledPayout,SLED_FAST_COURSE_RATE,SLED_FAST_SECONDS,SLED_FAST_STEER_COURSE } from '../world/winter-sled-admin.mjs';
import {applyOperation} from '../world/with-coin.js';
for(let i=0;i<25;i++){
 const run=newSledRun('sled-test-'+i),coins=run.objects.filter(o=>o.coin);
 assert.equal(coins.length,60);assert.equal(run.objects.filter(o=>!o.coin).length,15);
 assert.ok(coins.every(o=>!run.objects.some(m=>m.at===o.at&&!m.coin&&m.x===o.x)));assert.ok(coins.every((o,i)=>i===0||o.at>coins[i-1].at));assert.ok(coins.every((o,i)=>i===0||1.55*(o.at-coins[i-1].at)>=Math.abs(o.x-coins[i-1].x)-.45));
 for(let i=0;i<3000;i++){
  const target=coins.find(o=>!o.hit&&o.at>run.t)?.x??run.x;
  if(i===2900)assert.equal(completedSledReward(run),0);
  stepSled(run,.01,Math.abs(target-run.x)>.012?target-run.x:0);
 }
 stepSled(run,.01,0);
 assert.equal(completedSledReward(run),run.coins);assert.ok(run.coins>=40&&run.coins<=60);
 const op={source:'sled',id:run.id,amount:completedSledReward(run)};
 const earned=applyOperation({id:'wallet',balance:40,revision:0},undefined,'earn',op);
 assert.equal(earned.balance,40+run.coins);
 const replay=applyOperation(earned.next,earned.receipt,'earn',op);
 assert.equal(replay.duplicate,true);assert.equal(replay.balance,40+run.coins);
}
const idle=newSledRun('idle');while(!idle.done)stepSled(idle,.05,0);
assert.ok(idle.hits>0);assert.equal(completedSledReward(idle),idle.coins);assert.equal(completedSledReward({done:true,t:30,coins:60,hits:5}),60);assert.equal(completedSledReward({done:true,t:30,coins:80,hits:0}),60);
console.log('25 seeded routes, steering/contact, no pre-completion reward, cap and duplicate receipt passed.');

for(let seed=0;seed<25;seed++){
 const fast=newSledRun('fast-'+seed,{fast:true});
 assert.equal(fast.objects.length,60);assert.ok(fast.objects.every(o=>o.coin));
 for(let frame=0;frame<299;frame++)stepSled(fast,1/60,0);
 assert.equal(fast.done,false);assert.equal(completedSledReward(fast),0);
 stepSled(fast,1/60,0);stepSled(fast,1e-9,0);
 assert.equal(fast.done,true);assert.equal(fast.t,30);assert.equal(fast.hits,0);assert.ok(fast.coins>0);assert.equal(completedSledReward(fast),Math.floor(fast.coins/2));
}
const fastSteer=newSledRun('fast-steer',{fast:true});stepSled(fastSteer,.2,-1);assert.ok(Math.abs(fastSteer.t-1.2)<1e-9);assert.ok(Math.abs(fastSteer.x+.96)<1e-9);
console.log('25 fast routes: 5s, 60 coins, zero obstacles, swept pickup, real steering and exact reward.');

// Check fresh random slots and the exact accepted reward, including 113/114 payout boundary.
const layouts=new Set();
for(let seed=0;seed<100;seed++){
 const run=newSledRun('values-'+seed,{fast:true,values:true}),coins=run.objects;
 assert.equal(coins.length,60);assert.equal(coins.filter(o=>o.value===1).length,56);
 assert.equal(coins.filter(o=>o.value===10).length,2);
 assert.equal(coins.filter(o=>o.value===50).length,1);assert.equal(coins.filter(o=>o.value===100).length,1);
 assert.equal(coins.reduce((n,o)=>n+o.value,0),226);
 layouts.add(coins.map(o=>o.value).join(','));
 assert.equal(completedSledReward(run),0);
 for(const o of coins){run.x=o.x;stepSled(run,(o.at-run.t)/SLED_FAST_COURSE_RATE+1e-7,0);}
 stepSled(run,(30-run.t)/SLED_FAST_COURSE_RATE+1e-7,0);assert.equal(run.coins,60);assert.equal(run.reward,226);assert.equal(completedSledReward(run),113);
 const op={source:'sled',id:run.id,amount:113},w={id:'wallet',balance:40,revision:0};
 const earn=applyOperation(w,undefined,'earn',op);assert.equal(earn.balance,153);
 assert.equal(applyOperation(earn.next,earn.receipt,'earn',op).duplicate,true);
 assert.equal(applyOperation(w,undefined,'earn',{...op,amount:114}).ok,false);
 assert.equal(applyOperation(w,undefined,'spend',op).ok,false);
}
assert.ok(layouts.size>90);console.log('100 layouts: 56×1, 2×10, 1×50, 1×100; distinct random placements, raw max 226, payout 113; over-cap and replay rejected.');

for(const value of [10,50,100])for(const frame of [1/120,1/60,1/30,1/15]){
 const make=x=>({t:3.5,x,coins:0,reward:0,hits:0,stun:0,done:false,fast:true,values:true,objects:[{at:4,x:0,coin:true,value}]});
 const edge=make(.34);while(edge.t<4.6)stepSled(edge,frame,0);assert.equal(edge.coins,1);assert.equal(edge.reward,value);
 const missed=make(.62);while(missed.t<4.6)stepSled(missed,frame,0);assert.equal(missed.reward,0);
 const ordinary=make(.34);ordinary.objects[0].value=1;while(ordinary.t<4.6)stepSled(ordinary,frame,0);assert.equal(ordinary.reward,0);
 const crossing=make(.5);stepSled(crossing,.12,-1);while(crossing.t<4.6)stepSled(crossing,frame,0);assert.equal(crossing.reward,value);assert.equal(crossing.coins,1);
}
console.log('Special pickups: 10/50/100 edge and swept crossing, 15/30/60/120fps, adjacent lane miss, ordinary unchanged, no duplicate.');

// Reachable intervals at every center crossing using new 4.8/s steering,
// 6x course clock and original 1-coin radius; no reliance on expanded special hits.
for(let seed=0;seed<1000;seed++){
 const run=newSledRun('reachable-route-'+seed,{fast:true,values:true});let lo=0,hi=0,last=0;
 for(const o of run.objects){const reach=(o.at-last)*SLED_FAST_STEER_COURSE;lo=Math.max(o.x-.229,lo-reach);hi=Math.min(o.x+.229,hi+reach);assert.ok(lo<=hi,`unreachable pickup at seed ${seed}, ${o.at}`);last=o.at;}
}
console.log('1000 fast randomized routes: every pickup reachable with 5s and preserved logical steering range.');

assert.equal(SLED_FAST_SECONDS,5);
for(let raw=0;raw<=226;raw++){const s={fast:true,values:true,reward:raw,coins:0,done:true,t:30};assert.equal(currentSledPayout(s),Math.floor(raw/2));assert.equal(completedSledReward(s),Math.floor(raw/2));assert.equal(completedSledReward({...s,done:false}),0);}
console.log('All 227 raw totals converted to integer 50% reward, 0/1=>0, 226=>113, no early payout.');

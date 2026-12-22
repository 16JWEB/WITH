import assert from 'node:assert/strict';
import { newSledRun,stepSled,completedSledReward } from '../world/winter-sled-admin.mjs';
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

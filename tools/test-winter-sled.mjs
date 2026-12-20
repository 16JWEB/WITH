import assert from 'node:assert/strict';
import { newSledRun,stepSled,completedSledReward } from '../world/winter-sled-admin.mjs';
import {applyOperation} from '../world/with-coin.js';
for(let i=0;i<25;i++){
 const run=newSledRun('sled-test-'+i),coins=run.objects.filter(o=>o.coin);
 assert.equal(coins.length,15);
 assert.ok(coins.every(o=>run.objects.find(m=>m.at===o.at&&!m.coin).x!==o.x));
 for(let i=0;i<3000;i++){
  const target=coins.find(o=>!o.hit&&o.at>run.t)?.x??run.x;
  if(i===2900)assert.equal(completedSledReward(run),0);
  stepSled(run,.01,Math.abs(target-run.x)>.012?target-run.x:0);
 }
 stepSled(run,.01,0);
 assert.equal(completedSledReward(run),15);assert.equal(run.hits,0);
 const op={source:'sled',id:run.id,amount:completedSledReward(run)};
 const earned=applyOperation({id:'wallet',balance:40,revision:0},undefined,'earn',op);
 assert.equal(earned.balance,55);
 const replay=applyOperation(earned.next,earned.receipt,'earn',op);
 assert.equal(replay.duplicate,true);assert.equal(replay.balance,55);
}
const idle=newSledRun('idle');while(!idle.done)stepSled(idle,.05,0);
assert.ok(idle.hits>0);assert.ok(completedSledReward(idle)<=idle.coins);
console.log('25 seeded routes, steering/contact, no pre-completion reward, cap and duplicate receipt passed.');

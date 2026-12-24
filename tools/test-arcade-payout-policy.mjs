import assert from 'node:assert/strict';
import {ROUND_CAPS} from '../world/arcade-payout-policy.mjs';
import {previewAbcReward,calculateAbcReward,createAbcRewardSession} from '../world/abc-reward.js';
import {MODES as Catch,rewardBreakdown,maxReward,isFever as catchFever,createRound as createCatch,wordPool} from '../world/word-catch-engine.js';
import {MODES as Alchemist,alchemistReward,isFever as alchemistFever} from '../world/word-alchemist-engine.js';
import {MODES as Matching,matchingBreakdown,isFever as matchingFever} from '../world/word-matching-progress.js';
const expected={abc:{practice:5,normal:90,hard:124,hell:169},catch:{normal:338,hard:703,hell:1125},alchemist:{normal:439,hard:914,hell:1463},matching:{normal:338,hard:703,hell:1013}};
assert.deepEqual(ROUND_CAPS,expected);
const sum=(r,keys)=>keys.reduce((n,k)=>n+r[k],0);
function checked(r,keys,raw,oldCap,newCap,previous=0){
 assert.equal(sum(r,keys),Math.round(raw*newCap/oldCap));
 assert.equal(r.amount,Math.min(newCap,Math.round(raw*newCap/oldCap)));
 assert(r.amount>=previous);return r.amount;
}
let checks=0;
const ac={practice:5,normal:16,hard:22,hell:30},ab={practice:5,normal:10,hard:12,hell:15},at={practice:[],normal:[[5,1],[10,1],[20,1],[26,1]],hard:[[5,1],[10,1],[20,2],[26,2]],hell:[[5,1],[10,2],[20,3],[26,3]]},af={practice:0,normal:2,hard:4,hell:6};
const tier=(a,best)=>a.reduce((n,[v,c])=>n+(best>=v?c:0),0);
for(const mode of Object.keys(ac)){
 let previous=0;for(let i=0;i<=26;i++){const f=Math.min(14,i),r=previewAbcReward(mode,{hits:i,best:i,feverHits:f});previous=checked(r,['base','comboBonus','feverBonus'],Math.floor(i*ab[mode]/26)+tier(at[mode],i)+Math.floor(f*af[mode]/14),ac[mode],expected.abc[mode],previous);checks++;}
 assert.equal(previous,expected.abc[mode]);assert.equal(calculateAbcReward(mode,{hits:26,misses:0,wrong:0,best:26,feverHits:14}).amount,expected.abc[mode]);
}
for(const mode of ['normal','hard','hell']){
 const c=Catch[mode],a=Alchemist[mode],m=Matching[mode],cold={normal:60,hard:125,hell:200}[mode];
 let cp=0,ap=0,mp=0,cf=0,aff=0,mf=0;
 for(let i=0;i<=Math.max(100,c.count);i++){
  if(catchFever(i))cf++;if(alchemistFever(i))aff++;if(matchingFever(i))mf++;
  if(i<=c.count){cp=checked(rewardBreakdown(i,i,cf,c),['base','comboBonus','feverBonus'],Math.floor(i*c.coin)+tier(c.tiers,i)+cf*c.fever,cold,c.cap,cp);assert.equal(rewardBreakdown(i,i,cf,c,false).amount,0);}
  const aw=i*a.selectMax;ap=checked(alchemistReward({score:i,words:aw,best:i,feverHits:aff},mode),['base','completionBonus','comboBonus','feverBonus'],Math.floor(aw*a.coin)+i*a.completionBonus+tier(a.tiers,i)+aff*a.fever,a.oldCap,a.cap,ap);assert.equal(alchemistReward({score:i,words:aw,best:i,feverHits:aff},mode,false).amount,0);
  const pages=Math.floor(i/m.size);mp=checked(matchingBreakdown(mode,i,true,i,mf,pages),['base','pageBonus','comboBonus','feverBonus'],i*m.coin+pages*m.page+tier(m.tiers,i)+mf*m.coin,m.oldCap,m.cap,mp);assert.equal(matchingBreakdown(mode,i,false,i,mf,pages).amount,0);checks++;
 }
 assert.equal(cp,maxReward(c));assert.equal(cp,expected.catch[mode]);assert.equal(ap,expected.alchemist[mode]);assert.equal(mp,expected.matching[mode]);
 for(const reward of [rewardBreakdown(0,0,0,c),alchemistReward({score:0,words:0,best:0,feverHits:0},mode),matchingBreakdown(mode,0,true,0,0,0)])assert.equal(reward.amount,0);
}
let paid=0,calls=0;const wallet={settleAbc:async p=>{calls++;paid+=p.amount;return {ok:true,balance:paid};}};
const session=createAbcRewardSession({wallet,canAccess:()=>true,newId:()=>String(calls+1)});
let id=session.begin('hell');const score={hits:26,misses:0,wrong:0,best:26,feverHits:14};
const result=await Promise.all([session.finish(id,score),session.finish(id,score)]);assert.equal(result[0].amount,169);assert.equal(calls,1);assert.equal(paid,169);assert.equal((await session.finish(id,score)).amount,169);assert.equal(calls,1);session.reset();
id=session.begin('normal');const z=await session.finish(id,{hits:0,misses:26,wrong:0,best:0,feverHits:0});assert.equal(z.amount,0);assert.equal(paid,169);session.reset();id=session.begin('normal');session.reset();assert.equal((await session.finish(id,score)).ok,false);assert.equal(paid,169);
console.log('All 12 exact caps, unchanged practice, '+checks+' monotonic score/rounding scenarios, zero, abort, duplicate settlement verified.');
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../world/arcade-combo-reward.js',import.meta.url),'utf8');
const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const {isFever,rewardBreakdown}=await import(url);
assert.deepEqual(Array.from({length:26},(_,i)=>i+1).filter(isFever),[10,11,12,13,14,20,21,22,23,24]);
assert.deepEqual(rewardBreakdown(30,30,11,2),{base:60,comboBonus:15,feverBonus:22,amount:97});
assert.deepEqual(rewardBreakdown(30,12,6,1.5),{base:45,comboBonus:5,feverBonus:9,amount:59});
assert.equal(rewardBreakdown(20,20,6,2,false).amount,0);
assert.equal(rewardBreakdown(0,0,0,1).amount,0);
assert.equal(rewardBreakdown(100,100,46,1).comboBonus,70);
const abc=await readFile(new URL('../world/abc-reward.js',import.meta.url),'utf8');
const {calculateAbcReward}=await import('data:text/javascript;base64,'+Buffer.from(abc.replace('./arcade-combo-reward.js?v=1',url)).toString('base64'));
const low=calculateAbcReward('normal',{hits:15,misses:11,wrong:100,best:10,feverHits:1});
assert.equal(low.eligible,true);assert.equal(low.amount,7);
assert.equal(calculateAbcReward('normal',{hits:15,misses:11,wrong:0,best:10,feverHits:1}).amount,low.amount);
assert.equal(calculateAbcReward('normal',{hits:0,misses:26,wrong:0,best:0,feverHits:0}).amount,0);
for(const [mode,amount] of [['practice',5],['normal',16],['hard',22],['hell',30]])assert.equal(calculateAbcReward(mode,{hits:26,misses:0,wrong:0,best:26,feverHits:14}).amount,amount);
const {playBonusPlan}=await import('../world/game-play-bonus.js');
for(const game of ['drop-the-beat','word-catch','word-alchemist','word-matching']){assert.equal(playBonusPlan(8,game).amount,0);assert.equal(playBonusPlan(9,game).amount,game==='drop-the-beat'?20:100);assert.equal(playBonusPlan(19,game).amount,game==='drop-the-beat'?20:100);}
const rhythmSource=await readFile(new URL('../games/test/abc-rhythm.js',import.meta.url),'utf8');
const vm=await import('node:vm'),ctx={};vm.runInNewContext(rhythmSource,ctx);for(const mode of ['normal','hard','hell']){const clock=ctx.WithAbcRhythm.create({mode,letters:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',gaps:Array.from({length:26},(_,i)=>i*500),beatMs:500,lastBeats:1});clock.start(0);for(let i=0;i<26;i++)assert.equal(clock.press('ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i],1200+clock.times[i]).type,'hit');assert.equal(clock.stats().feverHits,14);clock.advance(1200+clock.finishAt);assert.equal(clock.state,'finished');assert.equal(clock.stats().hits,26);}

console.log('Combo/fever reward and accuracy independence passed');

const {previewAbcReward}=await import('data:text/javascript;base64,'+Buffer.from(abc).toString('base64'));
for(const mode of ['normal','hard','hell']){const clock=ctx.WithAbcRhythm.create({mode,letters:'ABC',gaps:[0,500,1000],beatMs:500,lastBeats:1});clock.start(0);assert.equal(clock.press('A',1200).judgment,'perfect');assert.equal(clock.press('B',1200+clock.times[1]+clock.windowMs*.8).judgment,'good');clock.advance(1200+clock.finishAt);assert.equal(clock.stats().perfect,1);assert.equal(clock.stats().good,1);assert.equal(clock.stats().misses,1);assert.equal(clock.stats().hits,2);}
for(const mode of ['practice','normal','hard','hell']){const score={hits:26,misses:0,wrong:0,best:26,feverHits:14};assert.equal(previewAbcReward(mode,score).amount,calculateAbcReward(mode,score).amount);assert.equal(previewAbcReward(mode,{hits:0,best:0,feverHits:0}).amount,0);assert.equal(previewAbcReward(mode,{hits:27,best:27,feverHits:0}),null);}
console.log('Rhythm timing grades and authoritative coin preview verified');

const {achievement,feverNext}=ctx.WithAbcRhythm;
assert.equal(achievement({hits:26,misses:0,wrong:0,best:26,perfect:26}),'all-perfect');
assert.equal(achievement({hits:26,misses:0,wrong:0,best:26,perfect:25}),'full-combo');
assert.equal(achievement({hits:26,misses:0,wrong:1,best:26,perfect:26}),null);
assert.equal(achievement({hits:25,misses:1,wrong:0,best:25,perfect:25}),null);
for(const [combo,expected] of [[3,false],[4,true],[5,true],[6,true],[7,false],[9,true]])assert.equal(feverNext({state:'running',combo,resolved:combo}),expected);
assert.equal(feverNext({state:'finished',combo:26,resolved:26}),false);assert.equal(feverNext({state:'paused',combo:4,resolved:4}),false);
console.log('Full combo, all perfect, fever visual boundaries verified');

const {createLearningStore}=await import('../world/abc-learning.js');const mem=new Map(),storage=()=>({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)});const prod=createLearningStore({storage,publicRelease:true}),admin=createLearningStore({storage});const lc=ctx.WithAbcRhythm.create({mode:'normal',letters:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',gaps:Array.from({length:26},(_,i)=>i*500),beatMs:500,lastBeats:1});lc.start(0);lc.press('X',1200);lc.press('A',1200);for(let j=2;j<26;j++)lc.press('ABCDEFGHIJKLMNOPQRSTUVWXYZ'[j],1200+lc.times[j]);lc.advance(1200+lc.finishAt);assert.equal(lc.learning()[0].wrong,1);assert.equal(lc.learning()[1].kind,'miss');assert(prod.save('r1','normal',lc.learning()));assert(prod.save('r1','normal',lc.learning()));assert.equal(prod.rows('normal')[0].hit,1);assert.equal(prod.rows('normal')[0].accuracy,50);assert(prod.rows('normal')[1].weak);assert.equal(admin.rows('normal')[0].total,0);assert.equal(prod.rows('hard')[0].total,0);assert(!prod.save('bad','normal',lc.learning().slice(1)));console.log('Per-key mastery, mode isolation, environment isolation and deduplicated saves verified');

const {normalizeGamePerformance,growthGameResult,growthResults}=await import('../world/arcade-growth-result.mjs');
assert.deepEqual(normalizeGamePerformance({correct:5,attempted:10}),{correct:5,attempted:10,accuracy:50});assert.equal(normalizeGamePerformance({correct:0,attempted:26}),null);assert.equal(normalizeGamePerformance({correct:8,attempted:7}),null);
const growthReceipt={id:'game-play-v1:word-catch:round1',kind:'game-play',game:'word-catch',mode:'normal',createdAt:100,performance:{correct:5,attempted:10}};
assert.equal(growthGameResult(growthReceipt).qualifiesDaily,true);assert.equal(growthGameResult({...growthReceipt,performance:{correct:9,attempted:100}}).qualifiesDaily,false);assert.equal(growthGameResult({...growthReceipt,performance:{correct:99,attempted:1000}}).qualifiesDaily,false);assert.equal(growthGameResult({...growthReceipt,performance:{correct:1,attempted:10}}).qualifiesDaily,true);assert.equal(growthGameResult({...growthReceipt,mode:'practice'}),null);assert.equal(growthGameResult({...growthReceipt,performance:undefined}),null);assert.equal(growthResults([growthReceipt],{since:100,until:101}).length,1);assert.equal(growthResults([growthReceipt],{since:0,until:100}).length,0);
console.log('Growth receipt contract and exact 10 percent qualification verified');

const {arcadeExp,createArcadeExperience}=await import('../world/arcade-experience.mjs');
const event={...growthGameResult(growthReceipt),correct:10,attempted:12};assert.equal(arcadeExp(event),30);assert.equal(arcadeExp({...event,mode:'hard'}),40);assert.equal(arcadeExp({...event,mode:'hell'}),50);for(const [game,mode,correct,expected] of [['word-alchemist','hell',7,84],['word-matching','hard',18,54],['drop-the-beat','normal',26,7],['drop-the-beat','hard',26,13],['drop-the-beat','hell',26,18]])assert.equal(arcadeExp({...event,game,mode,id:'game-play-v1:'+game+':r',correct,attempted:correct}),expected);assert.equal(arcadeExp({...event,mode:'practice'}),0);assert.equal(arcadeExp({...event,actor:'clone'}),0);
const xpMem=new Map(),xpStorage=()=>({getItem:k=>xpMem.get(k)??null,setItem:(k,v)=>xpMem.set(k,v)}),xp=createArcadeExperience({storage:xpStorage,locks:null}),xpAdmin=createArcadeExperience({storage:xpStorage,admin:true,locks:null});assert.equal(await xp.award(event),30);assert.equal(await xp.award(event),0);assert.equal(xp.read().totalExp,30);assert.equal(xpAdmin.read().totalExp,0);assert.equal(await xpAdmin.award(event),30);assert.equal(xp.read().totalExp,30);
console.log('Approved arcade experience rates, rounding, receipt idempotency and environment isolation verified');

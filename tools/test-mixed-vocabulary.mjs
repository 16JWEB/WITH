import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MODES,wordPool,createRound,MIX_COUNTS,mixedSchedule} from '../world/word-catch-engine.js';
import {preparePool,createMatching,ambiguous,MIX_PAGE_COUNTS} from '../world/word-matching-engine.js';
const levels=['elementary','middle','high'],data=levels.map(k=>JSON.parse(fs.readFileSync(new URL('../data/jini-vocabulary/'+k+'.json',import.meta.url),'utf8')));
const cp=data.flatMap((d,j)=>wordPool(d,levels[j])),mp=data.flatMap((d,j)=>preparePool(d,levels[j]));
const count=words=>levels.map(k=>words.filter(w=>w.level===k).length);
for(let seed=1;seed<=12;seed++){let x=seed;const random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
 for(const mode of Object.keys(MODES)){const spawned=[],r=createRound({mode,pool:cp,random,mixed:true,onEvent:e=>{if(e.kind==='appeared')spawned.push(e.word);}});
 for(let t=0;t<=63&&!r.state.done;t+=.1){r.advance(t);for(const a of [...r.state.active])assert(r.type(a.word.answer));}
 assert.deepEqual(count(spawned),MIX_COUNTS[mode]);assert.equal(new Set(spawned.map(w=>w.answer)).size,spawned.length);assert.equal(r.reward(),{normal:338,hard:703,hell:1125}[mode]);}
 for(const size of [4,6,8]){const r=createMatching({pool:mp,size,random,mixed:true}),words=[];for(let page=0;page<5;page++){const b=r.board;assert.deepEqual(count(b.words),MIX_PAGE_COUNTS[size][page]);for(let j=0;j<b.words.length;j++)for(let k=j+1;k<b.words.length;k++)assert(!ambiguous(b.words[j],b.words[k]));words.push(...b.words);for(const w of b.words)assert(r.match(w.id,w.id).ok);assert(r.next());}assert.equal(new Set(words.map(w=>w.en)).size,words.length);assert.equal(r.state.score,size*5);assert.equal(r.state.pages,5);}
}
console.log('Real JINI data: all 3 catch mixes and all 3 matching five-page mixes verified over 12 seeds, no duplicate or ambiguous pairs; catch rewards match approved max');

import {matchingBreakdown,rewardFor,isFever,accuracy} from '../world/word-matching-progress.js';
assert.deepEqual(Array.from({length:15},(_,i)=>i+1).filter(isFever),[5,6,7,10,11,12,15]);
for(const [mode,size,n,expected,cap] of [['normal',4,12,237,338],['hard',6,18,546,703],['hell',8,24,990,1013]]){
 const r=createMatching({pool:mp,size,mixed:true});for(let page=0;page<3;page++){for(const word of r.board.words)assert(r.match(word.id,word.id).ok);if(page<2)assert(r.next());}
 const s=r.state;assert.equal(s.score,n);assert.equal(s.pages,3);assert.equal(rewardFor(mode,s.score,true,s.best,s.feverHits,s.pages),expected);assert.equal(rewardFor(mode,s.score,false,s.best,s.feverHits,s.pages),0);assert.equal(rewardFor(mode,100,true,100,58),cap);
 assert.equal(matchingBreakdown(mode,size-1,true,size-1,0,0).pageBonus,0);
 assert.equal(matchingBreakdown(mode,size*2,true,size,0,2).comboBonus,{normal:17,hard:29,hell:45}[mode]);}
assert.equal(accuracy(8,2),.8);assert.equal(accuracy(0,0),0);assert.equal(rewardFor('normal',0,true,0,0,0),0);
console.log('Matching page rewards, streak bonuses, fever, caps, accuracy and abort verified');

// Verify fever boundaries used by the visual effects correspond to earned rewards.
const fxRound=createMatching({pool:mp,size:8,mixed:true,random:()=>.42});
for(let n=1;n<=7;n++){const word=fxRound.board.words.find(w=>!fxRound.board.matched.has(w.id));assert(fxRound.match(word.id,word.id).ok);assert.equal(fxRound.state.feverHits,n<5?0:n-4);}
const lastWord=fxRound.board.words.find(w=>!fxRound.board.matched.has(w.id));assert(fxRound.match(lastWord.id,lastWord.id).complete);assert.equal(fxRound.state.feverHits,3);assert(fxRound.next());const [first,second]=fxRound.board.words;assert.equal(fxRound.match(first.id,second.id).ok,false);assert.equal(fxRound.state.combo,0);assert.equal(isFever(fxRound.state.combo+1),false);
console.log('Matching fever visual boundary and wrong-answer reset verified');

import {contextualWord,SENSE_RATE} from '../world/word-matching-engine.js';
import {matchingMastery,reviewLearning,updateLearning} from '../world/word-matching-progress.js';
const poly=mp.find(w=>w.alternatives?.length);assert(poly);assert.equal(contextualWord(poly,0,()=>0),poly);const alt=contextualWord(poly,1,()=>0);assert.equal(alt.id,poly.id);assert(alt.contextual&&alt.example&&alt.meaning!==poly.meaning);
for(const size of [4,6,8]){let altCount=0;const r=createMatching({pool:mp,size,mixed:true,contextual:true,random:()=>.01});for(let page=0;page<8;page++){const b=r.board;for(let j=0;j<b.words.length;j++){const word=b.words[j];if(word.contextual){altCount++;assert(word.example);assert(word.alternatives.some(a=>a.meaning===word.meaning));}for(let k=j+1;k<b.words.length;k++)assert(!ambiguous(word,b.words[k]));assert(r.match(word.id,word.id).ok);}assert(r.next());}if(size===4)assert.equal(altCount,0);}
let learning=updateLearning(null,poly,'wrong',1);assert(matchingMastery(learning).weak);learning=reviewLearning(learning,poly,'known',2);learning=reviewLearning(learning,poly,'known',3);assert(!matchingMastery(learning).weak);assert.equal(learning.wrong,1);assert.equal(learning.correct,0);learning=updateLearning(learning,alt,'correct',4);assert.equal(learning.reviewStreak,2);assert.equal(learning.correct,1);assert(matchingMastery(reviewLearning(learning,poly,'missed',5)).weak);
console.log('Contextual senses, ambiguity, stable word IDs and non-reward review mastery verified');

// Run: node tools/test-word-catch.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../world/word-catch-engine.js',import.meta.url),'utf8');
const helper=await readFile(new URL('../world/arcade-combo-reward.js',import.meta.url),'utf8');
const helperUrl='data:text/javascript;base64,'+Buffer.from(helper).toString('base64');
const {MODES,wordPool,createRound,updateRecord,reviewRecord,wordMastery,selectWord}=await import('data:text/javascript;base64,'+Buffer.from(source.replace('./arcade-combo-reward.js?v=1',helperUrl)).toString('base64'));
const pool=wordPool(Array.from({length:50},(_,i)=>({word:'word'+String(i).padStart(2,'0'),meaning:'단어'})),'elementary');
for(const [mode,m] of Object.entries(MODES)){
 const history={},events=[],round=createRound({mode,pool,history,random:()=>.31,onEvent:event=>{events.push(event);history[event.word.id]=updateRecord(history[event.word.id],event);}});
 for(let t=0;t<=63&&!round.state.done;t+=.1){round.advance(t);for(const c of [...round.state.active])assert.ok(round.type(c.word.word.toUpperCase()));}
 assert.equal(round.state.reason,'clear');assert.equal(round.state.caught,m.count);assert.equal(round.state.missed,0);assert.equal(round.state.feverHits, m.count/2-4);assert.equal(round.reward(),Math.floor(m.count*m.coin)+(m.count===20?10:15)+Math.floor(round.state.feverHits*m.coin));
 assert.equal(events.filter(e=>e.kind==='caught').length,m.count);assert.equal(round.state.newWords+round.state.repeat,m.count);
 const miss=createRound({mode,pool,random:()=>.31});miss.advance(63);assert.equal(miss.state.reason,'gameover');assert.equal(miss.state.life,0);assert.equal(miss.state.missed,m.life);assert.equal(miss.reward(),0);
 const abort=createRound({mode,pool});abort.advance(0);abort.type(abort.state.active[0].word.word);abort.abort();assert.equal(abort.reward(),0);assert.equal(abort.state.caught,1);
}
const w=pool[0],old={id:w.id,appeared:5,caught:2,missed:3,cancelled:0,clean:2,totalMs:1000,bestMs:400};
assert.equal(wordMastery(old).weak,true);const once=reviewRecord(old,w,'known'),twice=reviewRecord(once,w,'known');assert.equal(wordMastery(twice).weak,false);assert.equal(wordMastery(reviewRecord(twice,w,'missed')).weak,true);for(const k of Object.keys(old))assert.equal(twice[k],old[k]);
assert.equal(selectWord([w], [{word:w}],{}),null);
const round=createRound({mode:'normal',pool});round.advance(NaN);assert.equal(round.state.elapsed,0);round.advance(0);assert.equal(round.type('not a word'),null);assert.equal(round.state.caught,0);
console.log('WORD CATCH round, reward, review and record assertions passed');

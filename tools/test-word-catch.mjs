// Run: node tools/test-word-catch.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../world/word-catch-engine.js',import.meta.url),'utf8');
const {MODES,wordPool,createRound,updateRecord,reviewRecord,wordMastery,selectWord,isFever,maxReward,lifetime}=await import('../world/word-catch-engine.js');
const pool=wordPool(Array.from({length:50},(_,i)=>({word:'word'+String(i).padStart(2,'0'),meaning:'단어'})),'elementary');
for(const [mode,m] of Object.entries(MODES)){
 const history={},events=[],round=createRound({mode,pool,history,random:()=>.31,onEvent:event=>{events.push(event);history[event.word.id]=updateRecord(history[event.word.id],event);}});
 for(let t=0;t<=63&&!round.state.done;t+=.1){round.advance(t);for(const c of [...round.state.active])assert.ok(round.type(c.word.word.toUpperCase()));}
 assert.equal(round.state.reason,'clear');assert.equal(round.state.caught,m.count);assert.equal(round.state.missed,0);assert.equal(round.state.feverHits,{normal:6,hard:9,hell:13}[mode]);assert.equal(round.reward(),{normal:338,hard:703,hell:1125}[mode]);assert.equal(round.reward(),maxReward(m));const b=round.breakdown(),old={normal:60,hard:125,hell:200}[mode],base=Math.floor(m.count*m.coin),combo={normal:30,hard:62,hell:85}[mode];assert.equal(b.base,Math.round(base*m.cap/old));assert.equal(b.comboBonus,Math.round((base+combo)*m.cap/old)-b.base);assert.equal(b.base+b.comboBonus+b.feverBonus,b.amount);
 assert.equal(events.filter(e=>e.kind==='caught').length,m.count);assert.equal(round.state.newWords+round.state.repeat,m.count);
 const miss=createRound({mode,pool,random:()=>.31});miss.advance(63);assert.equal(miss.state.reason,'gameover');assert.equal(miss.state.life,0);assert.equal(miss.state.missed,m.life);assert.equal(miss.reward(),0);
 const abort=createRound({mode,pool});abort.advance(0);abort.type(abort.state.active[0].word.word);abort.abort();assert.equal(abort.reward(),0);assert.equal(abort.state.caught,1);
}
const w=pool[0],old={id:w.id,appeared:5,caught:2,missed:3,cancelled:0,clean:2,totalMs:1000,bestMs:400};
assert.equal(wordMastery(old).weak,true);const once=reviewRecord(old,w,'known'),twice=reviewRecord(once,w,'known');assert.equal(wordMastery(twice).weak,false);assert.equal(wordMastery(reviewRecord(twice,w,'missed')).weak,true);for(const k of Object.keys(old))assert.equal(twice[k],old[k]);
assert.equal(selectWord([w], [{word:w}],{}),null);
const round=createRound({mode:'normal',pool});round.advance(NaN);assert.equal(round.state.elapsed,0);round.advance(0);assert.equal(round.type('not a word'),null);assert.equal(round.state.caught,0);
console.log('WORD CATCH round, reward, review and record assertions passed');

assert.equal(isFever(4),false);assert.equal(isFever(5),true);assert.equal(isFever(7),true);assert.equal(isFever(8),false);
const grace=createRound({mode:'normal',pool});grace.advance(0);grace.type(grace.state.active[0].word.word);grace.wrong('');grace.advance(.5);grace.corrected();grace.advance(1.1);assert.equal(grace.state.combo,1);grace.wrong('');grace.advance(2.2);assert.equal(grace.state.combo,0);
const commit=createRound({mode:'normal',pool});commit.advance(0);commit.type(commit.state.active[0].word.word);commit.wrong('');commit.commitWrong();assert.equal(commit.state.combo,0);
assert.equal(lifetime(MODES.normal,{answer:'a'.repeat(30)}),21);
const long=createRound({mode:'hell',pool:wordPool([{word:'abcdefghijklmnopqrstuvwxyz',meaning:'단어'}],'elementary')});long.advance(0);assert.equal(long.state.active[0].deadline,14);
console.log('WORD CATCH balance and typo grace assertions passed');

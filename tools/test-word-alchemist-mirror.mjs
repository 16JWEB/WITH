import assert from 'node:assert/strict';
import fs from 'node:fs';
import {QUESTIONS,MODES,tokenize,createRound,createPuzzle} from '../world/word-alchemist-engine.js';
import {buildMirrorPool} from '../world/word-alchemist-mirror.js';
const lists=['elementary','middle','high'].map(x=>JSON.parse(fs.readFileSync(new URL('../data/jini-vocabulary/'+x+'.json',import.meta.url),'utf8')));
const {pool,stats}=buildMirrorPool(lists);
assert(pool.length>QUESTIONS.length);assert.equal(new Set(pool.map(q=>q.id)).size,pool.length);assert(QUESTIONS.every(q=>pool.some(x=>x.id===q.id)));
const solve=c=>{const words=tokenize(c.q.en),ids=[];for(const index of c.positions){const t=c.tiles.find(t=>t.word.toLowerCase()===words[index]&&!ids.includes(t.id));assert(t);ids.push(t.id);}return ids;};
let checks=0;
for(const mode of Object.keys(MODES)){
 const round=createRound(mode,()=>.42,pool),seen=new Set();
 while(round.current){const c=round.current,words=tokenize(c.q.en),n=words.length;assert.equal(c.needed,Math.min(n,MODES[mode].selectMax));assert.equal(c.slots.length,n);assert.equal(c.slots.filter(w=>w===null).length,c.needed);assert.equal(c.tiles.length,c.needed+MODES[mode].extra);assert.equal(new Set(c.tiles.map(t=>t.id)).size,c.tiles.length);
 for(let j=0;j<n;j++)if(c.slots[j]!==null)assert.equal(c.slots[j].toLowerCase(),words[j]);
 assert(!seen.has(c.q.id));seen.add(c.q.id);assert(round.submit(solve(c)).ok);checks++;}
 assert.equal(seen.size,pool.length);assert.equal(round.state.score,pool.length);assert.equal(round.reward(),round.breakdown().amount);assert.equal(round.breakdown().base,Math.floor(round.state.score*MODES[mode].coin));assert.equal(round.breakdown().feverBonus,Math.floor(round.state.feverHits*MODES[mode].coin));assert.equal(round.reward(true),0);
}
const short=QUESTIONS.find(q=>tokenize(q.en).length===3),long=QUESTIONS.find(q=>tokenize(q.en).length===10);
for(const q of [short,long])for(const mode of Object.keys(MODES)){const r=createRound(mode,()=>.42,[q]),ids=solve(r.current);assert.equal(r.submit(ids.slice(1)).valid,false);assert(r.submit(ids).ok);assert(r.state.done);}
const repeated={id:'repeat',en:'I know that that is true.',ko:'나는 그것이 사실임을 안다.',answers:['I know that that is true.'],headword:'know',extra:[]};
for(const mode of Object.keys(MODES)){const r=createRound(mode,()=>.42,[repeated]);assert(r.submit(solve(r.current)).ok);}
const wrong=createRound('hell',()=>.42,[short]);const ids=solve(wrong.current),decoy=wrong.current.tiles.find(t=>!ids.includes(t.id));assert.equal(wrong.submit([decoy.id,...ids.slice(1)]).ok,false);assert.equal(wrong.state.wrong,1);assert(wrong.skip());assert.equal(wrong.reward(),0);
const alternate=QUESTIONS.find(q=>q.answers.length>1);const r=createRound('hard',()=>.42,[alternate]);if(r.current.needed===tokenize(alternate.en).length){const ids=[];for(const w of tokenize(alternate.answers[1]))ids.push(r.current.tiles.find(t=>t.word.toLowerCase()===w&&!ids.includes(t.id)).id);assert(r.submit(ids).ok);}
console.log('All-mode full pool, partial slots, duplicate words, distractors, alternatives and unchanged rewards:',stats,checks);

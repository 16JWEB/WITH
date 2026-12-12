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
 assert.deepEqual(count(spawned),MIX_COUNTS[mode]);assert.equal(new Set(spawned.map(w=>w.answer)).size,spawned.length);assert.equal(r.reward(),{normal:60,hard:125,hell:200}[mode]);}
 for(const size of [4,6,8]){const r=createMatching({pool:mp,size,random,mixed:true}),words=[];for(let page=0;page<5;page++){const b=r.board;assert.deepEqual(count(b.words),MIX_PAGE_COUNTS[size][page]);for(let j=0;j<b.words.length;j++)for(let k=j+1;k<b.words.length;k++)assert(!ambiguous(b.words[j],b.words[k]));words.push(...b.words);for(const w of b.words)assert(r.match(w.id,w.id).ok);assert(r.next());}assert.equal(new Set(words.map(w=>w.en)).size,words.length);assert.equal(r.state.score,size*5);assert.equal(r.state.pages,5);}
}
console.log('Real JINI data: all 3 catch mixes and all 3 matching five-page mixes verified over 12 seeds, no duplicate or ambiguous pairs; catch rewards unchanged');

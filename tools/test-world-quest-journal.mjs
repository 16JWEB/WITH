import assert from 'node:assert/strict';
import {worldQuestEntries} from '../world/world-map.mjs';
import {SANTA_GAMES,createDiscipleQuest} from '../world/santa-polymorph.mjs';
const rows=(portal,poly,counts,giftOwned=false)=>worldQuestEntries({portal,poly,counts,games:SANTA_GAMES,giftOwned});
let q=rows('none','none',null);assert(q.every(r=>r.state==='new'));
q=rows('received','none',null);assert.equal(q[0].state,'active');
q=rows('learned','accepted',[11,3,5,2],true);assert.deepEqual(q.map(r=>r.state),['done','done','active','new']);assert.deepEqual(q[2].steps.map(s=>s.value),[3,3,3,2]);assert.equal(q[2].ready,false);
q=rows('learned','accepted',[3,3,3,3]);assert.equal(q[2].ready,true);assert.equal(q[2].steps.every(s=>s.max===3),true);assert.equal(rows('learned','accepted',[5,5,5,5])[2].ready,true);assert.equal(q[2].state,'active');
q=rows('learned','received',null);assert.equal(q[2].state,'active');assert.match(q[2].detail,/인벤토리/);
q=rows('learned','learned',null);assert.equal(q[2].state,'done');assert.equal(q[3].state,'new');assert.equal(q[3].ready,false);assert.match(q[3].detail,/산타에게 퀘스트 수령/);assert.equal(worldQuestEntries({poly:'learned',disciple:'active'})[3].state,'active');assert.equal(worldQuestEntries({poly:'learned',disciple:'done'})[3].state,'done');assert.equal(worldQuestEntries({poly:'received',disciple:'done'})[3].state,'new');
q=rows('learned','accepted',null);assert.equal(q[2].steps,null);assert.equal(q[2].ready,false);
console.log('World quest journal: saved states, live counters, reward pending, and planned quest labels passed');

function checks(assert){
 let poly='none',allow=true,broken=false;const values=new Map(),storage=()=>({getItem:k=>{if(broken)throw Error();return values.get(k)??null;},setItem:(k,v)=>{if(broken)throw Error();values.set(k,v);}});
 const q=admin=>createDiscipleQuest({santaQuest:{key:admin?'admin':'public',get state(){return poly;}},canAccess:()=>allow,storage});
 const p=q(false);assert(p.state==='new');assert(!p.accept()&&!p.meet().ok);poly='received';assert(p.state==='new');poly='learned';assert(p.state==='available');assert(!p.meet().ok);assert(q(true).state==='available');assert(p.accept());assert(p.state==='active');assert(!p.accept());assert(q(false).state==='active');assert(p.meet().first);assert(p.state==='done');assert(q(false).state==='done');assert(!p.meet().first);assert(q(true).state==='available');allow=false;assert(p.state===null&&!p.accept()&&!p.meet().ok);allow=true;broken=true;assert(q(true).state===null&&!q(true).accept()&&!q(true).meet().ok);broken=false;assert(q(true).state==='available');values.set('admin.disciple.v1','met');assert(q(true).state==='done');assert(!q(true).accept());
}
checks(v=>assert.ok(v));
console.log('Disciple quest acceptance and persistence passed');

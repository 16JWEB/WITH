import {ROUND_CAPS,scaleParts,scaledRate} from './arcade-payout-policy.mjs?v=arcade-payout-20261224';
// WORD CATCH: deterministic round rules, data normalization and per-word history.
const modeConfig=(label,count,life,fall,coin,fever,tiers,cap)=>Object.freeze({label,count,life,fall,coin,fever,cap,tiers:Object.freeze(tiers.map(Object.freeze))});
export const MODES=Object.freeze({normal:modeConfig('노말',12,7,16,1,3,[[3,4],[6,6],[9,8],[12,12]],ROUND_CAPS.catch.normal),hard:modeConfig('하드',18,6,12,1.5,4,[[5,8],[9,12],[14,18],[18,24]],ROUND_CAPS.catch.hard),hell:modeConfig('헬',25,5,9,2,5,[[7,10],[13,16],[19,24],[25,35]],ROUND_CAPS.catch.hell)});
export const isFever=combo=>Number.isSafeInteger(combo)&&combo>=5&&combo%5<3;
const oldMaxReward=m=>Math.floor(m.count*m.coin)+m.tiers.reduce((n,[,coins])=>n+coins,0)+Array.from({length:m.count},(_,i)=>i+1).filter(isFever).length*m.fever;
export const maxReward=m=>m.cap;
export const rewardRate=(n,m)=>scaledRate(n,oldMaxReward(m),m.cap);
export function rewardBreakdown(score,best,feverHits,m,completed=true){
 if(!completed)return {base:0,comboBonus:0,feverBonus:0,amount:0};
 const base=Math.floor(score*m.coin),comboBonus=m.tiers.reduce((n,[threshold,coins])=>best>=threshold?n+coins:n,0),feverBonus=feverHits*m.fever;
 const {raw,...scaled}=scaleParts({base,comboBonus,feverBonus},oldMaxReward(m),m.cap);return scaled;
}
export const LEVELS=Object.freeze({elementary:'초등',middle:'중등',high:'고등'});
export const normalize=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
export function wordPool(rows,level){return rows.map(r=>({id:level+':'+normalize(r.word),word:r.word,answer:normalize(r.word),meaning:r.meaning,level,ipa:r.ipa||'',partOfSpeech:r.partOfSpeech||''})).filter(r=>r.answer&&typeof r.meaning==='string'&&r.meaning.trim());}
export function lifetime(mode,word){return mode.fall+Math.min(5,Math.max(0,(word.answer.length-7)*.35));}
export function selectWord(pool,active,history,random=Math.random){
 const available=pool.filter(w=>!active.some(a=>a.word.answer.startsWith(w.answer)||w.answer.startsWith(a.word.answer)));if(!available.length)return null;
 const weights=available.map(w=>{const h=history[w.id];return wordMastery(h).weak?3:!h?.appeared?2:1;});
 let n=random()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<available.length;i++){n-=weights[i];if(n<0)return available[i];}return available.at(-1);
}
export const MIX_COUNTS=Object.freeze({normal:Object.freeze([6,4,2]),hard:Object.freeze([5,7,6]),hell:Object.freeze([4,9,12])});
export function mixedSchedule(mode,random=Math.random){const levels=Object.keys(LEVELS),a=MIX_COUNTS[mode].flatMap((n,i)=>Array(n).fill(levels[i]));for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function createRound({mode,pool,history={},random=Math.random,onEvent=()=>{},mixed=false}){
 const m=MODES[mode];if(!m||!pool.length)throw Error('Invalid round');
 const state={mode,elapsed:0,life:m.life,spawned:0,caught:0,missed:0,wrong:0,combo:0,best:0,feverHits:0,active:[],done:false,reason:null,newWords:0,repeat:0,results:[]};
 // All regular words get full fall time within 60s; preserve the existing 3s round-end grace.
 const interval=(60-m.fall)/(m.count-1);
 let wrongAt=null;const schedule=mixed?mixedSchedule(mode,random):null,used=new Set();
 function expireWrong(at){if(wrongAt!==null&&at-wrongAt>=1){state.combo=0;wrongAt=null;}}
 function corrected(){expireWrong(state.elapsed);wrongAt=null;}
 function commitWrong(){if(wrongAt!==null){state.combo=0;wrongAt=null;}}
 const known=new Set(Object.keys(history).filter(id=>history[id]?.caught>0));
 const emit=(kind,card,extra={})=>onEvent({kind,word:card.word,seq:card.seq,...extra});
 function finish(reason){if(state.done)return;state.done=true;state.reason=reason;for(const c of state.active)emit('cancelled',c);state.active=[];}
 function advance(to){
  if(state.done||!Number.isFinite(to))return;to=Math.max(state.elapsed,Math.min(63,to));expireWrong(to);
  while(!state.done){
   const spawnAt=state.spawned<m.count?state.spawned*interval:Infinity;
   const expireAt=Math.min(...state.active.map(c=>c.deadline),Infinity);
   const next=Math.min(spawnAt,expireAt);if(!Number.isFinite(next)||next>to+1e-8)break;state.elapsed=next;
   // Expire before spawning at the same instant; never charge more than remaining lives.
   if(expireAt<=spawnAt){const c=state.active.find(a=>a.deadline===expireAt);state.active=state.active.filter(a=>a!==c);state.missed++;state.combo=0;wrongAt=null;state.life--;state.results.push({word:c.word,kind:'missed'});emit('missed',c);if(state.life<=0){finish('gameover');break;}}
   else{const remaining=mixed?pool.filter(w=>!used.has(w.answer)):pool,target=schedule?.[state.spawned];const word=(target?selectWord(remaining.filter(w=>w.level===target),state.active,history,random):null)||selectWord(remaining,state.active,history,random)||selectWord(pool,state.active,history,random);if(!word){finish('empty');break;}used.add(word.answer);const card={seq:++state.spawned,word,created:next,deadline:Math.min(63,next+lifetime(m,word)),wrong:0};state.active.push(card);emit('appeared',card);}
   if(state.spawned===m.count&&!state.active.length){finish('clear');break;}
  }
  if(!state.done)state.elapsed=to;
  if(!state.done&&state.elapsed>=63)finish('clear');
 }
 function type(value){
  if(state.done)return null;const answer=normalize(value);if(!answer)return null;
  const card=state.active.find(c=>c.word.answer===answer);if(!card)return null;
  corrected();state.active=state.active.filter(c=>c!==card);state.caught++;state.combo++;state.best=Math.max(state.best,state.combo);if(isFever(state.combo))state.feverHits++;
  const fresh=!known.has(card.word.id);known.add(card.word.id);if(fresh)state.newWords++;else state.repeat++;
  const ms=Math.round((state.elapsed-card.created)*1000);state.results.push({word:card.word,kind:'caught',ms});emit('caught',card,{ms,clean:!card.wrong,fresh});
  if(state.spawned===m.count&&!state.active.length)finish('clear');return card;
 }
 function wrong(prefix){if(state.done)return;state.wrong++;expireWrong(state.elapsed);if(wrongAt===null)wrongAt=state.elapsed;const c=state.active.find(a=>a.word.answer.startsWith(normalize(prefix)));if(c)c.wrong++;}
 const breakdown=(preview=false)=>rewardBreakdown(state.caught,state.best,state.feverHits,m,preview||state.reason==='clear'||state.reason==='gameover');
 return {state,advance,type,wrong,corrected,commitWrong,abort:()=>finish('abort'),breakdown,reward:()=>breakdown().amount};
}
export function updateRecord(old,event){
 const r=old?{...old}:{id:event.word.id,appeared:0,caught:0,missed:0,cancelled:0,clean:0,totalMs:0,bestMs:null};
 if(event.kind==='appeared')r.appeared++;else if(event.kind==='caught'){r.caught++;r.clean+=event.clean?1:0;r.totalMs+=event.ms;r.bestMs=r.bestMs===null?event.ms:Math.min(r.bestMs,event.ms);}else if(event.kind==='missed')r.missed++;else if(event.kind==='cancelled')r.cancelled++;
 return r;
}
// Review ratings are separate from game appearances, catches, misses and coin rewards.
export function reviewRecord(old,word,rating){
 if(!word?.id||(rating!=='known'&&rating!=='missed'))throw Error('Invalid review rating');
 const r=old?{...old}:{id:word.id,appeared:0,caught:0,missed:0,cancelled:0,clean:0,totalMs:0,bestMs:null};
 r.reviewKnown=(r.reviewKnown||0)+(rating==='known'?1:0);
 r.reviewMissed=(r.reviewMissed||0)+(rating==='missed'?1:0);
 r.reviewStreak=rating==='known'?(r.reviewStreak||0)+1:0;
 r.reviewLast=rating;r.reviewAt=Date.now();return r;
}
export function wordMastery(record){
 const r=record||{},caught=r.caught||0,missed=r.missed||0,streak=r.reviewStreak||0;
 const n=caught+missed,rate=n?caught/n:0;
 const weak=r.reviewLast==='missed'||(missed>0&&rate<.8&&streak<2);
 if(weak)return {label:'복습 필요',rank:1,weak:true};
 if((caught>=5&&rate>=.85)||streak>=3)return {label:'숙련',rank:4,weak:false};
 if((caught>=2&&rate>=.7)||streak>=2)return {label:'익숙함',rank:3,weak:false};
 if(n||r.reviewKnown||r.reviewMissed)return {label:'학습 중',rank:2,weak:false};
 return {label:'미학습',rank:0,weak:false};
}
export function createWordHistory({idb=globalThis.indexedDB,canAccess=()=>false,publicRelease=false}={}){
 let dbPromise=null;
 function db(){if(!canAccess())return Promise.reject(Error('denied'));if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=idb.open(publicRelease?'WITH.world.word-catch.v1':'WITH.admin.word-catch.v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('words',{keyPath:'id'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('blocked'));}).catch(e=>{dbPromise=null;throw e;});return dbPromise;}
 async function read(){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('words'),q=t.objectStore('words').getAll();q.onsuccess=()=>resolve(Object.fromEntries(q.result.map(r=>[r.id,r])));q.onerror=()=>reject(q.error);});}
 async function record(event){const d=await db();if(!canAccess())throw Error('denied');return new Promise((resolve,reject)=>{const t=d.transaction('words','readwrite'),s=t.objectStore('words'),q=s.get(event.word.id);q.onsuccess=()=>s.put(updateRecord(q.result,event));t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('storage'));t.onerror=()=>{};});}
 async function review(word,rating){
  const d=await db();if(!canAccess())throw Error('denied');
  return new Promise((resolve,reject)=>{
   const t=d.transaction('words','readwrite'),s=t.objectStore('words'),q=s.get(word.id);let next;
   q.onsuccess=()=>{try{next=reviewRecord(q.result,word,rating);s.put(next);}catch(error){t.abort();reject(error);}};
   t.oncomplete=()=>resolve(next);t.onabort=()=>reject(t.error||Error('storage'));t.onerror=()=>{};
  });
 }
 return {read,record,review};
}

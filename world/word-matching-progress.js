// Separate admin-only learning history; no mutation of JINI or other game stores.
export const MODES=Object.freeze({normal:Object.freeze({size:4,coin:1}),hard:Object.freeze({size:6,coin:2}),hell:Object.freeze({size:8,coin:3})});
export function rewardFor(mode,score,completed){return completed===true&&Object.hasOwn(MODES,mode)&&Number.isSafeInteger(score)&&score>=0?score*MODES[mode].coin:0;}
export function updateLearning(old,word,event,now=Date.now()){
 if(!['seen','correct','wrong'].includes(event))throw Error('invalid learning event');
 const count=k=>Number.isSafeInteger(old?.[k])&&old[k]>=0?old[k]:0;
 return {id:word.id,word:word.word,meaning:word.meaning,fullMeaning:word.fullMeaning||word.meaning,level:word.level,seen:count('seen')+(event==='seen'?1:0),correct:count('correct')+(event==='correct'?1:0),wrong:count('wrong')+(event==='wrong'?1:0),lastSeen:event==='seen'?now:old?.lastSeen||now,lastPlayed:now};
}
export function createMatchingHistory({canAccess,idb=globalThis.indexedDB}){
 let dbPromise=null;
 function db(){if(!canAccess())return Promise.reject(Error('denied'));if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=idb.open('WITH.admin.word-matching.v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('words',{keyPath:'id'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('database'));q.onblocked=()=>reject(Error('blocked'));}).catch(e=>{dbPromise=null;throw e});return dbPromise;}
 async function record(words,event){if(!words.length)return;const d=await db();if(!canAccess())throw Error('denied');return new Promise((resolve,reject)=>{const t=d.transaction('words','readwrite'),s=t.objectStore('words'),now=Date.now();for(const word of new Map(words.map(w=>[w.id,w])).values()){const q=s.get(word.id);q.onsuccess=()=>{try{s.put(updateLearning(q.result,word,event,now));}catch(e){t.abort();}};}t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error||Error('storage'));t.onerror=()=>{};});}
 async function read(){const d=await db();if(!canAccess())throw Error('denied');return new Promise((resolve,reject)=>{const t=d.transaction('words','readonly'),q=t.objectStore('words').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('read'));});}
 return {record,read};
}

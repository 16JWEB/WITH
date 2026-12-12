
// Separate public and admin learning history; no mutation of JINI or other game stores.
const config=(size,coin,page,cap,tiers)=>Object.freeze({size,coin,page,cap,tiers:Object.freeze(tiers.map(Object.freeze))});
export const MODES=Object.freeze({normal:config(4,1,3,60,[[4,3],[8,5],[12,7],[16,10]]),hard:config(6,2,6,125,[[6,5],[12,8],[18,12],[24,15]]),hell:config(8,3,10,180,[[8,8],[16,12],[24,18],[32,25]])});
export const isFever=combo=>Number.isSafeInteger(combo)&&combo>=5&&combo%5<3;
export const accuracy=(score,wrong)=>score+wrong>0?score/(score+wrong):0;
export function matchingBreakdown(mode,score,completed,best=0,feverHits=0,pages){
 const m=MODES[mode],zero={base:0,pageBonus:0,comboBonus:0,feverBonus:0,raw:0,cap:m?.cap??0,amount:0};
 if(!m||completed!==true||![score,best,feverHits].every(n=>Number.isSafeInteger(n)&&n>=0)||best>score||feverHits>score)return zero;
 const full=Math.floor(score/m.size);pages=pages??full;if(!Number.isSafeInteger(pages)||pages<0||pages>full)return zero;
 const base=score*m.coin,pageBonus=pages*m.page,comboBonus=m.tiers.reduce((sum,[n,c])=>sum+(best>=n?c:0),0),feverBonus=feverHits*m.coin,raw=base+pageBonus+comboBonus+feverBonus;
 return {base,pageBonus,comboBonus,feverBonus,raw,cap:m.cap,amount:Math.min(raw,m.cap)};
}
export function rewardFor(mode,score,completed,best=0,feverHits=0,pages){return matchingBreakdown(mode,score,completed,best,feverHits,pages).amount;}
export const rewardText=r=>'기본 '+r.base+' · 페이지 +'+r.pageBonus+' · 콤보 +'+r.comboBonus+' · 피버 +'+r.feverBonus+(r.raw>r.cap?' · 상한 '+r.cap+' 적용':'');
export function updateLearning(old,word,event,now=Date.now()){
 if(!['seen','correct','wrong'].includes(event))throw Error('invalid learning event');
 const count=k=>Number.isSafeInteger(old?.[k])&&old[k]>=0?old[k]:0;
 return {id:word.id,word:word.word,meaning:word.meaning,fullMeaning:word.fullMeaning||word.meaning,level:word.level,seen:count('seen')+(event==='seen'?1:0),correct:count('correct')+(event==='correct'?1:0),wrong:count('wrong')+(event==='wrong'?1:0),lastSeen:event==='seen'?now:old?.lastSeen||now,lastPlayed:now};
}
export function createMatchingHistory({canAccess,idb=globalThis.indexedDB,publicRelease=false}){
 let dbPromise=null;
 function db(){if(!canAccess())return Promise.reject(Error('denied'));if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const q=idb.open(publicRelease?'WITH.world.word-matching.v1':'WITH.admin.word-matching.v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('words',{keyPath:'id'});q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('database'));q.onblocked=()=>reject(Error('blocked'));}).catch(e=>{dbPromise=null;throw e});return dbPromise;}
 async function record(words,event){if(!words.length)return;const d=await db();if(!canAccess())throw Error('denied');return new Promise((resolve,reject)=>{const t=d.transaction('words','readwrite'),s=t.objectStore('words'),now=Date.now();for(const word of new Map(words.map(w=>[w.id,w])).values()){const q=s.get(word.id);q.onsuccess=()=>{try{s.put(updateLearning(q.result,word,event,now));}catch(e){t.abort();}};}t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error||Error('storage'));t.onerror=()=>{};});}
 async function read(){const d=await db();if(!canAccess())throw Error('denied');return new Promise((resolve,reject)=>{const t=d.transaction('words','readonly'),q=t.objectStore('words').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('read'));});}
 return {record,read};
}

// Write-ahead reward outbox. Each completed run gets its own durable key.
// Wallet receipts remain the authority for exactly-once credit, including crash after credit.
export const REWARD_PREFIX='WITH.admin.word-matching.reward.v1:';
const validReceipt=p=>!!p&&typeof p.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(p.id)&&Number.isSafeInteger(p.amount)&&p.amount>0&&p.amount<=1000000;
export function createMatchingRewards({canAccess,wallet,storage=()=>globalThis.localStorage,publicRelease=false}){
 const prefix=publicRelease?'WITH.world.word-matching.reward.v1:':REWARD_PREFIX;
 function guard(){if(!canAccess())throw Error('denied');return storage();}
 function stage(p){if(!validReceipt(p))throw Error('invalid reward');const st=guard(),key=prefix+p.id,old=st.getItem(key);if(old!==null){const value=JSON.parse(old);if(!validReceipt(value)||value.id!==p.id||value.amount!==p.amount)throw Error('reward conflict');return;}st.setItem(key,JSON.stringify({id:p.id,amount:p.amount}));}
 function list(){const st=guard(),items=[];for(let i=0;i<st.length;i++){const key=st.key(i);if(!key?.startsWith(prefix))continue;const raw=st.getItem(key);if(raw===null)continue;const p=JSON.parse(raw);if(!validReceipt(p)||key!==prefix+p.id)throw Error('invalid outbox');items.push(p);}return items;}
 async function pay(p){if(!validReceipt(p))throw Error('invalid reward');stage(p);if(!canAccess())throw Error('denied');const receipt=await wallet?.earn({source:publicRelease?'word-matching':'test',id:'word-matching:'+p.id,amount:p.amount});if(!receipt?.ok)throw Error('wallet');guard().removeItem(prefix+p.id);return receipt;}
 async function recover(){let amount=0;for(const p of list()){await pay(p);amount+=p.amount;}return amount;}
 return {stage,list,pay,recover};
}

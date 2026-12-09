import {rewardBreakdown} from './arcade-combo-reward.js?v=1';
// Local arcade reward policy. Wallet transactions commit the reward exactly once per run ID.
export const ABC_BASE=Object.freeze({practice:10,normal:20,hard:35,hell:50});
const known=m=>Object.prototype.hasOwnProperty.call(ABC_BASE,m);
export function calculateAbcReward(mode,s){
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 if(!known(mode)||!s||!valid(s.hits)||!valid(s.misses)||!valid(s.wrong)||!valid(s.best)||s.hits+s.misses!==26||s.best>s.hits||s.wrong>Number.MAX_SAFE_INTEGER-26||(mode==='practice'&&s.misses!==0))return {ok:false,code:'invalid'};
 const accuracy=Math.round(100*s.hits/(26+s.wrong));
 const feverHits=s.feverHits??0;
 if(!valid(feverHits)||feverHits>s.hits||(s.best<10&&feverHits>0))return {ok:false,code:'invalid'};
 const breakdown=rewardBreakdown(s.hits,s.best,feverHits,ABC_BASE[mode]/26);
 return {ok:true,accuracy,...breakdown,bonus:breakdown.comboBonus+breakdown.feverBonus,eligible:breakdown.amount>0};
}
export function createAbcRewardSession({wallet,canAccess,newId=()=>globalThis.crypto.randomUUID()}){
 let run=null;
 const access=()=>{try{return canAccess()===true;}catch{return false;}};
 function begin(mode){
  if(!access()||!known(mode)||run?.pending)return null;
  try{const id=newId();if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9:._-]{0,159}$/.test(id))return null;run={id,mode,result:null,score:null,pending:null};return id;}catch{return null;}
 }
 function reset(){if(run?.pending)return false;run=null;return true;}
 function finish(id,s){
  if(!access()||!run||run.id!==id)return Promise.resolve({ok:false,code:'denied'});
  const r=run,score=calculateAbcReward(r.mode,s);
  if(!score.ok)return Promise.resolve(score);
  const key=JSON.stringify([s.hits,s.misses,s.wrong,s.best,s.feverHits??0]);
  if(r.score!==null&&r.score!==key)return Promise.resolve({ok:false,code:'conflict'});
  r.score=key;
  if(r.result)return Promise.resolve(r.result);
  if(r.pending)return r.pending;
  if(!wallet?.settleAbc&&!score.eligible){r.result={...score,balance:wallet?.snapshot?.available?wallet.snapshot.balance:null};return Promise.resolve(r.result);}
  if(!wallet)return Promise.resolve({ok:false,code:'storage'});
  const completion={id:r.id,mode:r.mode,amount:score.amount,score:{hits:s.hits,misses:s.misses,wrong:s.wrong,best:s.best,accuracy:score.accuracy}};
  r.pending=Promise.resolve().then(()=>wallet.settleAbc?wallet.settleAbc(completion):wallet.earn({source:'abc',id:r.id,amount:score.amount})).then(receipt=>{
   if(!receipt?.ok)return {ok:false,code:receipt?.code||'storage'};
   r.result={...score,balance:receipt.balance,duplicate:!!receipt.duplicate};return r.result;
  }).catch(()=>({ok:false,code:'storage'})).finally(()=>{r.pending=null;});
  return r.pending;
 }
 return Object.freeze({begin,reset,finish,get pending(){return !!run?.pending;}});
}

// Only verified live completion events should enter this adapter. No historical replay.
export const ACTIVITY_EXP=Object.freeze({normal:20,hard:35,hell:50,quest:100,story:150,discovery:30,magic:100,motion:50,set:100});
const firstKinds=new Set(['quest','story','discovery','magic','motion','set']);
const validId=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=256;
export function activityAward(event, balance=ACTIVITY_EXP){
 if(!event||event.actor!=='player'||event.completed!==true||event.live!==true)return null;
 const {kind,subjectId,completionId}=event;
 if(!validId(subjectId))return null;
 let key,amount;
 if(kind==='game'){
  if(!validId(completionId))return null;
  const difficulty=event.difficulty===null&&event.hasDifficulty===false?'normal':event.difficulty;
  if(!['normal','hard','hell'].includes(difficulty))return null;
  key=JSON.stringify(['activity','game',subjectId,completionId]);amount=balance[difficulty];
 }else if(firstKinds.has(kind)){
  if(event.first!==true)return null;
  key=JSON.stringify(['activity',kind,subjectId]);amount=balance[kind];
 }else return null;
 return Number.isSafeInteger(amount)&&amount>0?{id:key,amount,actor:'player'}:null;
}
export function recordActivity(store,event,balance=ACTIVITY_EXP){
 const award=activityAward(event,balance);
 return award?store.award(award):{awarded:0,profile:store.read()};
}

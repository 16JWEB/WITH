import {createCloneSettings} from '../world/clone-settings.mjs';
import assert from 'node:assert/strict';
function regression(assert){
 let raw=null,failSave=false,rank=4,access={polymorphLearned:true,reagentReady:true,reagentStates:{leni:'owned',felix:'none'}},events=0;
 const args={formations:['line','diamond'],getLimit:()=>rank,getAccess:()=>access,ownsItem:id=>id==='hat',itemFits:(id,item)=>id==='usagi'&&item==='hat',storage:{getItem:()=>raw,setItem:(k,v)=>{if(failSave)throw Error('disk');raw=v;}},storageKey:'test:clones',onChange:()=>events++};
 let c=createCloneSettings(args);
 assert(c.setCount(3).ok,'count');assert(!c.setCharacter(1,'leni').ok,'owned potion does not unlock');assert(c.setItem(1,'head','hat').ok,'owned and supported item');
 access.reagentStates.leni='learned';c.refresh();assert(c.setCharacter(2,'leni').ok,'learned unlock');assert(c.setCharacter(3,'leni').ok,'duplicate character');assert(c.setItem(2,'head','hat').code==='unsupported','unsupported equipment');assert(c.setItem(1,'head','unknown').code==='not-owned','ownership');
 const before=JSON.stringify(c.snapshot().config.slots);assert(c.setFormation('diamond').ok,'formation');assert(JSON.stringify(c.snapshot().config.slots)===before,'formation preserves slots');assert(c.setCount(1).ok&&c.setCount(3).ok,'resize');assert(JSON.stringify(c.snapshot().config.slots)===before,'resize preserves slots');
 c.setDancing(true);const prev=raw;assert(c.setCount(2).code==='dancing'&&c.setFormation('line').code==='dancing'&&c.setCharacter(1,'leni').code==='dancing'&&c.setItem(1,'head',null).code==='dancing'&&c.dismiss().code==='dancing','dance locks all mutations');assert(raw===prev,'dance lock precedes persistence');c.setDancing(false);
 const p=c.beginSummon();assert(p.ok&&c.snapshot().status==='loading','loading');assert(c.setCount(2).code==='loading','loading lock');assert(c.finishSummon(p.token,false).ok&&c.snapshot().status==='failed','failure');const retry=c.beginSummon();assert(retry.ok&&c.finishSummon(retry.token,true).ok&&c.snapshot().status==='ready','retry success');assert(c.dismiss().ok&&c.snapshot().status==='idle','dismiss');
 const pending=c.beginSummon();c.dismiss();assert(c.finishSummon(pending.token,true).code==='stale','stale result');
 c=createCloneSettings(args);assert(JSON.stringify(c.snapshot().config.slots)===before&&c.snapshot().config.formation==='diamond','reload');assert(c.setCharacter(1,'leni').ok&&c.setCharacter(1,'usagi').ok&&c.plan().slots[0].outfit.head==='hat','character outfit restore');
 rank=2;c.refresh();assert(c.snapshot().limit===2&&c.plan().code==='rank-limit','rank changes immediately');rank=4;access.reagentReady=false;assert(c.plan().code==='locked-character','fail closed');
 access.reagentReady=true;failSave=true;const state=JSON.stringify(c.snapshot().config);assert(c.setFormation('line').code==='storage'&&JSON.stringify(c.snapshot().config)===state,'storage atomic');assert(events>0,'UI notification');
}
regression((value,message)=>assert.ok(value,message));
console.log('clone settings regression passed');

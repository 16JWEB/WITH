// Independent policy/state layer. Renderer owns model lifecycle and applies plans only after success.
export function createCloneSettings({maxSlots=4,formations,getLimit,getAccess,ownsItem,itemFits,storage,storageKey,onChange=()=>{}}){
 if(!Number.isInteger(maxSlots)||maxSlots<1||!Array.isArray(formations)||!formations.length||!storageKey||!storage||typeof getLimit!=='function'||typeof getAccess!=='function'||typeof ownsItem!=='function'||typeof itemFits!=='function')throw new TypeError('Missing clone settings dependencies');
 const ids=new Set(['usagi','leni','felix']), validText=x=>typeof x==='string'&&x.length>0&&x.length<=160, validSlot=x=>Number.isInteger(x)&&x>=1&&x<=maxSlots;
 const clone=x=>JSON.parse(JSON.stringify(x)), fail=code=>({ok:false,code});
 const defaults=()=>({version:1,count:0,formation:formations[0],slots:Array.from({length:maxSlots},()=>({character:'usagi',outfits:{usagi:{},leni:{},felix:{}}}))});
 let config=defaults(),status='idle',dancing=false,request=0,error=null;
 function sanitize(raw){const next=defaults();if(raw?.version!==1)return next;if(Number.isInteger(raw.count)&&raw.count>=0&&raw.count<=maxSlots)next.count=raw.count;if(formations.includes(raw.formation))next.formation=raw.formation;
  for(let i=0;i<maxSlots;i++){const s=raw.slots?.[i];if(ids.has(s?.character))next.slots[i].character=s.character;for(const id of ids)for(const [slot,item] of Object.entries(s?.outfits?.[id]??{}))if(validText(slot)&&validText(item)&&!['__proto__','constructor','prototype'].includes(slot))next.slots[i].outfits[id][slot]=item;}return next;}
 try{const raw=storage.getItem(storageKey);if(raw)config=sanitize(JSON.parse(raw));}catch{}
 const limit=()=>{const n=getLimit();return Number.isInteger(n)?Math.max(0,Math.min(maxSlots,n)):0;};
 function characterAllowed(id){if(!ids.has(id))return false;if(id==='usagi')return true;const a=getAccess();return a?.polymorphLearned===true&&a?.reagentReady===true&&a?.reagentStates?.[id]==='learned';}
 function availability(id,item){if(!characterAllowed(id))return 'locked-character';if(!ownsItem(item))return 'not-owned';if(itemFits(id,item)!==true)return 'unsupported';return 'available';}
 function snapshot(){return {config:clone(config),limit:limit(),status,dancing,error,characters:[...ids].map(id=>({id,available:characterAllowed(id)}))};}
 function notify(){const s=snapshot();try{onChange(s);}catch{}return s;}
 function blocked(){return dancing?'dancing':status==='loading'?'loading':null;}
 function change(fn){const b=blocked();if(b)return fail(b);const next=clone(config),r=fn(next);if(r)return fail(r);try{storage.setItem(storageKey,JSON.stringify(next));}catch{return fail('storage');}config=next;return {ok:true,state:notify()};}
 function plan(){if(config.count<1||config.count>limit())return fail('rank-limit');const slots=[];for(let i=0;i<config.count;i++){const s=config.slots[i];if(!characterAllowed(s.character))return fail('locked-character');const outfit=Object.fromEntries(Object.entries(s.outfits[s.character]).filter(([,item])=>availability(s.character,item)==='available'));slots.push({number:i+1,character:s.character,outfit});}return {ok:true,formation:config.formation,slots};}
 return {snapshot,characterAllowed,availability,plan,
  setFormation(id){return change(n=>{if(!formations.includes(id))return 'invalid-formation';n.formation=id;});},
  setCount(count){return change(n=>{if(!Number.isInteger(count)||count<0||count>limit())return 'rank-limit';n.count=count;});},
  setCharacter(number,id){return change(n=>{if(!validSlot(number)||number>limit())return 'rank-limit';if(!characterAllowed(id))return 'locked-character';n.slots[number-1].character=id;});},
  setItem(number,slot,item){return change(n=>{if(!validSlot(number)||number>limit())return 'rank-limit';if(!validText(slot)||['__proto__','constructor','prototype'].includes(slot))return 'invalid-slot';const s=n.slots[number-1];if(!characterAllowed(s.character))return 'locked-character';if(item===null){delete s.outfits[s.character][slot];return;}if(!validText(item))return 'invalid-item';const a=availability(s.character,item);if(a!=='available')return a;s.outfits[s.character][slot]=item;});},
  refresh(){return notify();},
  setDancing(value){if(value===true&&status==='loading')return fail('loading');dancing=value===true;return {ok:true,state:notify()};},
  beginSummon(){const b=blocked();if(b)return fail(b);if(status==='ready')return fail('already-summoned');const p=plan();if(!p.ok)return p;status='loading';error=null;const token=++request;notify();return {...p,token};},
  finishSummon(token,ok){if(token!==request||status!=='loading')return fail('stale');status=ok===true?'ready':'failed';error=ok===true?null:'model-load-failed';return {ok:true,state:notify()};},
  dismiss(){if(dancing)return fail('dancing');++request;status='idle';error=null;return {ok:true,state:notify()};}
 };
}

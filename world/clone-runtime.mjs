// Detached models + atomic scene transaction adapter. No direct Three.js dependencies.
export function createCloneRuntime({settings,placement,loadModel,replaceModels,disposeModel,onChange=()=>{}}){
 if(!settings||![placement,loadModel,replaceModels,disposeModel].every(x=>typeof x==='function'))throw new TypeError('Missing clone runtime dependencies');
 let live=[],epoch=0,busy=false,lastError=null;
 const fail=code=>({ok:false,code}), signature=p=>JSON.stringify({formation:p.formation,slots:p.slots});
 const snapshot=()=>({busy,lastError,active:live.map(x=>({number:x.slot.number,character:x.slot.character})),settings:settings.snapshot()});
 const notify=()=>{try{onChange(snapshot());}catch{}};
 function dispose(entries){for(const e of entries)try{disposeModel(e.model);}catch{}}
 function layout(plan){const p=placement(plan);if(!p?.ok||!Array.isArray(p.placements)||p.placements.length!==plan.slots.length)return null;
 const map=new Map(p.placements.map(x=>[x.id,x]));if(map.size!==plan.slots.length||!plan.slots.every(s=>{const x=map.get(s.number);return x&&[x.x,x.y,x.z].every(Number.isFinite);}))return null;return map;}
 function unchanged(p){const fresh=settings.plan();return fresh.ok&&signature(p)===signature(fresh);}
 async function summon(){
  if(busy||live.length)return fail('busy');
  const p=settings.beginSummon();if(!p.ok)return p;
  const token=++epoch;busy=true;lastError=null;notify();let staged=[];
  try{
   if(!layout(p))throw Error('insufficient-space');
   const results=await Promise.allSettled(p.slots.map(async slot=>{const model=await loadModel(slot);if(model==null)throw Error('model-load-failed');return {slot,model};}));
   staged=results.filter(x=>x.status==='fulfilled').map(x=>x.value);
   if(token!==epoch){dispose(staged);return fail('cancelled');}
   if(results.some(x=>x.status==='rejected'))throw Error('model-load-failed');
   if(!unchanged(p))throw Error('authorization-changed');
   const positions=layout(p);if(!positions)throw Error('insufficient-space');
   const entries=staged.map(e=>({...e,position:positions.get(e.slot.number)}));
   // Renderer contract: synchronous atomic replacement; throw/false leaves prior scene untouched.
   if(replaceModels(entries,[])!==true)throw Error('scene-commit-failed');
   const complete=settings.finishSummon(p.token,true);
   if(!complete.ok){if(replaceModels([],entries)!==true){live=entries;staged=[];throw Error('scene-rollback-failed');}throw Error('cancelled');}
   live=entries;staged=[];return {ok:true,state:snapshot()};
  }catch(e){dispose(staged);if(token===epoch){lastError=String(e?.message||'model-load-failed');settings.finishSummon(p.token,false);}return fail(token===epoch?lastError:'cancelled');}
  finally{if(token===epoch){busy=false;notify();}}
 }
 function dismiss(){
  if(settings.snapshot().dancing)return fail('dancing');
  if(live.length){try{if(replaceModels([],live)!==true)return fail('scene-commit-failed');}catch{return fail('scene-commit-failed');}}
  const r=settings.dismiss();if(!r.ok)return r;
  ++epoch;busy=false;const old=live;live=[];dispose(old);lastError=null;notify();return {ok:true,state:snapshot()};
 }
 // Placement-only refresh keeps the actual models, numbers, outfits and animation objects intact.
 function reposition(){
  if(busy||!live.length)return fail('not-ready');
  if(settings.snapshot().dancing)return fail('dancing');
  const p=settings.plan();if(!p.ok)return p;
  const same=signature({formation:p.formation,slots:live.map(e=>e.slot)})===signature(p);
  if(!same)return fail('roster-changed');
  const positions=layout(p);if(!positions)return fail('insufficient-space');
  const next=live.map(e=>({...e,position:positions.get(e.slot.number)}));
  try{if(replaceModels(next,live)!==true)return fail('scene-commit-failed');}catch{return fail('scene-commit-failed');}
  live=next;notify();return {ok:true,state:snapshot()};
 }
 return {snapshot,summon,dismiss,reposition};
}

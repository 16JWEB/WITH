import {withHousingItemLock} from './housing-item-lock.mjs?v=3-sku-floor';
import {buildHousingCeilingLight,getHousingCeilingLight,HOUSING_CEILING_LIGHT_ASSETS} from './housing-ceiling-light-assets.mjs?v=1';
import {createHousingStarterLight,HOUSING_STARTER_LIGHT} from './housing-starter-light.mjs?v=2-guard';
const storageDefault=()=>globalThis.localStorage;
export const ceilingLightKey=(admin=false)=>(admin?'WITH.admin.world.':'WITH.world.')+'ceiling-lights.v1';
const point=p=>p&&['x','z'].every(a=>Number.isFinite(p[a])&&Math.abs(p[a]*4-Math.round(p[a]*4))<1e-7);
const validCycle=x=>Number.isSafeInteger(x)&&x>0;
const bad=code=>({ok:false,code});
function read(storage,admin){
 try{
  const raw=storage().getItem(ceilingLightKey(admin));if(raw===null)return {ok:true,items:[]};
  const d=JSON.parse(raw),items=d?.items;
  if(d?.version!==1||!Array.isArray(items)||items.length>3||new Set(items.map(p=>p?.id)).size!==items.length||
   items.some(p=>!p||!getHousingCeilingLight(p.id)||![1,2].includes(p.floor)||!validCycle(p.cycle)||!point(p)))return bad('storage');
  return {ok:true,items};
 }catch{return bad('storage');}
}
export function readCeilingOccupancy({storage=storageDefault,admin=false,id,category,cycle}={}){
 if(category!=='lighting'||!getHousingCeilingLight(id)||!validCycle(cycle))return bad('storage');
 const state=read(storage,admin);if(!state.ok)return state;
 const p=state.items.find(x=>x.id===id);if(p&&p.cycle>cycle)return bad('storage');
 return {ok:true,placed:p?.cycle===cycle,floor:p?.cycle===cycle?p.floor:null};
}
const overlap=(a,b)=>b&&Math.hypot(a.x-b.x,a.z-b.z)<1.25;
export function createHousingCeilingRuntime(T,{room,admin=false,wallet,storage=storageDefault,eventTarget=globalThis.window,compact=false,canUse=()=>true,locks}={}){
 const floor=room.housingFloor??1,list=Object.values(HOUSING_CEILING_LIGHT_ASSETS),state={items:new Map(),positions:new Map()};
 const models=new Map(),listeners=new Set();let alive=true,generation=0;
 async function active(items){
  const result=[];
  for(const p of items){
   if(p.floor!==floor)continue;
   const w=await wallet.readHousingInterior(p.id);
   if(!w?.ok||p.cycle>w.cycle)return bad('inventory');
   if(w.owned&&w.cycle===p.cycle)result.push(p);
  }
  return {ok:true,items:result};
 }
 const starter=createHousingStarterLight({room,admin,storage,eventTarget,canUse,locks,canPlace:async p=>{
  const table=read(storage,admin);if(!table.ok)return table;
  const live=await active(table.items);if(!live.ok)return live;
  return live.items.some(other=>overlap(p,other))?bad('overlap'):{ok:true};
 }});
 async function refresh(){
  const version=++generation,table=read(storage,admin);if(!table.ok)return table;
  const results=await Promise.all(list.map(async x=>[x.id,await wallet.readHousingInterior(x.id)]));
  if(!alive||version!==generation)return bad('stale');
  state.items=new Map(results);state.positions=new Map(table.items.filter(p=>state.items.get(p.id)?.owned&&state.items.get(p.id).cycle===p.cycle).map(p=>[p.id,p]));
  for(const [id,model] of models){if(state.positions.get(id)?.floor!==floor){model.dispose();models.delete(id);}}
  for(const p of state.positions.values()){
   if(p.floor!==floor)continue;
   if(!models.has(p.id)){const model=buildHousingCeilingLight(T,p.id,{compact,active:true});room.root.add(model.root);models.set(p.id,model);}
   models.get(p.id).root.position.set(p.x,11.92,p.z);
  }
  for(const fn of listeners)try{fn();}catch{}
  return {ok:true};
 }
 async function commit(id,next,cycle){
  const spec=getHousingCeilingLight(id),limit=room.shellHalf-Math.max(spec?.width??1,spec?.depth??1)/2-.15;
  if(!alive||!canUse()||!spec||!validCycle(cycle)||next!==null&&(!point(next)||Math.abs(next.x)>limit||Math.abs(next.z)>limit))return bad('invalid');
  const result=await withHousingItemLock(admin,async()=>{
   if(!alive||!canUse())return bad('denied');
   const table=read(storage,admin);if(!table.ok)return table;
   const w=await wallet.readHousingInterior(id);
   if(!w?.ok||!w.owned||w.cycle!==cycle)return bad('stale');
   const p=table.items.find(x=>x.id===id);
   if(p?.cycle>cycle)return bad('storage');
   if(p?.cycle===cycle&&p.floor!==floor)return bad('other-floor');
   if(next!==null){
    const live=await active(table.items);if(!live.ok)return live;
    const free=starter.read();if(!free.ok)return free;
    if(overlap(next,free.placement)||live.items.some(other=>other.id!==id&&overlap(next,other)))return bad('overlap');
   }
   if(!alive||!canUse())return bad('denied');
   const items=table.items.filter(x=>x.id!==id);if(next)items.push({id,floor,cycle,x:next.x,z:next.z});
   try{storage().setItem(ceilingLightKey(admin),JSON.stringify({version:1,items}));return {ok:true};}catch{return bad('storage');}
  },locks);
  if(result.ok)await refresh();return result.code?bad(result.code):result;
 }
 const schedule=()=>{void refresh().catch(()=>{});};
 const stopWallet=wallet.subscribe?.(schedule),stopStarter=starter.subscribe(schedule);
 const onStorage=e=>{if(e.key===null||e.key===ceilingLightKey(admin))schedule();};eventTarget?.addEventListener('storage',onStorage);
 return {floor,commit,refresh,starter,
  rows(){const s=starter.read();return [{...HOUSING_STARTER_LIGHT,label:HOUSING_STARTER_LIGHT.name,placement:s.placement,floor,starter:true},
   ...list.filter(p=>state.items.get(p.id)?.owned).map(p=>({...p,cycle:state.items.get(p.id).cycle,placement:state.positions.get(p.id)??null,floor:state.positions.get(p.id)?.floor??floor}))];},
  subscribe(fn){listeners.add(fn);schedule();return ()=>listeners.delete(fn);},
  dispose(){if(!alive)return;alive=false;eventTarget?.removeEventListener('storage',onStorage);stopWallet?.();stopStarter();starter.dispose();for(const a of models.values())a.dispose();models.clear();listeners.clear();}
 };
}


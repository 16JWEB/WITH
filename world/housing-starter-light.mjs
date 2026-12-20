import {withHousingItemLock} from './housing-item-lock.mjs?v=1';

export const HOUSING_STARTER_LIGHT_ID='starter-ceiling-light';
export const HOUSING_STARTER_LIGHT=Object.freeze({id:HOUSING_STARTER_LIGHT_ID,name:'기본 천장등',category:'ceiling-fixture',included:true,canSell:false});
export const housingStarterLightKey=(admin=false)=>(admin?'WITH.admin.world.':'WITH.world.')+'housing-starter-light.v1';
const center=()=>({x:0,z:0});
const floorOk=floor=>floor===1||floor===2;
const record=value=>value!=null&&typeof value==='object'&&!Array.isArray(value);
const validPosition=p=>record(p)&&Object.keys(p).length===2&&Number.isFinite(p.x)&&Number.isFinite(p.z);
function load(storage,key){
 try{
  const raw=storage().getItem(key);
  if(raw===null)return {ok:true,floors:{}};
  const row=JSON.parse(raw);
  if(!record(row)||row.version!==1||!record(row.floors)||
    Object.keys(row.floors).some(k=>!['1','2'].includes(k)||row.floors[k]!==null&&!validPosition(row.floors[k])))return {ok:false,code:'storage'};
  return {ok:true,floors:row.floors};
 }catch{return {ok:false,code:'storage'};}
}
function within(p,limit){return validPosition(p)&&Math.abs(p.x)<=limit&&Math.abs(p.z)<=limit;}
// Session controller for a real, unlocked cottage floor. The regular fixture stays as built until mounted.
export function createHousingStarterLight({room,admin=false,storage=()=>globalThis.localStorage,locks,eventTarget=globalThis.window,canUse=()=>true,canPlace=()=>({ok:true})}={}){
 const floor=room?.housingFloor,fixture=room?.starterCeilingLight,limit=room?.shellHalf-.75;
 if(!floorOk(floor)||!fixture||!Number.isFinite(limit)||limit<=0)throw new TypeError('Housing starter light needs a real cottage floor and fixture');
 const key=housingStarterLightKey(admin),listeners=new Set();
 let disposed=false;
 function read(){
  const row=load(storage,key),value=row.ok&&Object.hasOwn(row.floors,floor)?row.floors[floor]:center();
  // An expansion can be reset outside this controller. Out-of-shell placement falls back to center.
  const placement=value===null?null:within(value,limit)?{...value}:center();
  return row.ok?{ok:true,floor,placement,inInventory:placement===null}:{ok:false,code:row.code,floor,placement,inInventory:false};
 }
 function reconcile(){
  const state=read();
  if(!disposed){
   const {placement}=state;fixture.visible=placement!==null;
   if(placement){fixture.position.x=placement.x;fixture.position.z=placement.z;}
  }
  return state;
 }
 function report(){
  const state=reconcile();if(!disposed)for(const fn of listeners){try{fn(state);}catch{}}
  return state;
 }
 function onStorage(event){if(event.key===key||event.key===null)report();}
 eventTarget?.addEventListener('storage',onStorage);
 async function update(placement,{isCurrent=()=>true}={}){
  if(placement!==null&&!within(placement,limit))return {ok:false,code:'invalid'};
  if(placement!==null)placement={x:placement.x,z:placement.z};
  if(disposed||!canUse()||!isCurrent())return {ok:false,code:'stale'};
  const result=await withHousingItemLock(admin,async()=>{
   if(disposed||!canUse()||!isCurrent())return {ok:false,code:'stale'};
   const row=load(storage,key);if(!row.ok)return row;
   if(placement!==null){const allowed=await canPlace(placement);if(allowed?.ok!==true)return allowed??{ok:false,code:"invalid"};}
   if(disposed||!canUse()||!isCurrent())return {ok:false,code:"stale"};
   const old=Object.hasOwn(row.floors,floor)?row.floors[floor]:center();
   if(placement===null?old===null:old!=null&&placement.x===old.x&&placement.z===old.z)return {ok:true,changed:false};
   if(placement?.x===0&&placement?.z===0)delete row.floors[floor];
   else row.floors[floor]=placement===null?null:{...placement};
   try{storage().setItem(key,JSON.stringify({version:1,floors:row.floors}));return {ok:true,changed:true};}
   catch{return {ok:false,code:'storage'};}
  },locks);
  if(result.ok&&!disposed)report();
  return result;
 }
 reconcile();
 return {read,reconcile,
  reclaim:options=>update(null,options),
  restore:options=>update(center(),options),
  place:(position,options)=>update(position,options),
  subscribe(fn){if(disposed)throw new Error('Housing starter light controller is disposed');listeners.add(fn);fn(read());return ()=>listeners.delete(fn);},
  dispose(){if(disposed)return;disposed=true;listeners.clear();eventTarget?.removeEventListener('storage',onStorage);}
 };
}

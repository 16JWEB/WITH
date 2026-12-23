import {SMALL_HOUSING_WINDOW,housingWindow} from './housing-window-products.mjs?v=full-wall-1';
// Serialize placement/reclaim and wallet resale across tabs sharing this inventory.
export const housingPlacementKey=(admin=false,id=SMALL_HOUSING_WINDOW)=>(admin?'WITH.admin.world.':'WITH.world.')+'housing-placement.v1'+(id===SMALL_HOUSING_WINDOW?'':'.'+id);
export function readHousingItemOccupancy(storage,admin,cycle,id=SMALL_HOUSING_WINDOW){
 try{
  const raw=storage().getItem(housingPlacementKey(admin,id));
  if(raw===null)return {ok:true,placed:false};
  const row=JSON.parse(raw);
  if(row?.version!==1||!Array.isArray(row.items)||row.items.length>1||!housingWindow(id)||row.items.some(x=>x?.id!==id||x.floor!==undefined&&![1,2].includes(x.floor)))return {ok:false,code:'storage'};
  const placementCycle=row.cycle??1;
  if(!Number.isSafeInteger(placementCycle)||placementCycle<1||placementCycle>Math.max(1,cycle))return {ok:false,code:'storage'};
  return {ok:true,placed:row.items.length===1&&placementCycle===cycle,floor:row.items.length===1&&placementCycle===cycle?(row.items[0].floor??1):null};
 }catch{return {ok:false,code:'storage'};}
}
export async function withHousingItemLock(admin,task,locks=globalThis.navigator?.locks){
 if(!locks?.request)return {ok:false,code:'lock'};
 try{return await locks.request(housingPlacementKey(admin),{mode:'exclusive'},task);}
 catch{return {ok:false,code:'lock'};}
}

import {decodeRotationMaster} from './rotation-master.mjs?v=itsme-rotation-440';
const dir=new URL('../assets/motion/itsme-new/',import.meta.url);
const audio=new URL('../itsme/ITSME_S.m4a?v=1d7d9923c056',dir).href;
const manifest={"A":{"hash":"62ccec670ddcac910792b2a4774b8da68117b69c05e3b4bbfee397188a2d3317","slot":[-1.0490423575985226,0.11484697505310086]},"B":{"hash":"33f050b42196962dca5a38306d975e1453925a8b2df34a1406bd3b6ddf2a5f16","slot":[-0.4984242556117233,0.44805261066390056]},"C":{"hash":"e4e2d5a230b3377da025fdf0dfae168eaccd0cb102c0ad99805a6d161d04e0c6","slot":[0.03162299951169878,-0.6190490796161673]},"D":{"hash":"52bd83ee9ad4ca78cf682dfe33bc85f4cc1667db1336276b5d4d0ccf51ccfbe3","slot":[0.44405194565846084,0.28221929232952514]},"E":{"hash":"47804b308c394a7ffb98ec4482780dfc758f19c432ca928913050eb13737a031","slot":[1.071791668040087,-0.22606979843035932]}};
const names=Object.keys(manifest);
export const tracks=Object.freeze(Object.fromEntries(names.map(k=>['itsme-new-'+k,{name:'V2 잇츠미 '+k,audio,duration:139.4}])));
// World participants: main then summoned clones in their own slot order.
export function planRoles(group){
 if(!Array.isArray(group)||group.length<2||group.length>5||new Set(group).size!==group.length||group.some(k=>!names.includes(k)))return null;
 const [x,z]=manifest[group[0]].slot;
 return {itsme:true,newItsme:true,roles:group.map(k=>'itsme-new-'+k),offsets:group.slice(1).map(k=>[(manifest[k].slot[0]-x)*1.55,(manifest[k].slot[1]-z)*1.55])};
}
export function plan(lead,partner,count){
 if(count!==1&&count!==4)return null;
 return planRoles(count===4?[lead,...names.filter(k=>k!==lead)]:[lead,partner]);
}
export const shopDuetId=(a,b)=>'itsme-new-shop-duet-'+a+'-'+b;
export const shopGroupId='itsme-new-shop-group';
export const shopPlans=Object.freeze(Object.fromEntries([...names.flatMap(a=>names.filter(b=>b!==a).map(b=>[shopDuetId(a,b),plan(a,b,1)])),[shopGroupId,plan('A','B',4)]]));
export const shopTracks=Object.freeze(Object.fromEntries(Object.entries(shopPlans).map(([id,p])=>[id,tracks[p.roles[0]]])));
const cache=new Map();
export function motion(id){
 if(!Object.hasOwn(tracks,id))throw Error('등록된 새 잇츠미 안무가 아닙니다.');
 const k=id.slice(-1),hash=manifest[k].hash;
 if(!cache.has(k))cache.set(k,(async()=>{
  const response=await fetch(new URL(k+'.rotation?v='+hash.slice(0,12),dir));
  if(!response.ok)throw Error('새 잇츠미 안무 파일을 불러올 수 없습니다.');
  const data=await response.arrayBuffer();
  if(globalThis.crypto?.subtle){
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
   if(actual!==hash)throw Error('새 잇츠미 안무 검증 실패.');
  }
  return decodeRotationMaster(data);
 })().catch(e=>{cache.delete(k);throw e;}));
 return cache.get(k);
}

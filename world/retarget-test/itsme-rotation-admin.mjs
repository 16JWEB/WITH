import {decodeRotationMaster} from './rotation-master.mjs?v=itsme-rotation-440';
const dir=new URL('../assets/motion/itsme-new/',import.meta.url);
const audio=new URL('../itsme/ITSME_S.m4a?v=1d7d9923c056',dir).href;
const manifest={"A":{"hash":"902378ed7ecf50cf7f3dc5a387b4a1ba5ca1976871e848789969eb45bccb857a","slot":[-1.0490423575985226,0.11484697505310086]},"B":{"hash":"6499891447af080e4d3b97eada6768ba21cf89b74e7f73aa1df61352d282ce12","slot":[-0.4984242556117233,0.44805261066390056]},"C":{"hash":"bd1a8c58ac6e10c1cdeaf7716c1279ba6ba05245eb0d6dcdb5f3b5fe49300c90","slot":[0.03162299951169878,-0.6190490796161673]},"D":{"hash":"07a06313f2c8e02c968ac86291c6fd03d35dd06323eb323ada1b09c56ddd97b0","slot":[0.44405194565846084,0.28221929232952514]},"E":{"hash":"c546370106351e6e45e8153e762960decc711b38622550440001da8c5c8d35a2","slot":[1.071791668040087,-0.22606979843035932]}};
const names=Object.keys(manifest);
export const tracks=Object.freeze(Object.fromEntries(names.map(k=>['itsme-new-'+k,{name:'V2 잇츠미 '+k,audio,duration:139.4}])));
export function plan(lead,partner,count){
 const group=count===4?[lead,...names.filter(k=>k!==lead)]:[lead,partner];
 if((count!==4&&count!==1)||new Set(group).size!==group.length||group.some(k=>!names.includes(k)))return null;
 const [x,z]=manifest[lead].slot;
 return {itsme:true,newItsme:true,roles:group.map(k=>'itsme-new-'+k),offsets:group.slice(1).map(k=>[(manifest[k].slot[0]-x)*1.55,(manifest[k].slot[1]-z)*1.55])};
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

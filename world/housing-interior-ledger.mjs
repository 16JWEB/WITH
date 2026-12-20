import {HOUSING_CEILING_LIGHT_ASSETS} from './housing-ceiling-light-assets.mjs?v=1';
export {withHousingItemLock as withHousingInteriorLock} from './housing-item-lock.mjs?v=1';
import {HOUSING_FINISH_CATALOG} from './housing-finishes.mjs';
import {HOUSING_FURNITURE} from './housing-furniture.mjs';
const products=[
 ...Object.values(HOUSING_CEILING_LIGHT_ASSETS).map(({id,label,price})=>({id,name:label,category:'lighting',price})),
 ...Object.values(HOUSING_FURNITURE).map(({id})=>({id,category:'furniture',price:null})),
 ...Object.entries(HOUSING_FINISH_CATALOG).flatMap(([category,items])=>items.map(({id})=>({id:'finish:'+category+':'+id,category,price:null}))),
];
export const HOUSING_INTERIOR_CATALOG=Object.freeze(products.map(Object.freeze));
export const INTERIOR_RECEIPT_PREFIX='housing-interior-v1:east-south:';
const categorySet=new Set(['furniture','floor','wall','ceiling','lighting']);
const validInt=n=>Number.isSafeInteger(n)&&n>=0;
const validMoney=n=>validInt(n)&&n>0;
const validSku=id=>typeof id==='string'&&/^(?:finish:(?:floor|wall|ceiling):)?[a-z][a-z0-9-]{0,60}$/.test(id);
const skuMatches=(id,category)=>(category==='furniture'||category==='lighting')?!id.startsWith('finish:'):id.startsWith('finish:'+category+':');
const fail=code=>({ok:false,code});
export const interiorJournalPrefix=id=>'shop:'+INTERIOR_RECEIPT_PREFIX+id+':';
const receiptId=(id,cycle,action)=>interiorJournalPrefix(id)+cycle+':'+action;
export function housingInteriorOffer(catalog,id){
 if(!Array.isArray(catalog)||!validSku(id))return null;
 const products=catalog.filter(item=>item?.id===id);
 if(products.length!==1)return null;
 const p=products[0];return categorySet.has(p.category)&&skuMatches(id,p.category)&&(p.price===null||validMoney(p.price))?p:null;
}
export function housingInteriorPlan({wallet,records,offer,action=null,expected=null,expectedCycle=null,now=Date.now(),apply}){
 if(!offer||!validSku(offer.id)||!categorySet.has(offer.category)||!skuMatches(offer.id,offer.category))return fail('invalid');
 if(wallet?.id!=='wallet'||!validInt(wallet.balance)||!validInt(wallet.revision)||!Array.isArray(records))return fail('corrupt');
 if(![null,'buy','sell'].includes(action))return fail('invalid');
 const {id,category,price}=offer;
 let owned=false,cycle=0,paid=null,last=0;
 for(const entry of [...records].sort((a,b)=>(a?.revision??0)-(b?.revision??0))){
  const next=owned?'sell':'buy',n=owned?cycle:cycle+1;
  if(entry?.id!==receiptId(id,n,next)||entry.source!=='shop'||entry.kind!==(owned?'earn':'spend')||
     entry.productId!==id||entry.category!==category||entry.cycle!==n||!validInt(entry.revision)||entry.revision<=last||
     entry.revision>wallet.revision||!validMoney(entry.amount)||owned&&entry.amount!==paid)return fail('corrupt');
  cycle=n;owned=!owned;paid=owned?entry.amount:null;last=entry.revision;
 }
 const state={ok:true,id,category,owned,cycle,paid,balance:wallet.balance,revision:wallet.revision};
 if(!action)return state;
 if(action==='buy'){
  if(owned)return {...state,duplicate:true};
  if(!validMoney(price))return fail('preview-only');
  if(expected!==price)return fail('price-changed');
 }else{
  if(!owned)return fail('not-owned');
  if(expectedCycle!==cycle)return fail('stale');
  if(expected!==paid)return fail('price-changed');
 }
 const buy=action==='buy',n=buy?cycle+1:cycle;
 if(!validInt(n))return fail('overflow');
 const result=apply(wallet,undefined,buy?'spend':'earn',{source:'shop',id:receiptId(id,n,action).slice(5),amount:expected},now);
 return result.ok?{...result,id,category,owned:buy,paid:buy?expected:null,cycle:n,receipt:{...result.receipt,productId:id,category,cycle:n}}:result;
}

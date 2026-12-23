import {HOUSING_INTERIOR_CATALOG,housingInteriorOffer} from './housing-interior-ledger.mjs';
import {HOUSING_FURNITURE} from './housing-furniture.mjs';
import {getHousingFinish} from './housing-finishes.mjs';
import {confirmInGame} from './world-confirmation.mjs?v=1';
import {createPreviewSelection} from './ui-preview-selection.mjs?v=1';

const categories=Object.freeze({lighting:'천장 조명',furniture:'가구',floor:'바닥 마감재',wall:'벽 마감재',ceiling:'천장 마감재'});
const money=n=>Number.isSafeInteger(n)&&n>0;
const format=n=>n.toLocaleString('ko-KR');
const itemCode=offer=>(offer.category==='furniture'||offer.category==='lighting')?offer.id:offer.id.split(':').at(-1);
function description(offer){
 const id=itemCode(offer);
 const design=(offer.category==='furniture'||offer.category==='lighting')?HOUSING_FURNITURE[id]:getHousingFinish(offer.category,id);
 return {name:offer.name??design?.name??design?.label??offer.id,description:offer.description??design?.description??''};
}
const failures=Object.freeze({
 insufficient:'위드코인이 부족해요.',
 'preview-only':'아직 판매 준비 중이에요.',
 'price-changed':'가격이 바뀌었어요. 다시 확인해 주세요.',
 'not-owned':'판매할 물품이 없어요.',
 stale:'보유 기록이 바뀌었어요. 다시 확인해 주세요.',
 denied:'지금은 이용할 수 없어요.',
 lock:'이 브라우저에서 안전하게 처리할 수 없어요.',
 corrupt:'저장된 보유 기록을 확인하지 못했어요.',
 storage:'저장 내용을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
});
const reclaimHint=category=>(category==='furniture'||category==='lighting')?'배치한 가구를 회수한 뒤 판매할 수 있어요.':'적용 중인 마감재를 해제한 뒤 판매할 수 있어요.';
const text=(doc,tag,value)=>{const n=doc.createElement(tag);if(value!==undefined)n.textContent=value;return n;};

/**
 * Standalone shelf. Supply the same approved catalog passed to the wallet.
 * No price is inferred. The default shared catalog exposes preview-only items.
 * Call refresh when its tab opens or when furnishings/finishes are changed.
 */
export function mountHousingInteriorShelf({host,wallet,catalog=HOUSING_INTERIOR_CATALOG,includeCategories=Object.keys(categories),canAccess=()=>true,isShown=()=>true,onChanged,onPreview}={}){
 if(!host?.ownerDocument)throw new TypeError('Housing interior shelf host is required');
 const doc=host.ownerDocument,root=text(doc,'section'),notice=text(doc,'p'),balance=text(doc,'p');
 root.dataset.housingInteriorShelf='true';
 root.setAttribute('aria-label','가구 및 인테리어 상점');
 notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 notice.style.cssText='min-height:1.3em;margin:6px 0;font-size:13px';
 balance.style.cssText='margin:6px 0;font-size:13px';
 root.append(balance,notice);
 const offers=(Array.isArray(catalog)?catalog:[]).filter(o=>o&&includeCategories.includes(o.category)&&housingInteriorOffer(catalog,o.id)===o);
 const rows=new Map(),previewButtons=new Map();
 const previewSelection=createPreviewSelection({buttons:()=>previewButtons,hide:()=>onPreview?.(null)});
 let token=0,busy=false,loading=true,disposed=false,balanceRevision=-1;
 function permitted(){try{return !disposed&&canAccess()===true;}catch{return false;}}
 function shown(){try{return permitted()&&isShown()===true;}catch{return false;}}
 for(const [category,heading] of Object.entries(categories)){
  const group=offers.filter(o=>o.category===category);
  if(!group.length)continue;
  const body=text(doc,'details'),summary=text(doc,'summary',heading),list=text(doc,'ul');
  body.open=category==='furniture'||category==='lighting';body.style.cssText='margin:8px 0;padding:8px;border:1px solid #64758d;border-radius:8px';
  summary.style.cssText='cursor:pointer;min-height:25px;font-weight:700';
  list.style.cssText='display:grid;gap:7px;padding:0;margin:6px 0 0;list-style:none';
  for(const offer of group){
   const {name,description:detail}=description(offer);
   const row=text(doc,'li'),title=text(doc,'strong',name),props=text(doc,'span'),hint=text(doc,'small'),action=text(doc,'button');
   row.dataset.housingInteriorSku=offer.id;
   row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;align-items:center;padding:7px;background:#30435a;border-radius:8px';
   const caption=text(doc,'div');caption.append(title);
   if(detail){const sub=text(doc,'small',detail);sub.style.cssText='display:block;margin-top:2px;color:#d6ddeb';caption.append(sub);}
   action.type='button';action.style.cssText='min-height:40px;max-width:150px;padding:5px 8px';
   props.style.cssText='font-size:12px;color:#f7dfae';hint.style.cssText='grid-column:1/-1;color:#d6ddeb';
   if(onPreview){
    const controls=text(doc,'div'),preview=text(doc,'button','미리보기');controls.style.cssText='display:flex;gap:4px;flex-wrap:wrap';
    preview.type='button';preview.style.minHeight='40px';preview.dataset.ceilingPreview=offer.id;preview.setAttribute('aria-pressed','false');previewButtons.set(offer.id,preview);preview.onclick=()=>{if(shown())previewSelection.toggle(offer.id,()=>onPreview(offer));};
    controls.append(preview,action);row.append(caption,controls,props,hint);
   }else row.append(caption,action,props,hint);
   const entry={offer,name,row,props,hint,action,state:null};
   action.addEventListener('click',()=>void run(entry));
   rows.set(offer.id,entry);list.append(row);
  }
  body.append(summary,list);root.append(body);
 }
 if(!rows.size)root.append(text(doc,'p','표시할 인테리어 품목이 없어요.'));
 host.append(root);
 function approvedPrice(entry){
  const price=entry.state&&Object.hasOwn(entry.state,'price')?entry.state.price:entry.offer.price;
  return money(price)?price:null;
 }
 function saleEligible(state){return state?.ok===true&&state.owned===true&&state.placementKnown===true&&state.placed===false&&money(state.paid)&&Number.isSafeInteger(state.cycle)&&state.cycle>0;}
 function paint(){
  for(const e of rows.values()){
   const {state,action,props,hint,offer,name}=e,price=approvedPrice(e),owned=state?.ok&&state.owned===true,canSell=saleEligible(state);
   props.textContent=price===null?'판매 준비 중':format(price)+' 위드코인';
   action.dataset.housingInteriorAction=owned?'sell':'buy';
   if(owned){
    action.textContent=canSell?'판매 · '+format(state.paid):'보유 중';
    hint.textContent=state.placementKnown===true&&state.placed===true?reclaimHint(offer.category):canSell?'구매가 전액을 위드코인으로 돌려받아요.':'사용 상태를 확인할 수 없어 판매할 수 없어요.';
   }else{
    action.textContent=price===null?'판매 준비 중':'구매';
    hint.textContent=state?.ok===false?'보유 상태를 불러오지 못했어요.':'';
   }
   hint.hidden=!hint.textContent;
   action.disabled=loading||busy||!shown()||!state?.ok||!(owned?canSell:price!==null);
   action.setAttribute('aria-label',name+' '+action.textContent);
  }
 }
 function rememberWallet(state){
  if(state?.ok&&Number.isSafeInteger(state.balance)&&state.balance>=0&&Number.isSafeInteger(state.revision)&&state.revision>=balanceRevision){
   balanceRevision=state.revision;
   balance.textContent='보유 '+format(state.balance)+' 위드코인';
  }
 }
 async function refresh(){
  if(busy||!shown())return false;
  const current=++token;loading=true;paint();
  const records=await Promise.all([...rows.values()].map(async entry=>{
   try{return [entry,await wallet?.readHousingInterior?.(entry.offer.id)];}catch{return [entry,null];}
  }));
  if(current!==token||!shown())return false;
  for(const [entry,state] of records){
   entry.state=state?.ok===true&&state.id===entry.offer.id&&state.category===entry.offer.category?state:{ok:false,code:state?.code??'storage'};
   rememberWallet(entry.state);
  }
  if(balanceRevision<0)balance.textContent='보유 코인 · 확인 불가';
  loading=false;paint();return true;
 }
 async function run(entry){
  if(busy||loading||!shown()||entry.action.disabled)return;
  const {offer,name,state}=entry,owned=state.owned===true,price=owned?state.paid:approvedPrice(entry),action=owned?'sell':'buy';
  if(!money(price)||owned&&!saleEligible(state)||!owned&&state.owned!==false)return;
  busy=true;++token;paint();
  try{
   const accepted=await confirmInGame({doc,title:owned?name+'을(를) 판매할까요?':name+'을(를) 구매할까요?',
    message:format(price)+(owned?' 위드코인을 전액 돌려받아요.':' 위드코인을 사용해요.'),confirmLabel:owned?'판매하기':'구매하기'});
   if(!accepted||!shown())return;
   notice.textContent=owned?'판매 처리 중…':'구매 처리 중…';
   const result=await (owned?wallet?.sellHousingInterior?.(offer.id,price,state.cycle):wallet?.purchaseHousingInterior?.(offer.id,price));
   if(!permitted())return;
   if(result?.ok){
    rememberWallet(result);
    notice.textContent=result.duplicate?'이미 보유한 물품이에요.':owned?format(price)+' 위드코인을 돌려받았어요.':'구매했어요. 하우징에서 사용할 수 있어요.';
    if(!result.duplicate)try{onChanged?.({id:offer.id,category:offer.category,action,result});}catch{}
   }else notice.textContent=result?.code==='placed'?reclaimHint(offer.category):(failures[result?.code]??failures.storage);
  }catch{if(permitted())notice.textContent=failures.storage;}
  finally{busy=false;paint();if(shown())void refresh();}
 }
 balance.textContent='보유 코인 · 확인 중';paint();
 return {element:root,refresh,clearPreview:()=>previewSelection.clear(),dispose(){previewSelection.clear();disposed=true;++token;root.remove();}};
}

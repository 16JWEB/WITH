// Stage 4 · purchased cosmetics, legacy items stay owned.
import {PAID_FASHION_PRICES,paidFashion,FASHION_PURCHASES_ENABLED} from './with-fashion-products.js?v=2';
export const FASHION_PRICES=Object.freeze({'santa-hat':180,'winter-scarf':250,'pikachu-outfit':850,'pikachu-tail':280,'elsa-hair':450,'elsa-dress':900,'elsa-cape':400,'elsa-shoes':320,...PAID_FASHION_PRICES});
export const PIKACHU_SET=Object.freeze({id:'pikachu-preview-set',slot:'costume',name:'피카츄 풀세트',icon:'⚡',description:'피카츄 옷과 번개 꼬리를 동시에 착용하는 미리보기 전용 세트.',previewOnly:true});
export function fashionCatalog(items){const list=items.filter(i=>Object.hasOwn(FASHION_PRICES,i.id)).map(i=>({...i,price:FASHION_PRICES[i.id]}));if(list.some(i=>i.id==='pikachu-outfit')&&list.some(i=>i.id==='pikachu-tail'))list.unshift(PIKACHU_SET);return list;}
export function fittingVisible(item,state){if(item.id===PIKACHU_SET.id)return state.costume==='pikachu-outfit'&&state.back==='pikachu-tail';const suit=state.costume==='pikachu-outfit',dress=state.costume==='elsa-dress',pika=item.id==='pikachu-outfit'||item.id==='pikachu-tail',elsa=item.id.startsWith('elsa-');return state[item.slot]===item.id&&(!suit||pika||item.slot==='effect'||item.slot==='back'&&!elsa)&&(!dress||!['neck','top','bottom'].includes(item.slot));}
export function fittingToggle(state,item){const next={...state};if(item.id===PIKACHU_SET.id){if(fittingVisible(item,state)){delete next.costume;delete next.back;}else{next.costume='pikachu-outfit';next.back='pikachu-tail';}return next;}if(fittingVisible(item,state)){delete next[item.slot];return next;}
 if(next.costume==='pikachu-outfit'&&!['pikachu-outfit','pikachu-tail'].includes(item.id)&&item.slot!=='effect')delete next.costume;
 if(next.costume==='elsa-dress'&&['neck','top','bottom'].includes(item.slot))delete next.costume;
 next[item.slot]=item.id;return next;
}
export function createFashionShop({items,slots,canAccess,canOpen,previewSection,onOpen,onClose,onFit,getEquipped,ownership={has:()=>false,ready:false,refresh:async()=>{},subscribe:()=>{}},wallet}){
 const products=fashionCatalog(items),categories=[['all','전체'],...(products.some(p=>p.id.startsWith('pikachu-'))?[['pikachu','피카츄']]:[]),...slots.filter(([id])=>products.some(p=>p.slot===id))],initialParent=previewSection.parentElement;
 const style=document.createElement('style');style.textContent=`
 #fashionShop{color:#443b39;background:#fff9f1;border:1px solid #c9a66a;border-radius:17px;padding:14px;width:min(850px,calc(100vw - 22px));max-width:calc(100vw - 22px);max-height:calc(100dvh - 18px);overflow:auto;box-sizing:border-box;box-shadow:0 15px 55px #201a2480}
 #fashionShop::backdrop{background:#251d2b99}#fashionShop header{display:flex;justify-content:space-between;align-items:center;gap:10px;position:static;background:none;padding:0;border:none}
 #fashionShop h2{font:700 21px Georgia,serif;color:#315046;margin:0}#fashionShop h3{font-size:13px;margin:6px 0}
 #fashionShop p{font-size:12px;line-height:1.45;margin:6px 0;color:#655650}#fashionShop button{color:#493c3b;background:#f5e7df;border:1px solid #cdb2a4;border-radius:8px;padding:7px 9px;min-height:38px;font-size:12px;touch-action:manipulation}
 #fashionShop button[aria-pressed=true]{background:#dcd0ec;border-color:#886db6;color:#45345e}#fashionShop button:disabled{opacity:.55;cursor:default}
 #fashionShop .fashion-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:13px;align-items:start}#fashionShop .fashion-layout>section{min-width:0}
 #fashionShop .avatar-preview{position:relative;height:clamp(180px,42dvh,340px);overflow:hidden;border:1px solid #beaaa0;border-radius:12px;background:#31445a;touch-action:none}
 #fashionShop .avatar-preview canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}#fashionShop .avatar-preview canvas[hidden]{display:none}
 #fashionShop .preview-tools{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-top:5px}#fashionShop .preview-tools button{padding:4px;min-height:35px}
 #fashionShop .fashion-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:5px 0 8px}#fashionShop .fashion-tabs button{min-height:34px;padding:4px 10px}
 #fashionShop .fashion-products{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#fashionShop .fashion-product{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;min-width:0;overflow-wrap:anywhere;background:#fffdf8;padding:8px}
 #fashionShop .fashion-product strong{font-size:12px}#fashionShop .fashion-product small{font-size:11px;color:#635453}#fashionShop .fashion-price{display:flex;align-items:center;gap:3px;color:#805b20;font-weight:700;font-size:12px}#fashionShop .fashion-price img{width:16px;height:16px}
 #fashionShop .fashion-detail{margin:8px 0;border:1px solid #e1ceba;border-radius:9px;padding:8px;background:#fcf0e5;min-height:66px}#fashionShop .fashion-actions{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}#fashionShop .fashion-buy{width:100%;background:#e9dfca}
 #fashionShop .fashion-balance{display:flex;justify-content:space-between;gap:8px;background:#f4ead1;padding:8px;border-radius:8px;color:#76541e;margin:7px 0;font-weight:700}#fashionConfirm{width:min(360px,calc(100vw - 28px));box-sizing:border-box;color:#493c3b;background:#fff9f1;border:1px solid #c9a66a;border-radius:14px;padding:15px}#fashionConfirm::backdrop{background:#241b2c99}#fashionConfirm button{min-height:40px;padding:7px 14px;border:1px solid #bca48c;border-radius:8px;background:#f3e4da;color:#493c3b;margin-right:6px}#fashionConfirm button:disabled{opacity:.5}
 #fashionShop .fashion-status{font-size:11px;color:#57476c;min-height:16px}#fashionShopToggle{display:block;margin-top:5px;padding:5px 8px;min-height:32px;font-size:11px;font-weight:750;pointer-events:auto;touch-action:manipulation;white-space:nowrap;background:#71516c;color:#fff4e9;border:1px solid #d2b17a;border-radius:8px}
 @media(max-width:650px) and (orientation:portrait){#fashionShop{padding:10px}#fashionShop .fashion-layout{grid-template-columns:1fr;gap:5px}#fashionShop .avatar-preview{height:clamp(155px,29dvh,250px)}#fashionShop .fashion-product{min-height:65px}}
 @media(max-height:480px) and (orientation:landscape){#fashionShop{padding:8px}#fashionShop .avatar-preview{height:clamp(125px,40dvh,210px)}#fashionShop .fashion-layout{gap:7px}#fashionShop .fashion-product{padding:4px}}
 `;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='fashionShop';dialog.setAttribute('aria-labelledby','fashionTitle');
 dialog.innerHTML='<header><div><h2 id="fashionTitle">WITH FASHION</h2><p>위드패션 · 착용 미리보기 전용</p></div><button type="button" data-close>닫기</button></header><div class="fashion-layout"><section data-fitting></section><section><div class="fashion-balance"><span>보유 위드코인</span><strong data-balance>—</strong></div><h3>부위별 상품</h3><div class="fashion-tabs" role="group" aria-label="상품 분류"></div><div class="fashion-products"></div><div class="fashion-detail" aria-live="polite">상품을 선택해 착용해 보세요.</div><button class="fashion-buy" disabled type="button">상품을 선택하세요</button><p class="fashion-purchase-status" role="status"></p></section></div><p>현재는 착용 미리보기만 가능합니다. 구매와 코인 차감은 중단되어 있으며 기존 보유 아이템과 코디는 유지됩니다.</p>';
 document.body.append(dialog);
 const panel=dialog.querySelector('[data-fitting]'),tabs=dialog.querySelector('.fashion-tabs'),grid=dialog.querySelector('.fashion-products'),detail=dialog.querySelector('.fashion-detail');
 const actions=document.createElement('div');actions.className='fashion-actions';
 const status=document.createElement('p');status.className='fashion-status';status.setAttribute('role','status');
 const toggle=document.createElement('button');toggle.type='button';toggle.id='fashionShopToggle';toggle.textContent='패션 상품';toggle.setAttribute('aria-haspopup','dialog');toggle.setAttribute('aria-controls','fashionShop');toggle.setAttribute('aria-expanded','false');
 let category='all',selected=null,state={},busy=false,confirmProduct=null;
 const buy=dialog.querySelector('.fashion-buy'),balance=dialog.querySelector('[data-balance]'),purchaseStatus=dialog.querySelector('.fashion-purchase-status');
 const confirmation=document.createElement('dialog');confirmation.id='fashionConfirm';confirmation.setAttribute('aria-label','상품 구매 확인');confirmation.innerHTML='<h3>상품 구매 확인</h3><p data-summary></p><p data-after></p><button type="button" data-yes>구매 확정</button><button type="button" data-no>취소</button>';document.body.append(confirmation);
 const yes=confirmation.querySelector('[data-yes]'),no=confirmation.querySelector('[data-no]');
 const format=n=>Number.isSafeInteger(n)?n.toLocaleString('ko-KR')+' WC':'—';
 const owned=p=>!p.previewOnly&&(!paidFashion(p.id)||ownership.has(p.id));
 function refreshPurchase(){const s=wallet?.snapshot;balance.textContent=s?.available?format(s.balance):'—';if(!FASHION_PURCHASES_ENABLED||selected?.previewOnly){buy.disabled=true;buy.textContent='미리보기 전용 · 구매 준비 중';return;}buy.disabled=busy||!selected||owned(selected)||!ownership.ready||!s?.available||!canAccess();buy.textContent=busy?'구매 처리 중…':!selected?'상품을 선택하세요':owned(selected)?'보유 중 · 인벤토리에서 장착':!ownership.ready||!s?.available?'지갑 확인 중 · 구매 불가':'구매하기 · '+format(selected.price);}
 buy.onclick=()=>{if(!FASHION_PURCHASES_ENABLED||selected?.previewOnly||busy||!canAccess()||!dialog.open||!selected||owned(selected)||!ownership.ready)return;const s=wallet?.snapshot;if(!s?.available){purchaseStatus.textContent='지갑을 확인할 수 없습니다.';return;}if(s.balance<selected.price){purchaseStatus.textContent='위드코인이 '+format(selected.price-s.balance)+' 부족합니다.';return;}confirmProduct=selected;confirmation.querySelector('[data-summary]').textContent=selected.name+' · '+format(selected.price);confirmation.querySelector('[data-after]').textContent='구매 후 예상 잔액: '+format(s.balance-selected.price);confirmation.showModal();};
 no.onclick=()=>{if(!busy)confirmation.close();};
 confirmation.addEventListener('cancel',e=>{if(busy)e.preventDefault();});confirmation.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&busy)e.preventDefault();});confirmation.addEventListener('keyup',e=>e.stopPropagation());
 confirmation.addEventListener('close',()=>{if(!busy&&!confirmation.open)confirmProduct=null;});
 yes.onclick=async()=>{if(!FASHION_PURCHASES_ENABLED||confirmProduct?.previewOnly||busy||!confirmation.open||!dialog.open||!canAccess()||!confirmProduct)return;const p=confirmProduct;busy=true;yes.disabled=no.disabled=true;refreshPurchase();
  try{const r=await wallet.purchaseFashion(p.id);if(r.ok){await ownership.refresh();purchaseStatus.textContent=!ownership.ready?'구매 기록 저장됨 · 다시 열어 보유 상태를 확인해 주세요.':r.duplicate?'이미 보유한 상품입니다. 추가 차감되지 않았습니다.':'구매 완료! 인벤토리에서 장착할 수 있습니다.';}else{purchaseStatus.textContent=({insufficient:'위드코인이 부족합니다.',denied:'관리자 접근이 종료되었습니다.',storage:'저장 오류 · 다시 확인해 주세요.',corrupt:'지갑 기록 오류 · 구매 중단'})[r.code]||'구매 실패';await wallet.refresh();}}
  catch(e){purchaseStatus.textContent='구매 결과 확인 실패 · 다시 열어 보유 상태를 확인해 주세요.';console.warn(e);}finally{busy=false;yes.disabled=no.disabled=false;if(confirmation.open)confirmation.close();confirmProduct=null;render();}
 };
 ownership.subscribe(()=>{if(dialog.open)render();});wallet?.subscribe(()=>{if(dialog.open)refreshPurchase();});
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
 actions.append(button('기본 외형',()=>{if(!canAccess())return;state={};apply();}),button('현재 코디',()=>{if(!canAccess())return;state={...getEquipped()};apply();}));
 panel.append(actions,status);
 function apply(){try{onFit({...state});status.textContent='착용 중: '+(products.filter(p=>!p.previewOnly&&fittingVisible(p,state)).map(p=>p.name).join(' · ')||'기본 외형');}catch(error){status.textContent='미리보기 오류 · 다시 선택해 주세요.';console.warn('Fashion fitting unavailable',error);}render();}
 function price(p){const v=document.createElement('span');v.className='fashion-price';if(!FASHION_PURCHASES_ENABLED||p.previewOnly){v.textContent='미리보기 전용';return v;}const coin=document.createElement('img');coin.src='./with-coin-admin.svg?v=1';coin.alt='';v.append(coin,p.price.toLocaleString('ko-KR')+' WC');return v;}
 function render(){for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.category===category));grid.replaceChildren();
  for(const p of products.filter(p=>category==='all'||p.slot===category||(category==='pikachu'&&p.id.startsWith('pikachu-')))){const b=button('',()=>{if(!canAccess()||!dialog.open)return;selected=p;state=fittingToggle(state,p);apply();});b.className='fashion-product';const on=fittingVisible(p,state);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',p.name+' '+(FASHION_PURCHASES_ENABLED&&!p.previewOnly?p.price+' 위드코인 ':'')+(on?'미리보기 해제':'미리 착용'));
   const name=document.createElement('strong');name.textContent=p.icon+' '+p.name;const label=document.createElement('small');label.textContent=(p.previewOnly?'세트 체험':owned(p)?'보유 중':'미보유')+' · '+(on?'미리 착용 중':'착용해 보기');b.append(name,price(p),label);grid.append(b);}
  detail.replaceChildren();if(selected){const title=document.createElement('strong');title.textContent=selected.name;const desc=document.createElement('p');desc.textContent=selected.description;detail.append(title,price(selected),desc);}else detail.textContent='상품을 선택해 착용해 보세요.';refreshPurchase();
 }
 for(const [id,name] of categories){const b=button(name,()=>{category=id;render();});b.dataset.category=id;tabs.append(b);}
 function open(){if(!canAccess()||!canOpen()||dialog.open)return;state={...getEquipped()};category='all';selected=null;purchaseStatus.textContent='';panel.prepend(previewSection);void ownership.refresh();void wallet?.refresh();try{dialog.showModal();toggle.setAttribute('aria-expanded','true');onOpen({...state});apply();}catch(error){console.warn('Fashion shop unavailable',error);if(dialog.open)dialog.close();else initialParent.prepend(previewSection);}}
 function close(){if(busy)return;if(confirmation.open){confirmation.close();return;}if(dialog.open)dialog.close();}
 dialog.querySelector('[data-close]').onclick=close;toggle.onclick=open;
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{if(confirmation.open)confirmation.close();onClose();initialParent.prepend(previewSection);toggle.setAttribute('aria-expanded','false');state={};});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});
 dialog.addEventListener('keyup',e=>e.stopPropagation());
 return {dialog,toggle,open,close};
}

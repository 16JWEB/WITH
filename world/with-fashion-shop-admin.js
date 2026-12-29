import {ROYAL_FAN_ITEM,ROYAL_FAN_OPTIONS,ROYAL_FAN_STYLES,royalFanStyle,styleRoyalFan} from './royal-fan-selection.mjs?v=fan-ab-persist1';
import {setFashionIcon} from './fashion-item-icons.mjs?v=1';
// Stage 4 · purchased cosmetics, legacy items stay owned.
import {PAID_FASHION_PRICES,paidFashion,FASHION_PURCHASES_ENABLED} from './with-fashion-products.js?v=dino-release-296';
// Original Santa hat and winter scarf are gifts, not shop products.
export const FASHION_PRICES=Object.freeze({...PAID_FASHION_PRICES});
export const PIKACHU_SET=Object.freeze({id:'pikachu-preview-set',slot:'costume',name:'피카츄 풀세트',icon:'⚡',description:'피카츄 옷과 번개 꼬리를 동시에 착용하는 세트.',previewOnly:false});
export const MOJIRI_PARTS=Object.freeze({head:'mojiri-hair',face:'mojiri-marker',top:'mojiri-top',bottom:'mojiri-bottom',feet:'mojiri-feet'});
export const MOJIRI_SET=Object.freeze({id:'mojiri-preview-set',slot:'costume',name:'모지리 풀세트',icon:'🧥',description:'바가지 머리, 마커 분장, 재킷과 체크 셔츠, 베이지 반바지, 검은 양말과 신발을 동시에 착용합니다.',previewOnly:false});
export const ELSA_PARTS=Object.freeze({head:'elsa-hair',costume:'elsa-dress',back:'elsa-cape',feet:'elsa-shoes'});
export const ELSA_SET=Object.freeze({id:'elsa-preview-set',slot:'costume',name:'엘사 풀세트',icon:'❄️',description:'엘사 땋은 머리, 크리스탈 드레스, 눈꽃 망토와 얼음 구두를 동시에 착용합니다.',previewOnly:false});
export const ROYAL_PARTS=Object.freeze({head:'royal-hat',costume:'royal-robe',feet:'royal-shoes',hands:'royal-fan'});
export const ROYAL_SET=Object.freeze({id:'royal-preview-set',slot:'costume',name:'임금님 우사기 풀세트',icon:'👑',description:'익선관·곤룡포·목화·황금 사군자 접부채.',previewOnly:false});
export const GAMST_PARTS=Object.freeze({face:'gamst-goggles',hands:'gamst-watergun'});
export const GAMST_SET=Object.freeze({id:'gamst-preview-set',slot:'costume',name:'감스트 우사기 풀세트',icon:'🥽',description:'감스트 물안경과 물총을 동시에 착용하는 세트.',previewOnly:false});
export const MOON_PARTS=Object.freeze({head:'moon-hair',hands:'moon-wand',top:'moon-blouse',bottom:'moon-skirt',feet:'moon-boots'});
export const MOON_SET=Object.freeze({id:'moon-preview-set',slot:'costume',name:'세일러문 풀세트',icon:'🌙',description:'헤어, 연보라 크리스탈 문 스틱, 블라우스, 치마, 부츠 5종.',previewOnly:false});
export const CHRISTMAS_PARTS=Object.freeze({head:'santa-hat',neck:'winter-scarf'});
export const CHRISTMAS_SET=Object.freeze({id:'christmas-preview-set',slot:'costume',name:'크리스마스 세트',icon:'🎄',description:'산타 모자와 크리스마스 목도리를 함께 착용하는 세트.',previewOnly:false});
// Planned set pricing. Receipts, not free test inventory or currently fitted items, determine the deduction.
export const FASHION_SET_PARTS=Object.freeze({'royal-preview-set':Object.freeze(Object.values(ROYAL_PARTS)),'gamst-preview-set':Object.freeze(Object.values(GAMST_PARTS)),'moon-preview-set':Object.freeze(Object.values(MOON_PARTS)),'pikachu-preview-set':Object.freeze(['pikachu-outfit','pikachu-tail']),'mojiri-preview-set':Object.freeze(Object.values(MOJIRI_PARTS)),'elsa-preview-set':Object.freeze(Object.values(ELSA_PARTS))});
// Navigation includes free gifts without adding them to the purchasable bundle table.
export const FASHION_MENU_SET_PARTS=Object.freeze({...FASHION_SET_PARTS,[CHRISTMAS_SET.id]:Object.freeze(Object.values(CHRISTMAS_PARTS))});
// No bundle discount: the set price is always the sum of current component prices.
export const FASHION_SET_PRICES=Object.freeze(Object.fromEntries(Object.entries(FASHION_SET_PARTS).map(([id,parts])=>[id,parts.reduce((sum,p)=>sum+FASHION_PRICES[p],0)])));
export function fashionSetQuote(id,hasPurchased=()=>false){
 const parts=FASHION_SET_PARTS[id];if(!parts)return null;
 const purchased=parts.filter(p=>hasPurchased(p)===true),remaining=parts.filter(p=>!purchased.includes(p)),base=FASHION_SET_PRICES[id];
 const deduction=purchased.reduce((n,p)=>n+FASHION_PRICES[p],0),individualTotal=parts.reduce((n,p)=>n+FASHION_PRICES[p],0);
 return {base,individualTotal,deduction,price:remaining.length?Math.max(0,base-deduction):0,purchased,remaining,complete:remaining.length===0};
}
export function fashionCatalog(items,{allowMoon=false,allowRoyal=false}={}){const list=items.filter(i=>allowRoyal||!i.id.startsWith('royal-')).filter(i=>allowMoon||!i.id.startsWith('moon-')).filter(i=>Object.hasOwn(FASHION_PRICES,i.id)||Object.values(MOJIRI_PARTS).includes(i.id)).map(i=>Object.values(MOJIRI_PARTS).includes(i.id)?{...i,price:FASHION_PRICES[i.id],previewOnly:false}:{...i,price:FASHION_PRICES[i.id]});if(list.some(i=>i.id==='pikachu-outfit')&&list.some(i=>i.id==='pikachu-tail'))list.unshift({...PIKACHU_SET,price:FASHION_SET_PRICES[PIKACHU_SET.id]});if(Object.entries(MOJIRI_PARTS).every(([slot,id])=>list.some(i=>i.id===id&&i.slot===slot)))list.unshift({...MOJIRI_SET,price:FASHION_SET_PRICES[MOJIRI_SET.id]});if(Object.entries(ELSA_PARTS).every(([slot,id])=>list.some(i=>i.id===id&&i.slot===slot)))list.unshift({...ELSA_SET,price:FASHION_SET_PRICES[ELSA_SET.id]});if(allowMoon&&Object.entries(MOON_PARTS).every(([slot,id])=>list.some(i=>i.id===id&&i.slot===slot)))list.unshift({...MOON_SET,price:FASHION_SET_PRICES[MOON_SET.id]});if(Object.entries(GAMST_PARTS).every(([slot,id])=>list.some(i=>i.id===id&&i.slot===slot)))list.unshift({...GAMST_SET,price:FASHION_SET_PRICES[GAMST_SET.id]});if(allowRoyal&&Object.values(ROYAL_PARTS).every(id=>list.some(i=>i.id===id)))list.unshift({...ROYAL_SET,price:FASHION_SET_PRICES[ROYAL_SET.id]});const dino=list.find(i=>i.id==='usagi-dino-original');if(dino)dino.name='공룡 세트';const gifts=Object.values(CHRISTMAS_PARTS).map(id=>items.find(i=>i.id===id));if(gifts.every(Boolean))list.push({...CHRISTMAS_SET,price:0},...gifts.map(i=>({...i,price:0})));return list;}
export function fittingVisible(item,state){if(['usagi-dino-original','usagi-mint-dino'].includes(state.costume)&&item.id!==state.costume&&!['hands','accessory','effect'].includes(item.slot))return false;if(item.id===ROYAL_SET.id)return Object.entries(ROYAL_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===GAMST_SET.id)return state.costume!=='pikachu-outfit'&&Object.entries(GAMST_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===MOON_SET.id)return !state.costume&&Object.entries(MOON_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===CHRISTMAS_SET.id)return !['pikachu-outfit','elsa-dress'].includes(state.costume)&&Object.entries(CHRISTMAS_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===ELSA_SET.id)return Object.entries(ELSA_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===MOJIRI_SET.id)return !state.costume&&Object.entries(MOJIRI_PARTS).every(([slot,id])=>state[slot]===id);if(item.id===PIKACHU_SET.id)return state.costume==='pikachu-outfit'&&state.back==='pikachu-tail';const suit=state.costume==='pikachu-outfit',dress=state.costume==='elsa-dress',pika=item.id==='pikachu-outfit'||item.id==='pikachu-tail',elsa=item.id.startsWith('elsa-');return state[item.slot]===item.id&&(!suit||item.id==='royal-fan'||pika||item.slot==='effect'||item.slot==='back'&&!elsa)&&(!dress||!['neck','top','bottom'].includes(item.slot));}
export function fittingToggle(state,item){const next={...state};if(['usagi-dino-original','usagi-mint-dino'].includes(next.costume)&&item.id!==next.costume&&!['hands','accessory','effect'].includes(item.slot))delete next.costume;if(item.id===ROYAL_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(ROYAL_PARTS))if(next[slot]===id)delete next[slot];}else{for(const slot of ['face','neck','top','bottom','back'])delete next[slot];Object.assign(next,ROYAL_PARTS);}return next;}if(item.id===GAMST_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(GAMST_PARTS))if(next[slot]===id)delete next[slot];}else{if(next.costume==='pikachu-outfit')delete next.costume;Object.assign(next,GAMST_PARTS);}return next;}if(item.id===MOON_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(MOON_PARTS))if(next[slot]===id)delete next[slot];}else{for(const slot of ['costume','face','neck','back'])delete next[slot];Object.assign(next,MOON_PARTS);}return next;}if(item.id===CHRISTMAS_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(CHRISTMAS_PARTS))if(next[slot]===id)delete next[slot];}else{if(['pikachu-outfit','elsa-dress'].includes(next.costume))delete next.costume;Object.assign(next,CHRISTMAS_PARTS);}return next;}if(item.id===ELSA_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(ELSA_PARTS))if(next[slot]===id)delete next[slot];}else{for(const slot of ['face','neck','top','bottom'])delete next[slot];Object.assign(next,ELSA_PARTS);}return next;}if(item.id===MOJIRI_SET.id){if(fittingVisible(item,state)){for(const [slot,id] of Object.entries(MOJIRI_PARTS))if(next[slot]===id)delete next[slot];}else{delete next.costume;delete next.neck;delete next.back;Object.assign(next,MOJIRI_PARTS);}return next;}if(item.id===PIKACHU_SET.id){if(fittingVisible(item,state)){delete next.costume;delete next.back;}else{next.costume='pikachu-outfit';next.back='pikachu-tail';}return next;}if(fittingVisible(item,state)){delete next[item.slot];return next;}
 if(next.costume==='pikachu-outfit'&&!['pikachu-outfit','pikachu-tail','royal-fan'].includes(item.id)&&item.slot!=='effect')delete next.costume;
 if(next.costume==='elsa-dress'&&['neck','top','bottom'].includes(item.slot))delete next.costume;
 next[item.slot]=item.id;return next;
}
export const FASHION_CATEGORIES=Object.freeze([['set','세트'],['head','머리'],['face','얼굴'],['neck','목'],['top','상의'],['bottom','하의'],['back','등'],['feet','신발'],['hands','손']].map(Object.freeze));
// Bundle entries only in Set; standalone one-piece costumes remain accessible under Top.
export function fashionCategoryProducts(products,category){return products.filter(p=>{const bundle=Object.hasOwn(FASHION_MENU_SET_PARTS,p.id);return category==='set'?(bundle||p.id==='usagi-dino-original'):!bundle&&!Object.values(CHRISTMAS_PARTS).includes(p.id)&&(p.slot===category||(category==='top'&&p.slot==='costume'));});}
export function createFashionShop({items,slots,canAccess,canOpen,previewSection,onOpen,onClose,onFit,getEquipped,onEquipRoyalFan=()=>false,allowMoon=false,allowRoyal=false,ownership={has:()=>false,hasPurchased:()=>false,ready:false,refresh:async()=>{},subscribe:()=>{}},wallet}){
 const products=fashionCatalog(items,{allowMoon,allowRoyal}),categories=FASHION_CATEGORIES,initialParent=previewSection.parentElement;
 const style=document.createElement('style');style.textContent=`
 #fashionShop{color:#443b39;background:#fff9f1;border:1px solid #c9a66a;border-radius:17px;padding:14px;width:min(850px,calc(100vw - 22px));max-width:calc(100vw - 22px);max-height:calc(100dvh - 18px);overflow:auto;box-sizing:border-box;box-shadow:0 15px 55px #201a2480}
 #fashionShop::backdrop{background:#251d2b99}#fashionShop header{display:flex;justify-content:space-between;align-items:center;gap:10px;position:static;background:none;padding:0;border:none}
 #fashionShop h2{font:700 21px Georgia,serif;color:#315046;margin:0}#fashionShop h3{font-size:13px;margin:6px 0}
 #fashionShop p{font-size:12px;line-height:1.45;margin:6px 0;color:#655650}#fashionShop button{color:#493c3b;background:#f5e7df;border:1px solid #cdb2a4;border-radius:8px;padding:7px 9px;min-height:38px;font-size:12px;touch-action:manipulation}
 #fashionShop button[aria-pressed=true]{background:#dcd0ec;border-color:#886db6;color:#45345e}#fashionShop button:disabled{opacity:.55;cursor:default}
 #fashionShop .fashion-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:13px;align-items:start}#fashionShop .fashion-layout>section{min-width:0}
 #fashionShop .avatar-preview{position:relative;height:clamp(180px,42dvh,340px);overflow:hidden;border:1px solid #beaaa0;border-radius:12px;background:#31445a;touch-action:none}
 #fashionShop .avatar-preview canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}#fashionShop .avatar-preview canvas[hidden]{display:none}
 #fashionShop .preview-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.35fr) repeat(2,minmax(0,2fr));gap:3px;margin-top:5px}#fashionShop .preview-tools button{padding:3px 0;min-height:36px;min-width:0;font-size:clamp(10px,2.9vw,12px);white-space:nowrap}#fashionShop .avatar-preview-section>.fashion-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:3px 0}#fashionShop .avatar-preview-section>.fashion-actions button{min-height:28px;padding:2px;font-size:11px}
 #fashionShop .fashion-tabs{display:flex;gap:4px;flex-wrap:wrap;margin:5px 0 8px}#fashionShop .fashion-tabs button{min-height:34px;padding:4px 10px}
 #fashionShop .fashion-tabs[hidden],#fashionShop .fashion-subnav[hidden]{display:none!important}
 #fashionShop .fashion-subnav{position:sticky;top:0;z-index:2;background:#fff9f1;display:flex;align-items:center;gap:8px;margin:5px 0 8px;padding:3px 0;flex-wrap:wrap}#fashionShop .fashion-product[data-full-set]{grid-column:1/-1}#fashionShop .fashion-subnav strong{font-size:13px;color:#45345e}
 #fashionShop .fashion-products{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#fashionShop .fashion-product{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;min-width:0;overflow-wrap:anywhere;background:#fffdf8;padding:8px}
 #fashionShop .fashion-fan-picker{display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin:2px 0;padding:3px 4px;border:1px solid #dbc5a5;border-radius:8px;min-width:0}
 #fashionShop .fashion-fan-picker[hidden]{display:none}
 #fashionShop .fashion-fan-options button[data-fan-style]{min-width:33px;min-height:33px;flex:0 0 33px;padding:2px;display:grid;place-items:center}
 #fashionShop .fan-style-chip{width:17px;height:17px;border-radius:4px;border:1px solid #ffffffa6;box-shadow:0 0 0 1px #32273d;display:block}
 #fashionShop .fashion-fan-options button[aria-pressed="true"]{outline:2px solid #5b3564;outline-offset:1px}
 #fashionShop .fashion-fan-controls button[data-fan-preview-pose],#fashionShop .fashion-fan-controls button[data-royal-fan-equip]{min-height:33px;font-size:11px}
 #fashionShop .fashion-fan-meta{flex-basis:100%}
 #fashionShop .fashion-fan-options,#fashionShop .fashion-fan-controls{display:flex;flex-wrap:wrap;gap:4px}
 #fashionShop .fashion-fan-options button,#fashionShop .fashion-fan-controls button{min-height:42px;padding:4px 6px;font-size:11px;white-space:normal}
 #fashionShop .fashion-fan-options button{flex:1 1 80px}
 #fashionShop .fashion-fan-options button[aria-pressed="true"],#fashionShop .fashion-fan-controls button[aria-pressed="true"]{background:#604468;color:white!important;border-color:#4d3456}
 #fashionShop .fashion-fan-meta{font-size:11px;margin:0;color:#634359}
 #fashionShop .fashion-product strong{font-size:12px}#fashionShop .fashion-product small{font-size:11px;color:#635453}#fashionShop .fashion-price{display:flex;align-items:center;gap:3px;color:#805b20;font-weight:700;font-size:12px}#fashionShop .fashion-price img{width:16px;height:16px}
 #fashionShop .fashion-detail{margin:8px 0;border:1px solid #e1ceba;border-radius:9px;padding:8px;background:#fcf0e5;min-height:66px}#fashionShop .fashion-actions{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}#fashionShop .fashion-buy{width:100%;background:#e9dfca}
 #fashionShop .fashion-balance{display:flex;justify-content:space-between;gap:8px;background:#f4ead1;padding:8px;border-radius:8px;color:#76541e;margin:7px 0;font-weight:700}#fashionConfirm{width:min(360px,calc(100vw - 28px));box-sizing:border-box;color:#493c3b;background:#fff9f1;border:1px solid #c9a66a;border-radius:14px;padding:15px}#fashionConfirm::backdrop{background:#241b2c99}#fashionConfirm button{min-height:40px;padding:7px 14px;border:1px solid #bca48c;border-radius:8px;background:#f3e4da;color:#493c3b;margin-right:6px}#fashionConfirm button:disabled{opacity:.5}
 #fashionShop .fashion-status{font-size:11px;color:#57476c;min-height:16px}#fashionShopToggle{display:block;margin-top:5px;padding:5px 8px;min-height:32px;font-size:11px;font-weight:750;pointer-events:auto;touch-action:manipulation;white-space:nowrap;background:#71516c;color:#fff4e9;border:1px solid #d2b17a;border-radius:8px}
 @media(max-width:650px) and (orientation:portrait){#fashionShop{padding:10px}#fashionShop .fashion-layout{grid-template-columns:1fr;gap:5px}#fashionShop .avatar-preview{height:clamp(155px,29dvh,250px)}#fashionShop .fashion-product{min-height:65px}}
 @media(max-height:480px) and (orientation:landscape){#fashionShop{padding:8px}#fashionShop .avatar-preview{height:clamp(125px,40dvh,210px)}#fashionShop .fashion-layout{gap:7px}#fashionShop .fashion-product{padding:4px}}

 /* The dialog and fitting area stay still; only the product pane scrolls. */
 #fashionShop[open]{display:flex;flex-direction:column;overflow:hidden;height:auto;max-height:calc(100dvh - 18px)}
 #fashionShop>header{flex:0 0 auto}
 #fashionShop .fashion-layout{flex:1 1 auto;min-height:0;align-items:stretch;overflow:hidden}
 #fashionShop [data-fitting]{min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
 #fashionShop .fashion-catalog-pane{min-height:0;min-width:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;padding:0 3px 4px 0}
 #fashionShop .fashion-footer{font-size:11px;margin-bottom:0}
 #fashionShop .fashion-catalog-scroll,#fashionShop .fashion-purchase-bar{display:contents}
 @media(orientation:landscape){
  #fashionShop .fashion-catalog-pane{display:flex;flex-direction:column;overflow:hidden;padding:0 2px 0 0;touch-action:auto}
  #fashionShop .fashion-catalog-scroll{display:block;flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin;padding:0 3px 4px 0}
  #fashionShop .fashion-purchase-bar{display:flex;flex:0 0 auto;flex-direction:column;gap:3px;background:#fff9f1;border-top:1px solid #e1ceba;padding:5px 0 0}
  #fashionShop .fashion-buy{min-height:44px;padding:6px 8px;line-height:1.2;white-space:normal;overflow-wrap:anywhere;font-weight:800}
  #fashionShop .fashion-buy:not(:disabled){background:#426b55;color:#fff;border-color:#315046}
  #fashionShop .fashion-purchase-status{margin:0;max-height:36px;overflow:auto;font-size:11px;line-height:1.3;overflow-wrap:anywhere}
  #fashionShop .fashion-purchase-status:empty{display:none}
  #fashionConfirm{max-height:calc(100dvh - 16px);overflow:auto}
  #fashionConfirm button{min-height:44px}
 }
 @media(max-width:650px) and (orientation:portrait){
  #fashionShop[open]{height:calc(100dvh - 18px)}
  #fashionShop .fashion-layout{display:flex;flex-direction:column;gap:7px}
  #fashionShop [data-fitting]{flex:0 0 auto;max-height:48dvh;overflow:auto;overscroll-behavior:contain;padding-bottom:5px;border-bottom:1px solid #e1ceba}
  #fashionShop .avatar-preview{height:clamp(115px,23dvh,210px)}
  #fashionShop .fashion-catalog-pane{flex:1 1 0;min-height:0}
  #fashionShop .fashion-actions{margin:4px 0}
  #fashionShop .fashion-status{margin:3px 0;min-height:0}
 }
 @media(max-height:480px) and (orientation:landscape){
  #fashionShop[open]{height:calc(100dvh - 18px)}
  #fashionShop .avatar-preview{height:clamp(96px,38dvh,190px)}
 }

 /* Fixed wallet and purchase bar in both orientations; only the middle catalog scrolls. */
 html body #fashionShop .fashion-catalog-pane{display:flex;flex-direction:column;overflow:hidden;touch-action:auto;min-height:0}
 html body #fashionShop .fashion-balance{position:relative;flex:0 0 auto;margin:2px 0 6px;padding:8px;overflow:visible;z-index:3;font-variant-numeric:tabular-nums}
 html body #fashionShop .fashion-catalog-scroll{display:block;flex:1 1 0;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;scrollbar-width:thin}
 html body #fashionShop .fashion-purchase-bar{display:flex;flex:0 0 auto;flex-direction:column;gap:3px;padding:6px 0 2px;border-top:1px solid #e1ceba}
 html body #fashionShop .fashion-buy,html body #fashionConfirm [data-yes]{position:relative;min-height:42px;font-weight:800;touch-action:manipulation;transition:transform .12s ease,box-shadow .12s ease,filter .12s ease}
 html body #fashionShop .fashion-buy:not(:disabled),html body #fashionConfirm [data-yes]:not(:disabled){background:linear-gradient(180deg,#fff1b5 0%,#edcb70 48%,#d9a642 100%);color:#55370e;border:1px solid #b68a3d;box-shadow:0 4px 0 #a77a33,0 5px 9px #8f632e30,inset 0 1px 0 #fff9dc}
 html body #fashionShop .fashion-buy:not(:disabled):active,html body #fashionConfirm [data-yes]:not(:disabled):active{transform:translateY(3px) scale(.99);box-shadow:0 1px 0 #a77a33,inset 0 2px 5px #90662a44;filter:brightness(.98)}
 html body #fashionShop .fashion-buy:disabled{opacity:.62;box-shadow:none}
 #fashionShop .fashion-coin-float{position:absolute;right:8px;top:5px;z-index:4;pointer-events:none;white-space:nowrap;font-size:14px;font-weight:900;color:#a83e37;background:#fff6df;border:1px solid #efcc94;border-radius:9px;padding:4px 8px;box-shadow:0 2px 7px #8a57332b;animation:fashionSpendFloat 1.45s ease-out forwards}
 @keyframes fashionSpendFloat{0%{opacity:0;transform:translateY(10px) scale(.86)}15%{opacity:1;transform:translateY(0) scale(1.05)}65%{opacity:1;transform:translateY(-20px)}100%{opacity:0;transform:translateY(-38px)}}
 #fashionShop [data-balance].fashion-balance-spent{animation:fashionBalancePulse .4s ease-out}
 @keyframes fashionBalancePulse{0%,100%{transform:scale(1)}45%{transform:scale(1.08);color:#a83e37}}
 @media(max-width:650px) and (orientation:portrait){
  html body #fashionShop [data-fitting]{max-height:40dvh}
  html body #fashionShop .avatar-preview{height:clamp(88px,20dvh,175px)}
 }
 @media(max-height:480px) and (orientation:landscape){html body #fashionShop .fashion-balance{padding:4px 7px;margin:0 0 4px}html body #fashionShop .fashion-buy{min-height:42px}}
 @media(prefers-reduced-motion:reduce){html body #fashionShop .fashion-buy,html body #fashionConfirm [data-yes]{transition:none}html body #fashionShop .fashion-buy:not(:disabled):active,html body #fashionConfirm [data-yes]:not(:disabled):active{transform:none}#fashionShop .fashion-coin-float,#fashionShop [data-balance].fashion-balance-spent{animation:none}#fashionShop .fashion-coin-float{top:100%}}
 `;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='fashionShop';dialog.setAttribute('aria-labelledby','fashionTitle');
 dialog.innerHTML='<header><div><h2 id="fashionTitle">WITH FASHION</h2><p>위드패션 · 착용 및 구매</p></div><button type="button" data-close>닫기</button></header><div class="fashion-layout"><section data-fitting></section><section class="fashion-catalog-pane" aria-label="상품 목록"><div class="fashion-balance"><span>보유 위드코인</span><strong data-balance aria-live="polite">—</strong></div><div class="fashion-catalog-scroll"><h3>세트 및 부위별 상품</h3><div class="fashion-tabs" role="group" aria-label="상품 분류"></div><div class="fashion-subnav" hidden><button type="button" data-set-back>‹ 이전 메뉴</button><strong data-set-title></strong></div><div class="fashion-products"></div><div class="fashion-detail" aria-live="polite">상품을 선택해 착용해 보세요.</div><p class="fashion-footer">세트 할인 없음 · 이미 보유한 부위는 재구매하지 않습니다. 기존 무료 아이템과 코디는 유지됩니다.</p></div><div class="fashion-purchase-bar"><button class="fashion-buy" disabled type="button">상품을 선택하세요</button><p class="fashion-purchase-status" role="status"></p></div></section></div>';
 document.body.append(dialog);
 const panel=dialog.querySelector('[data-fitting]'),tabs=dialog.querySelector('.fashion-tabs'),grid=dialog.querySelector('.fashion-products'),detail=dialog.querySelector('.fashion-detail');
 const actions=document.createElement('div');actions.className='fashion-actions';const previewTools=previewSection.querySelector('.preview-tools');
 const fanPicker=document.createElement('div');fanPicker.className='fashion-fan-picker';fanPicker.hidden=true;previewSection.append(fanPicker);
 const status=document.createElement('p');status.className='fashion-status';status.setAttribute('role','status');
 const toggle=document.createElement('button');toggle.type='button';toggle.id='fashionShopToggle';toggle.textContent='패션 상품';toggle.setAttribute('aria-haspopup','dialog');toggle.setAttribute('aria-controls','fashionShop');toggle.setAttribute('aria-expanded','false');
 let category='set',openedSet=null,selected=null,state={},busy=false,confirmProduct=null,fanPose=null;
 const buy=dialog.querySelector('.fashion-buy'),balance=dialog.querySelector('[data-balance]'),purchaseStatus=dialog.querySelector('.fashion-purchase-status');
 const confirmation=document.createElement('dialog');confirmation.id='fashionConfirm';confirmation.setAttribute('aria-label','상품 구매 확인');confirmation.innerHTML='<h3>상품 구매 확인</h3><p data-summary></p><p data-after></p><button type="button" data-yes>구매 확정</button><button type="button" data-no>취소</button>';document.body.append(confirmation);
 const yes=confirmation.querySelector('[data-yes]'),no=confirmation.querySelector('[data-no]');
 const format=n=>Number.isSafeInteger(n)?n.toLocaleString('ko-KR')+' WC':'—';
 let spendTimer=null;
 function showCoinSpend(amount){
  if(!dialog.open||!Number.isSafeInteger(amount)||amount<=0)return;
  const host=balance.parentElement;host.querySelector('.fashion-coin-float')?.remove();
  if(spendTimer!==null)clearTimeout(spendTimer);
  const floating=document.createElement('span');floating.className='fashion-coin-float';floating.setAttribute('aria-hidden','true');floating.textContent='−'+format(amount);host.append(floating);
  balance.classList.remove('fashion-balance-spent');void balance.offsetWidth;balance.classList.add('fashion-balance-spent');
  spendTimer=setTimeout(()=>{floating.remove();balance.classList.remove('fashion-balance-spent');spendTimer=null;},1600);
 }
 const giftOnly=p=>!!p&&['christmas-preview-set','santa-hat','winter-scarf'].includes(p.id);
 const owned=p=>{if(p.id===CHRISTMAS_SET.id)return Object.values(CHRISTMAS_PARTS).every(id=>ownership.has(id));const q=quote(p);return q? q.complete:ownership.has(p.id);};
 const payable=p=>quote(p)?.price??p.price;
 function refreshPurchase(){const s=wallet?.snapshot;balance.textContent=s?.available?format(s.balance):'—';if(giftOnly(selected)){buy.disabled=true;buy.textContent=owned(selected)?'선물 보유 중':'크리스마스 트리 앞 선물상자에서 획득';return;}if(!FASHION_PURCHASES_ENABLED||selected?.previewOnly){buy.disabled=true;buy.textContent='미리보기 전용 · 구매 준비 중';return;}buy.disabled=busy||!selected||owned(selected)||!ownership.ready||!s?.available||!canAccess();buy.textContent=busy?'구매 처리 중…':!selected?'상품을 선택하세요':owned(selected)?selected.id===ROYAL_FAN_ITEM?'보유 중 · 디자인 무료 변경':'보유 중 · 인벤토리에서 장착':!ownership.ready||!s?.available?'지갑 확인 중 · 구매 불가':'구매하기 · '+format(payable(selected));}
 buy.onclick=()=>{if(giftOnly(selected)||!FASHION_PURCHASES_ENABLED||selected?.previewOnly||busy||!canAccess()||!dialog.open||!selected||owned(selected)||!ownership.ready)return;const s=wallet?.snapshot;if(!s?.available){purchaseStatus.textContent='지갑을 확인할 수 없습니다.';return;}const cost=payable(selected);if(s.balance<cost){purchaseStatus.textContent='위드코인이 '+format(cost-s.balance)+' 부족합니다.';return;}confirmProduct={...selected,confirmedPrice:cost};confirmation.querySelector('[data-summary]').textContent=selected.name+' · '+format(cost);confirmation.querySelector('[data-after]').textContent='구매 후 예상 잔액: '+format(s.balance-cost);confirmation.showModal();};
 no.onclick=()=>{if(!busy)confirmation.close();};
 confirmation.addEventListener('cancel',e=>{if(busy)e.preventDefault();});confirmation.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&busy)e.preventDefault();});confirmation.addEventListener('keyup',e=>e.stopPropagation());
 confirmation.addEventListener('close',()=>{if(!busy&&!confirmation.open)confirmProduct=null;});
 yes.onclick=async()=>{if(giftOnly(confirmProduct)||!FASHION_PURCHASES_ENABLED||confirmProduct?.previewOnly||busy||!confirmation.open||!dialog.open||!canAccess()||!confirmProduct)return;const p=confirmProduct;busy=true;yes.disabled=no.disabled=true;refreshPurchase();
  try{const r=await wallet.purchaseFashion(p.id,p.confirmedPrice);if(r.ok){if(!r.duplicate&&r.amount>0){if(confirmation.open)confirmation.close();refreshPurchase();showCoinSpend(r.amount);}await ownership.refresh();purchaseStatus.textContent=!ownership.ready?'구매 기록 저장됨 · 다시 열어 보유 상태를 확인해 주세요.':r.duplicate?'이미 보유한 상품입니다. 추가 차감되지 않았습니다.':'구매 완료! 인벤토리에서 장착할 수 있습니다.';}else{purchaseStatus.textContent=({insufficient:'위드코인이 부족합니다.',denied:'월드 접근이 종료되었습니다.','price-changed':'보유 상태가 변경되었습니다. 가격을 확인해 다시 구매하세요.',storage:'저장 오류 · 다시 확인해 주세요.',corrupt:'지갑 기록 오류 · 구매 중단'})[r.code]||'구매 실패';await wallet.refresh();}}
  catch(e){purchaseStatus.textContent='구매 결과 확인 실패 · 다시 열어 보유 상태를 확인해 주세요.';console.warn(e);}finally{busy=false;yes.disabled=no.disabled=false;if(confirmation.open)confirmation.close();confirmProduct=null;render();}
 };
 ownership.subscribe(()=>{if(dialog.open)render();});wallet?.subscribe(()=>{if(dialog.open)refreshPurchase();});
 function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;}
 actions.append(button('모두 해제',()=>{if(!canAccess())return;state={};fanPose=null;apply();}),button('현재 코디',()=>{if(!canAccess())return;state={...getEquipped()};fanPose=null;apply();}));
 panel.append(actions,status);
 function apply(){try{onFit({...state,royalFanPreviewPose:fanPose});status.textContent='착용 중: '+(items.filter(p=>fittingVisible(p,state)).map(p=>p.id===ROYAL_FAN_ITEM?ROYAL_FAN_STYLES[royalFanStyle(state.royalFanStyle)]:p.name).join(' · ')||'기본 외형');}catch(error){status.textContent='미리보기 오류 · 다시 선택해 주세요.';console.warn('Fashion fitting unavailable',error);}render();}
 function quote(p){return fashionSetQuote(p.id,id=>ownership.ready&&ownership.has(id)===true);}
 function price(p){const v=document.createElement('span');v.className='fashion-price';if(giftOnly(p)){v.textContent=owned(p)?'무료 선물 · 보유 중':'무료 선물 · 트리 앞 상자';return v;}const q=quote(p);
  if(q?.complete){v.textContent='전체 보유 · '+format(q.base);return v;}if(!q&&owned(p)){v.textContent='보유 중 · '+format(p.price);return v;}
  const coin=document.createElement('img');coin.src='./with-coin-admin.svg?v=1';coin.alt='';
  v.append(coin,format(q?.price??p.price)+((!FASHION_PURCHASES_ENABLED||p.previewOnly)?' (예정)':''));

  return v;
 }
 function setDetails(p){if(giftOnly(p))return null;const q=quote(p);if(!q)return null;const box=document.createElement('div');box.style.cssText='border-top:1px solid #e1ceba;padding-top:6px;margin-top:6px';
  for(const label of ['개별 합계: '+format(q.individualTotal),'풀세트 기본가: '+format(q.base),ownership.ready?'이미 보유한 구성품: '+format(q.deduction):'구매 기록 확인 중', '남은 구성품: '+q.remaining.length+' / '+(q.remaining.length+q.purchased.length),q.complete?'모든 구성품 보유':'남은 구성품 구매가: '+format(q.price)]){const row=document.createElement('p');row.textContent=label;box.append(row);}return box;
 }
 function resetCatalogScroll(){dialog.querySelector('.fashion-catalog-pane').scrollTop=0;dialog.querySelector('.fashion-catalog-scroll').scrollTop=0;}
 function backToSets(){if(busy)return;openedSet=null;category='set';selected=null;purchaseStatus.textContent='';render();resetCatalogScroll();}
 dialog.querySelector('[data-set-back]').onclick=backToSets;
 function renderRoyalFanControls(){
  const wrap=fanPicker,product=products.find(p=>p.id===ROYAL_FAN_ITEM);
  wrap.replaceChildren();
  wrap.hidden=!product||(selected?.id!==ROYAL_FAN_ITEM&&!(category==='hands'&&state.hands===ROYAL_FAN_ITEM));
  if(wrap.hidden)return;
  const options=document.createElement('div');options.className='fashion-fan-options';options.setAttribute('role','group');options.setAttribute('aria-label','접부채 디자인');
  const allowed=()=>canAccess()&&dialog.open&&!busy;
  const chosen=royalFanStyle(state.royalFanStyle),fitted=state.hands===ROYAL_FAN_ITEM;
  for(const {id,label,color} of ROYAL_FAN_OPTIONS){
   const b=button('',()=>{
    if(!allowed())return;
    const prior=document.activeElement===b;
    selected=product;purchaseStatus.textContent='';state=styleRoyalFan(state,id);fanPose??='open';apply();
    if(prior)fanPicker.querySelector('button[data-fan-style="'+id+'"]')?.focus({preventScroll:true});
   });
   b.dataset.fanStyle=id;b.setAttribute('aria-pressed',String(fitted&&id===chosen));b.setAttribute('aria-label',label);b.title=label;
   const chip=document.createElement('span');chip.className='fan-style-chip';chip.setAttribute('aria-hidden','true');
   chip.style.background=color;b.append(chip);options.append(b);
  }
  wrap.append(options);
  const equipped=getEquipped(),ownedHere=ownership.ready&&ownership.has(ROYAL_FAN_ITEM);
  const info=document.createElement('p');info.className='fashion-fan-meta';
  info.textContent=ownedHere?(equipped.hands===ROYAL_FAN_ITEM?'장착: '+ROYAL_FAN_STYLES[royalFanStyle(equipped.royalFanStyle)]+' · 디자인 추가 비용 없음':'접부채 보유 · 두 디자인 무료'):'접부채 한 번 구매 · A, B 디자인 포함';
  wrap.append(info);
  if(fitted){
   const controls=document.createElement('div');controls.className='fashion-fan-controls';controls.setAttribute('role','group');controls.setAttribute('aria-label','접부채 미리보기와 장착');
   for(const [pose,label] of [['open','펼친 모습'],['closed','접힌 모습']]){
    const b=button(label,()=>{
     if(!allowed())return;
     const prior=document.activeElement===b;
     selected=product;fanPose=pose;apply();
     if(prior)fanPicker.querySelector('button[data-fan-preview-pose="'+pose+'"]')?.focus({preventScroll:true});
    });
    b.dataset.fanPreviewPose=pose;b.setAttribute('aria-pressed',String(fanPose===pose));controls.append(b);
   }
   if(ownedHere){
    const wearing=equipped.hands===ROYAL_FAN_ITEM&&royalFanStyle(equipped.royalFanStyle)===chosen;
    const equip=button(wearing?'장착 중':'이 디자인 장착',()=>{
     if(!allowed()||!ownership.ready||!ownership.has(ROYAL_FAN_ITEM))return;
     const result=onEquipRoyalFan(chosen);
     purchaseStatus.textContent=result===true?ROYAL_FAN_STYLES[chosen]+' 장착 완료':typeof result==='string'?result:'장착하지 못했습니다. 다시 시도해 주세요.';
     render();
    });
    equip.dataset.royalFanEquip='';equip.disabled=wearing;controls.append(equip);
   }
   wrap.append(controls);
  }

 }
 function render(){const subnav=dialog.querySelector('.fashion-subnav');tabs.hidden=!!openedSet;subnav.hidden=!openedSet;dialog.querySelector('[data-set-title]').textContent=openedSet?openedSet.name+' · 구성품':'';for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.category===category));grid.replaceChildren();const visible=openedSet?[openedSet,...FASHION_MENU_SET_PARTS[openedSet.id].map(id=>products.find(p=>p.id===id)).filter(Boolean)]:fashionCategoryProducts(products,category);if(!visible.length){const empty=document.createElement('p');empty.textContent='이 분류의 상품은 아직 없습니다.';grid.append(empty);}
  for(const p of visible){const b=button('',()=>{if(!canAccess()||!dialog.open||busy)return;if(!openedSet&&category==='set'&&Object.hasOwn(FASHION_MENU_SET_PARTS,p.id)){openedSet=p;selected=null;purchaseStatus.textContent='';render();resetCatalogScroll();return;}selected=p;purchaseStatus.textContent='';state=fittingToggle(state,p);if(p.id===ROYAL_FAN_ITEM)fanPose=state.hands===ROYAL_FAN_ITEM?'open':null;else if(state.hands!==ROYAL_FAN_ITEM)fanPose=null;apply();});b.className='fashion-product';const on=fittingVisible(p,state),opensSet=!openedSet&&category==='set'&&Object.hasOwn(FASHION_MENU_SET_PARTS,p.id);if(openedSet&&p.id===openedSet.id)b.dataset.fullSet='';if(opensSet)b.setAttribute('aria-label',p.name+' 구성품 보기');else{b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',p.name+' '+(FASHION_PURCHASES_ENABLED&&!p.previewOnly&&!giftOnly(p)?p.price+' 위드코인 ':'')+(on?'미리보기 해제':'미리 착용'));}
   const name=document.createElement('strong');name.className='fashion-product-name';const icon=document.createElement('span');icon.className='fashion-product-icon';setFashionIcon(icon,p);name.append(icon,document.createTextNode(openedSet&&p.id===CHRISTMAS_SET.id?'크리스마스 풀세트':p.name));const label=document.createElement('small');label.textContent=opensSet?'구성품 '+FASHION_MENU_SET_PARTS[p.id].length+'개 · 자세히 보기 ›':(Object.hasOwn(FASHION_MENU_SET_PARTS,p.id)?'세트 착용':p.previewOnly?'테스트 상품':owned(p)?'보유 중':'미보유')+' · '+(on?'미리 착용 중':'착용해 보기');b.append(name,price(p),label);b.dataset.fashionProduct=p.id;grid.append(b);}
  detail.replaceChildren();if(selected){const title=document.createElement('strong');title.textContent=selected.name;const desc=document.createElement('p');desc.textContent=selected.description;detail.append(title,price(selected),desc);const breakdown=setDetails(selected);if(breakdown)detail.append(breakdown);}else detail.textContent='상품을 선택해 착용해 보세요.';renderRoyalFanControls();refreshPurchase();
 }
 for(const [id,name] of categories){const b=button(name,()=>{category=id;openedSet=null;selected=null;purchaseStatus.textContent='';render();resetCatalogScroll();});b.dataset.category=id;tabs.append(b);}
 function open(){if(!canAccess()||!canOpen()||dialog.open)return;state={...getEquipped()};fanPose=null;category='set';openedSet=null;selected=null;purchaseStatus.textContent='';panel.prepend(previewSection);previewSection.append(actions);panel.scrollTop=0;resetCatalogScroll();void ownership.refresh();void wallet?.refresh();try{dialog.showModal();toggle.setAttribute('aria-expanded','true');onOpen({...state});apply();}catch(error){console.warn('Fashion shop unavailable',error);if(dialog.open)dialog.close();else{panel.append(actions);initialParent.prepend(previewSection);}}}
 function close(){if(busy)return;if(confirmation.open){confirmation.close();return;}if(dialog.open)dialog.close();}
 dialog.querySelector('[data-close]').onclick=close;toggle.onclick=open;
 dialog.addEventListener('cancel',e=>{if(busy||openedSet){e.preventDefault();if(!busy)backToSets();}});
 dialog.addEventListener('close',()=>{if(spendTimer!==null){clearTimeout(spendTimer);spendTimer=null;}balance.parentElement.querySelector('.fashion-coin-float')?.remove();balance.classList.remove('fashion-balance-spent');if(confirmation.open)confirmation.close();onClose();panel.append(actions);initialParent.prepend(previewSection);toggle.setAttribute('aria-expanded','false');state={};fanPose=null;fanPicker.hidden=true;fanPicker.replaceChildren();});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(openedSet&&!busy)backToSets();else close();}});
 dialog.addEventListener('keyup',e=>e.stopPropagation());
 return {dialog,toggle,open,close};
}

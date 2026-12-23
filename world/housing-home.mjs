import {mountHousingInteriorShelf} from './housing-interior-shelf.mjs?v=3-preview-state';
import {createPreviewSelection} from './ui-preview-selection.mjs?v=1';
import {HOUSING_FURNITURE} from './housing-furniture.mjs?v=1';
import {mountHousingFinishChoices} from "./housing-finishes.mjs?v=2-preview-state";
import {mountHousingExpansionPreview} from './housing-expansion-preview.mjs?v=1';
import {HOUSING_SECOND_FLOOR_PRICE} from './housing-floor.mjs?v=1';
import {confirmInGame} from './world-confirmation.mjs?v=1';
import {HOUSING_WINDOWS} from './housing-window-products.mjs?v=full-wall-1';
import {HOUSING_UPGRADES} from './housing-expansion.mjs?v=1';
export const HOUSING_HOME_NAME='별빛운하 주택';
export const isCanalHome=(id,winter)=>winter&&id==='east-south';
export {HOUSING_TIERS as HOME_TIERS} from './housing-expansion.mjs?v=1';
export const DEFAULT_HOME_LAYOUT=Object.freeze({
 schemaVersion:1, tier:100, manager:Object.freeze({x:-10.25,z:10,yaw:3*Math.PI/4}), interiorDoor:Object.freeze({wall:'south',offset:0})
});

export function buildHousingEntranceIcon(T,door){
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
 const c=canvas.getContext('2d');c.beginPath();c.arc(64,64,54,0,2*Math.PI);
 c.fillStyle='#382c24';c.fill();c.strokeStyle='#f6c46d';c.lineWidth=6;c.stroke();
 c.beginPath();c.moveTo(33,64);c.lineTo(64,37);c.lineTo(95,64);c.moveTo(42,58);c.lineTo(42,89);c.lineTo(86,89);c.lineTo(86,58);c.moveTo(57,89);c.lineTo(57,72);c.lineTo(71,72);c.lineTo(71,89);
 c.strokeStyle='#fff2c9';c.lineWidth=6;c.lineCap='round';c.lineJoin='round';c.stroke();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const icon=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false,fog:false}));
 icon.name='Canal Housing Entrance';icon.position.set(door.x,6.82,door.z-door.side*2.78);icon.scale.set(.92,.92,1);return icon;
}
export function buildHousingManager(T,room,layout=DEFAULT_HOME_LAYOUT){
 const {x,z,yaw=0}=layout.manager,root=new T.Group();root.name='Housing Manager';root.position.set(x,0,z);root.rotation.y=yaw;room.root.add(root);
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.55,...extra});
 const brass=material(0xcf9b55,{metalness:.42}),blue=material(0x25445c),trim=material(0x23303c),lamp=material(0xffd990,{emissive:0xe5a448,emissiveIntensity:.75});
 const add=(geometry,mat,x,y,z)=>{const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);root.add(mesh);return mesh;};
 add(new T.CylinderGeometry(.46,.51,.13,16),trim,0,.065,0);
 add(new T.CylinderGeometry(.31,.37,.43,14),brass,0,.33,0);
 add(new T.BoxGeometry(.7,.63,.46),blue,0,.88,0);
 add(new T.BoxGeometry(.49,.32,.045),brass,0,.92,.25);
 add(new T.BoxGeometry(.41,.25,.042),trim,0,.92,.274);
 for(const x of [-.115,.115])add(new T.SphereGeometry(.046,10,8),lamp,x,.96,.30);
 add(new T.BoxGeometry(.12,.026,.04),lamp,0,.85,.30);
 add(new T.CylinderGeometry(.025,.028,.2,8),brass,0,1.28,0);
 add(new T.SphereGeometry(.073,10,8),lamp,0,1.43,0);
 room.obstacles.push({x,z,r:.49});
 return {root,x,z,near:p=>(p.x-x)**2+(p.z-z)**2<=2.2**2};
}
export function mountHousingManager({stage,canvas,onOpen,wallet,tier=100,housingFloor=1,floorOwned=false,canAccess=()=>true,onExpand,onPlace,renderWindowPreview,renderFinishPreview,renderFurniturePreview,renderCeilingPreview,onCeilingTrade}){
 const doc=stage.ownerDocument,button=doc.createElement('button'),dialog=doc.createElement('dialog');
 button.id='housingManagerAction';button.type='button';button.hidden=true;button.textContent='집안 관리';button.title='하우징 관리봇 [F]';button.setAttribute('aria-keyshortcuts','F');button.setAttribute('aria-haspopup','dialog');
 button.style.cssText='position:absolute;z-index:3;transform:translate(-50%,-100%);padding:8px 12px;white-space:nowrap;background:#263c34;color:#fff;border:1px solid #d5b06e;border-radius:9px;font-weight:800';
 dialog.id='housingManagerDialog';dialog.setAttribute('aria-labelledby','housingManagerTitle');
 dialog.style.cssText='position:fixed;inset:18px 0 auto;margin:0 auto;width:min(420px,calc(100vw - 28px));height:min(535px,calc(100dvh - 48px));max-height:none;overflow:hidden;box-sizing:border-box;padding:18px;border:1px solid #e5bd78;border-radius:16px;background:#243447;color:#fff1d9';
 dialog.innerHTML='<header id="housingManagerDrag" title="끌어서 창 이동" style="cursor:grab;touch-action:none;user-select:none;margin:0 0 14px;padding:1px 0 8px;border-bottom:1px solid #64758d"><h2 id="housingManagerTitle" style="margin:0;font-size:1.12rem;line-height:1.4;overflow-wrap:anywhere">주택</h2></header><div role="tablist" aria-label="집안 관리 메뉴" style="display:flex;gap:8px;margin-bottom:12px"><button type="button" id="housingTabManage" role="tab" aria-controls="housingPanelManage">기본 관리</button><button type="button" id="housingTabExpand" role="tab" aria-controls="housingPanelExpand">확장</button><button type="button" id="housingTabShop" role="tab" aria-controls="housingPanelShop">인테리어</button><button type="button" id="housingTabFurniture" role="tab" aria-controls="housingPanelFurniture">가구</button></div><div id="housingManagerBody" style="overflow:auto;overscroll-behavior:contain;min-height:0"><section id="housingPanelManage" role="tabpanel" aria-labelledby="housingTabManage"><ul style="padding-left:20px;line-height:1.7"><li>관리봇 위치 변경 · 준비 중</li><li>실내 출입문 위치 변경 · 준비 중</li></ul><button type="button" id="housingPlace">배치하기</button></section><section id="housingPanelExpand" role="tabpanel" aria-labelledby="housingTabExpand" hidden><p style="margin:0 0 10px;color:#f7d6a2">확장하면 실내 바닥 면적이 넓어집니다.</p><p id="housingWalletBalance" style="margin:0 0 8px"></p><ul id="housingUpgradeOffers" style="display:grid;gap:8px;list-style:none;margin:0;padding:0"></ul><div id="housingSecondFloorOffer" style="padding:8px;margin-top:10px;border:1px solid #64758d;border-radius:8px"><span id="housingSecondFloorLabel"></span> <button type="button" id="housingSecondFloorBuy">구매</button></div><p id="housingExpansionStatus" role="status" style="margin:10px 0;min-height:1.2em"></p><button type="button" id="housingApplyExpansion" hidden>확장된 집 보기</button></section><section id="housingPanelShop" role="tabpanel" aria-labelledby="housingTabShop" hidden><div id="housingInteriorCategories" role="tablist" aria-label="인테리어 종류" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"></div><section id="housingInteriorPending" hidden><p style="margin:8px 0">방 적용 미리보기 · 저장되지 않아요.</p><div id="housingFinishChoices"></div><canvas id="housingFinishPreview" width="360" height="192" style="width:100%;border-radius:9px;margin-top:10px" hidden></canvas></section><div id="housingWindowSection"><p id="housingShopBalance" style="margin:0 0 8px"></p><div id="housingWindowOffers" style="display:grid;gap:8px"></div><figure id="housingWindowPreview" hidden style="margin:12px 0 0"><canvas width="360" height="192" style="display:block;width:100%;border-radius:8px"></canvas><figcaption style="font-size:13px;margin:4px 0"></figcaption></figure><p id="housingShopStatus" role="status" style="margin:10px 0;min-height:1.2em"></p></div><section id="housingLightSection" hidden><div id="housingLightShop"></div><canvas id="housingLightPreview" width="360" height="192" style="width:100%;border-radius:8px" hidden></canvas></section></section><section id="housingPanelFurniture" role="tabpanel" aria-labelledby="housingTabFurniture" hidden><p>판매 전 미리보기</p><div id="housingFurnitureOffers" style="display:grid;gap:6px"></div><figure id="housingFurnitureFigure" style="margin:12px 0" hidden><canvas width="360" height="192" style="width:100%;border-radius:9px"></canvas><figcaption></figcaption></figure></section></div><button type="button" id="housingClose" style="width:100%;min-height:42px;margin-top:8px">닫기</button>';
 const fixedLayout=doc.createElement('style');fixedLayout.textContent='#housingManagerDialog[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto}';doc.head.append(fixedLayout);
 const find=id=>dialog.querySelector('#'+id),manage=find('housingTabManage'),expand=find('housingTabExpand'),managePanel=find('housingPanelManage'),expandPanel=find('housingPanelExpand'),walletLine=find('housingWalletBalance'),status=find('housingExpansionStatus'),apply=find('housingApplyExpansion'),shop=find('housingTabShop'),shopPanel=find('housingPanelShop'),shopBalance=find('housingShopBalance'),shopStatus=find('housingShopStatus');
 const fmt=n=>n.toLocaleString('ko-KR');
 const message={placed:'배치하기에서 유리창을 회수한 뒤 판매할 수 있어요.','not-owned':'판매할 유리창이 없어요.',stale:'보유 기록이 바뀌었어요. 다시 확인해 주세요.',lock:'이 브라우저에서는 안전하게 판매할 수 없어요.',insufficient:'위드코인이 부족해요.',locked:'이전 확장 단계를 먼저 구매해 주세요.','price-changed':'가격이 바뀌었어요. 메뉴를 다시 열어 주세요.',denied:'지금은 구매할 수 없어요.',corrupt:'저장된 기록을 확인하지 못했어요.',storage:'저장 실패 · 잠시 후 다시 시도해 주세요.'};
 const furniture=find('housingTabFurniture'),furniturePanel=find('housingPanelFurniture'),furnitureFigure=find('housingFurnitureFigure'),furnitureButtons=new Map();
 const furniturePreview=createPreviewSelection({buttons:()=>furnitureButtons,hide:()=>{furnitureFigure.hidden=true;}});
 for(const item of Object.values(HOUSING_FURNITURE)){
  const button=doc.createElement('button');button.type='button';button.dataset.furniturePreview=item.id;button.style.minHeight='38px';button.textContent=item.label+' · 미리보기';
  button.onclick=()=>furniturePreview.toggle(item.id,()=>{
   const picture=furnitureFigure.querySelector('canvas');furnitureFigure.hidden=false;
   picture.hidden=!renderFurniturePreview?.(item.id,picture);
   furnitureFigure.querySelector('figcaption').textContent=item.label+(item.liveReflection===false?' · 장식용, 실시간 반사 없음':'');return !picture.hidden;
  });
  furnitureButtons.set(item.id,button);button.setAttribute('aria-pressed','false');find('housingFurnitureOffers').append(button);
 }
 furniture.onclick=()=>select('furniture');
 mountHousingExpansionPreview(expandPanel);
 const floorBuy=find("housingSecondFloorBuy");
 let floorData=null,data=null,shopData=new Map(),busy=false,request=0,shopRequest=0,reloadSent=false;
 const rows=HOUSING_UPGRADES.map(offer=>{
  const li=doc.createElement('li'),caption=doc.createElement('div'),action=doc.createElement('button');
  li.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px;background:#30435a;border:1px solid #64758d;border-radius:8px';caption.style.cssText='font-size:14px;line-height:1.35';caption.textContent=offer.from+'% → '+offer.to+'% · '+fmt(offer.price)+' 위드코인';action.type='button';action.dataset.housingTier=String(offer.to);action.style.cssText='min-height:38px;white-space:nowrap';
  action.onclick=()=>purchase(offer);
  li.append(caption,action);find('housingUpgradeOffers').append(li);
  return {offer,action};
 });
 const lightingSection=find('housingLightSection');
 const lightShop=mountHousingInteriorShelf({host:find('housingLightShop'),wallet,includeCategories:['lighting'],canAccess,isShown:()=>dialog.open&&!shopPanel.hidden&&!lightingSection.hidden,
  onChanged:onCeilingTrade,onPreview:offer=>{const c=find('housingLightPreview');c.hidden=!offer||!renderCeilingPreview?.(offer.id,c);if(!c.hidden)c.scrollIntoView({block:'nearest'});return !c.hidden;}
 });
 const interiorCategories=[['windows','창문'],['floors','바닥재'],['walls','벽재'],['ceilings','천장재'],['lights','조명']];
 const categoryButtons=interiorCategories.map(([key,title])=>{
  const b=doc.createElement('button');b.type='button';b.textContent=title;b.dataset.housingInterior=key;b.style.minHeight='40px';b.setAttribute('role','tab');
  b.setAttribute('aria-controls',key==='windows'?'housingWindowSection':key==='lights'?'housingLightSection':'housingInteriorPending');b.onclick=()=>selectInterior(key);find('housingInteriorCategories').append(b);return b;
 });
 let finishChooser=null,interiorKey='windows',managerTab='manage';
 const finishCategory={floors:'floor',walls:'wall',ceilings:'ceiling'};
 function selectInterior(key){
  const selected=interiorCategories.find(x=>x[0]===key);if(!selected)return;
  if(interiorKey===key&&categoryButtons.some(b=>b.getAttribute('aria-selected')==='true')){if(key==='windows'&&dialog.open&&!shopPanel.hidden)void refreshShop();if(key==='lights')void lightShop.refresh();return;}
  if(interiorKey!==key){windowPreview.clear();lightShop.clearPreview();}
  interiorKey=key;
  const isWindow=key==='windows';find('housingWindowSection').hidden=!isWindow;
  const pending=find('housingInteriorPending');pending.hidden=isWindow||key==='lights';
  lightingSection.hidden=key!=='lights';if(key==='lights')void lightShop.refresh();
  finishChooser?.dispose();finishChooser=null;
  const finishCanvas=find('housingFinishPreview');finishCanvas.hidden=true;
  if(finishCategory[key])finishChooser=mountHousingFinishChoices(find('housingFinishChoices'),{category:finishCategory[key],selected:null,allowNone:true,onSelect:id=>{
   if(finishChooser.selected===id){finishChooser.setSelected(null);finishCanvas.hidden=true;return;}
   finishChooser.setSelected(id);finishCanvas.hidden=!renderFinishPreview?.(finishCategory[key],id,finishCanvas);if(finishCanvas.hidden)finishChooser.setSelected(null);
  }});
  for(const b of categoryButtons){const active=b.dataset.housingInterior===key;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;}
  if(isWindow&&dialog.open&&!shopPanel.hidden)void refreshShop();
 }
 categoryButtons.forEach((b,i)=>b.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();e.stopPropagation();const next=categoryButtons[(i+(e.key==='ArrowLeft'?categoryButtons.length-1:1))%categoryButtons.length];next.click();next.focus();
 }));
 const preview=find('housingWindowPreview'),previewCanvas=preview.querySelector('canvas'),figcaption=preview.querySelector('figcaption'),windowButtons=new Map();
 const windowPreview=createPreviewSelection({buttons:()=>windowButtons,hide:()=>{preview.hidden=true;previewCanvas.hidden=true;}});
 const windowRows=HOUSING_WINDOWS.map(product=>{
  const item=doc.createElement('div'),caption=doc.createElement('div'),buttons=doc.createElement('div');
  item.style.cssText='padding:8px;background:#30435a;border:1px solid #64758d;border-radius:8px';
  buttons.style.cssText='display:flex;flex-wrap:wrap;gap:7px;margin-top:6px';
  caption.textContent=product.label+' · '+(product.price===null?'가격 준비 중':fmt(product.price)+' 위드코인')+' · '+(product.fullWall?'벽 한 면 자동 맞춤':product.width+' × '+product.height);
  const action=(text,type)=>{
   const b=doc.createElement('button');b.type='button';b.textContent=text;b.dataset.windowSku=product.id;b.dataset.windowAction=type;b.style.cssText='min-height:40px';buttons.append(b);return b;
  };
  const view=action('미리보기','preview'),buy=action('구매','buy'),sell=action('판매','sell');
  if(product===HOUSING_WINDOWS[0]){buy.id='housingWindowBuy';sell.id='housingWindowSell';}
  view.setAttribute('aria-pressed','false');windowButtons.set(product.id,view);
  view.onclick=()=>windowPreview.toggle(product.id,()=>{
   preview.hidden=false;preview.scrollIntoView({block:'nearest'});figcaption.textContent=product.label+' · 실제 설치 모델';
   try{if(!renderWindowPreview?.(product,previewCanvas)){previewCanvas.hidden=true;figcaption.textContent='미리보기를 불러오지 못했어요.';}else previewCanvas.hidden=false;}
   catch(error){console.warn('Housing preview unavailable',error);previewCanvas.hidden=true;figcaption.textContent='미리보기를 불러오지 못했어요.';}
  });
  buy.onclick=()=>tradeWindow(product,'buy');sell.onclick=()=>tradeWindow(product,'sell');
  item.append(caption,buttons);find('housingWindowOffers').append(item);return {product,buy,sell};
 });
 function render(){
  const current=data?.ok?data.tier:tier;
  const step=({100:'기본',150:'1단계',200:'2단계',300:'3단계'})[current]??'기본';
  find('housingManagerTitle').textContent='주택 - 확장단계: '+step+' - '+housingFloor+'층';
  const floorPaid=floorOwned||floorData?.owned===true,needsFloorReload=floorPaid&&!floorOwned;
  find('housingSecondFloorLabel').textContent='2층 + 엘리베이터 · '+fmt(HOUSING_SECOND_FLOOR_PRICE)+' 위드코인';
  floorBuy.textContent=floorPaid?'구매 완료':'구매';
  floorBuy.disabled=busy||floorPaid||!floorData?.ok;
  walletLine.textContent=data?.ok?'보유 '+fmt(data.balance)+' 위드코인':'보유 코인 · 확인 중';
  for(const {offer,action} of rows){const paid=offer.to<=current,next=offer.from===current;action.textContent=paid?'구매 완료':next?'구매':'잠김';action.disabled=busy||!data?.ok||paid||!next;action.setAttribute('aria-label',offer.to+'% 확장 '+action.textContent);}
  apply.hidden=current<=tier&&!needsFloorReload;apply.disabled=busy;
  find('housingClose').disabled=busy;
  const account=[...shopData.values()].find(x=>x?.ok);
  shopBalance.textContent=account?'보유 '+fmt(account.balance)+' 위드코인':'보유 코인 · 확인 중';
  for(const {product,buy,sell} of windowRows){
   const model=shopData.get(product.id);
   buy.textContent=model?.owned?'구매 완료':product.price===null?'준비 중':'구매';
   buy.disabled=busy||!model?.ok||model.owned||product.price===null;
   sell.hidden=!(model?.owned&&model.placementKnown&&!model.placed);sell.disabled=busy||sell.hidden;
   if(!sell.hidden)sell.textContent='판매 · '+fmt(model.paid)+' 코인 반환';
  }
  find('housingPlace').disabled=!onPlace||busy;
 }
 function clearPreviews(){windowPreview.clear();furniturePreview.clear();lightShop.clearPreview();finishChooser?.setSelected(null);find('housingFinishPreview').hidden=true;}
 function select(tab){
  if(managerTab!==tab)clearPreviews();managerTab=tab;
  find('housingManagerBody').scrollTop=0;
  for(const [key,node,panel] of [['manage',manage,managePanel],['expand',expand,expandPanel],['shop',shop,shopPanel],['furniture',furniture,furniturePanel]]){const selected=key===tab;node.setAttribute('aria-selected',String(selected));node.tabIndex=selected?0:-1;panel.hidden=!selected;}
  if(tab==='expand')void refresh();if(tab==='shop')selectInterior(interiorKey);
 }
 async function refresh(){
  if(busy)return;
  const version=++request;let result,second;
  try{[result,second]=await Promise.all([wallet?.readHousingExpansion?.(),wallet?.readHousingFloor?.()]);}catch{}
  if(version!==request||!dialog.open||!canAccess())return;
  data=result??{ok:false,code:'storage'};floorData=second??{ok:false,code:'storage'};
  if(!data.ok)status.textContent=message[data.code]??message.storage;
  render();
 }
 async function purchase(offer){
  if(busy||!dialog.open||!data?.ok||data.tier!==offer.from||!canAccess())return;
  if(!await confirmInGame({doc,title:'집을 '+offer.to+'%로 확장할까요?',message:fmt(offer.price)+' 위드코인을 사용해요.',confirmLabel:'확장 구매'})||!canAccess()||!dialog.open)return;
  busy=true;++request;render();status.textContent='구매 처리 중…';
  try{
   const result=await wallet?.purchaseHousingExpansion?.(offer.to,offer.price);
   if(result?.ok){data=result;status.textContent=result.duplicate?'이미 구매한 확장입니다.':'구매 완료 · 확장된 집을 볼 수 있어요.';}
   else status.textContent=message[result?.code]??message.storage;
  }catch{status.textContent=message.storage;}
  finally{busy=false;render();}
 }
 floorBuy.onclick=async()=>{
  if(busy||!dialog.open||!floorData?.ok||floorData.owned||floorOwned||!canAccess())return;
  if(!await confirmInGame({doc,title:'2층과 엘리베이터를 추가할까요?',message:fmt(HOUSING_SECOND_FLOOR_PRICE)+' 위드코인을 사용해요. 면적 확장과는 별도이며 두 층은 같은 면적을 사용해요.',confirmLabel:'2층 구매'})||busy||!canAccess()||!dialog.open)return;
  busy=true;++request;render();status.textContent='구매 처리 중…';
  try{
   const result=await wallet?.purchaseHousingFloor?.(HOUSING_SECOND_FLOOR_PRICE);
   if(result?.ok){floorData=result;if(data?.ok)data={...data,balance:result.balance};status.textContent='2층 구매 완료 · 확장된 집에서 엘리베이터를 이용할 수 있어요.';}
   else status.textContent=message[result?.code]??message.storage;
  }catch{status.textContent=message.storage;}
  finally{busy=false;render();}
 };
 async function refreshShop(){
  if(busy)return;
  const version=++shopRequest;
  const results=await Promise.all(HOUSING_WINDOWS.map(async ({id})=>{
   try{return [id,await wallet?.readHousingWindow?.(id)??{ok:false,code:'storage'}];}
   catch{return [id,{ok:false,code:'storage'}];}
  }));
  if(version!==shopRequest||!dialog.open||!canAccess())return;
  shopData=new Map(results);
  const bad=results.find(([,r])=>!r.ok||r.owned&&!r.placementKnown);
  if(bad)shopStatus.textContent=message[bad[1].code]??message.storage;
  else if(!shopStatus.textContent&&results.some(([,r])=>r.placed))shopStatus.textContent=message.placed;
  render();
 }
 async function tradeWindow(product,mode){
  const item=shopData.get(product.id),sell=mode==='sell';
  if(busy||!dialog.open||!item?.ok||!canAccess()||(sell?(!item.owned||!item.placementKnown||item.placed):(item.owned||product.price===null)))return;
  const {paid,cycle}=item,amount=sell?paid:product.price;
  if(!await confirmInGame({doc,title:product.label+'을 '+(sell?'판매':'구매')+'할까요?',message:fmt(amount)+' 위드코인을 '+(sell?'전액 돌려받아요.':'사용해요.'),confirmLabel:sell?'판매하기':'구매하기'})||busy||!canAccess()||!dialog.open)return;
  busy=true;++shopRequest;++request;render();shopStatus.textContent=(sell?'판매':'구매')+' 처리 중…';
  try{
   const result=sell?await wallet?.sellHousingWindow?.(paid,cycle,product.id):await wallet?.purchaseHousingWindow?.(amount,product.id);
   if(result?.ok){if(data?.ok)data={...data,balance:result.balance};shopStatus.textContent=sell?'판매 완료 · '+fmt(paid)+' 위드코인을 돌려받았어요.':result.duplicate?'이미 구매했어요.':'구매 완료 · 배치하기에서 선택할 수 있어요.';}
   else shopStatus.textContent=message[result?.code]??message.storage;
  }catch{shopStatus.textContent=message.storage;}
  finally{busy=false;render();void refreshShop();}
 }
 doc.defaultView.addEventListener('storage',e=>{
  if(e.key?.includes('housing-placement.v1')&&dialog.open&&!shopPanel.hidden)void refreshShop();
 });
 find('housingPlace').onclick=()=>{if(busy||!onPlace)return;dialog.close();onPlace();};
 function requestReload(){if(reloadSent||!(data?.tier>tier||floorData?.owned&&!floorOwned))return false;reloadSent=true;onExpand?.();return true;}
 manage.onclick=()=>select('manage');expand.onclick=()=>select('expand');shop.onclick=()=>select('shop');apply.onclick=requestReload;
 const tabs=[manage,expand,shop,furniture];tabs.forEach((tab,i)=>tab.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const next=tabs[(i+(e.key==='ArrowLeft'?tabs.length-1:1))%tabs.length];next.click();next.focus();}}));
 find('housingClose').onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{clearPreviews();++request;++shopRequest;if(!requestReload())canvas.focus({preventScroll:true});});
 bindHousingDialogDrag(dialog,find('housingManagerDrag'));
 stage.append(button);doc.body.append(dialog);
 return {button,open(){if(dialog.open||!canAccess())return false;onOpen?.();status.textContent='';shopStatus.textContent='';clearPreviews();dialog.showModal();select('manage');render();button.hidden=true;return true;}};
}

// Modal stays modal when moved; only the title catches pointer movement.
function bindHousingDialogDrag(dialog,handle){
 const win=dialog.ownerDocument.defaultView;let grab=null,x=0,y=0;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function move(nextX,nextY){
  if(!dialog.open)return;
  const rect=dialog.getBoundingClientRect(),viewport=win.visualViewport;
  const left=(viewport?.offsetLeft??0)+7,top=(viewport?.offsetTop??0)+7;
  const right=(viewport?.offsetLeft??0)+(viewport?.width??win.innerWidth)-7,bottom=(viewport?.offsetTop??0)+(viewport?.height??win.innerHeight)-7;
  const baseX=rect.left-x,baseY=rect.top-y;
  x=clamp(nextX,left-baseX,Math.max(left-baseX,right-rect.width-baseX));
  y=clamp(nextY,top-baseY,Math.max(top-baseY,bottom-rect.height-baseY));
  dialog.style.transform='translate('+x+'px,'+y+'px)';
 }
 handle.addEventListener('pointerdown',e=>{
  if(grab||e.button!==0||!e.isPrimary)return;
  e.preventDefault();e.stopPropagation();grab={id:e.pointerId,startX:e.clientX,startY:e.clientY,x,y};
  handle.setPointerCapture(e.pointerId);handle.style.cursor='grabbing';
 });
 handle.addEventListener('pointermove',e=>{
  if(grab?.id!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();move(grab.x+e.clientX-grab.startX,grab.y+e.clientY-grab.startY);
 });
 function stop(e){
  if(!grab||e?.pointerId!==undefined&&e.pointerId!==grab.id)return;
  const {id}=grab;grab=null;handle.style.cursor='grab';if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,stop);
 dialog.addEventListener('close',()=>stop());win.addEventListener('resize',()=>move(x,y));
}

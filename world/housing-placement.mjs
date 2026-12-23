import {HOUSING_WINDOWS,SMALL_HOUSING_WINDOW,housingWindow,housingWindowDimensions} from './housing-window-products.mjs?v=full-wall-1';
import {housingPlacementKey,withHousingItemLock} from './housing-item-lock.mjs?v=4-full-wall';
export {housingPlacementKey,HOUSING_WINDOWS,housingWindow};
// Local, house-scoped player placements. The wallet remains the authority for ownership.
export const WINDOW_PLACEMENT_ID=SMALL_HOUSING_WINDOW;
export const WINDOW_WIDTH=2.4;
export const WINDOW_HEIGHT=1.8;
export const WINDOW_CENTER_Y=2.45;
export const WINDOW_WALLS=Object.freeze(['north','east','west','south']);
const label=Object.freeze({north:'정면 벽',east:'오른쪽 벽',west:'왼쪽 벽',south:'입구 벽'});
const wallAxes=Object.freeze({south:['z',1,'x'],north:['z',-1,'x'],east:['x',1,'z'],west:['x',-1,'z']});
const halfOf=room=>Number.isFinite(room?.shellHalf)?room.shellHalf:room?.limit+1;
const DOOR_CLEARANCE=.55, WALL_EDGE_PADDING=.45;
export function windowOffsetLimit(room,id=WINDOW_PLACEMENT_ID){
 const product=housingWindow(id);if(product?.fullWall)return 0;
 const half=halfOf(room),width=product?.width??Infinity;
 return Number.isFinite(half)&&half>width/2+WALL_EDGE_PADDING?Math.floor((half-width/2-WALL_EDGE_PADDING)*4)/4:0;
}
export function validateWindowPlacement(room,p){
 if(!p||!housingWindow(p.id)||!WINDOW_WALLS.includes(p.wall)||!Number.isFinite(p.offset)||Math.abs(p.offset*4-Math.round(p.offset*4))>1e-6)return {ok:false,reason:'invalid'};
 const spec=housingWindow(p.id),limit=windowOffsetLimit(room,p.id);
 if(spec.fullWall){if(p.offset!==0||!housingWindowDimensions(room,spec))return {ok:false,reason:'wall-edge'};return {ok:true,placement:{id:p.id,wall:p.wall,offset:0}};}
 if(!limit||Math.abs(p.offset)>limit)return {ok:false,reason:'wall-edge'};
 if(p.wall==='south'&&room.housingFloor!==2&&Math.abs(p.offset-(room.door?.x??0))<1.75/2+spec.width/2+DOOR_CLEARANCE)return {ok:false,reason:'entrance'};
 return {ok:true,placement:{id:p.id,wall:p.wall,offset:p.offset}};
}
// The closest visible wall hit wins. Offsets are in global +X / +Z, not camera-relative.
export function pickHousingWindowWall(room,line,id=WINDOW_PLACEMENT_ID){
 const half=halfOf(room),dist=half-.19;
 if(!Number.isFinite(dist)||dist<=0||!line?.origin||!line.direction||
    Math.abs(line.origin.x)>half+.03||Math.abs(line.origin.z)>half+.03)return null;
 let nearest=null,range=Infinity;
 for(const wall of WINDOW_WALLS){
  const [axis,sign,tangent]=wallAxes[wall],speed=line.direction[axis];
  if(speed*sign<=1e-5)continue;
  const t=(dist*sign-line.origin[axis])/speed;
  if(t<=0||t>=range)continue;
  const y=line.origin.y+t*line.direction.y,along=line.origin[tangent]+t*line.direction[tangent];
  if(y<.12||y>(room.shellHeight??12)-.15||Math.abs(along)>dist+.001)continue;
  nearest={id,wall,offset:housingWindow(id)?.fullWall?0:Math.round(along*4)/4};range=t;
 }
 return nearest;
}
function readPlacementState(storage,admin,room,cycle,id=WINDOW_PLACEMENT_ID){
 try{
  const raw=storage().getItem(housingPlacementKey(admin,id));
  if(raw===null)return {ok:true,placement:null};
  const saved=JSON.parse(raw);
  if(saved?.version!==1||!Array.isArray(saved.items)||saved.items.length>1)return {ok:false,reason:'storage'};
  const placementCycle=saved.cycle??1;
  if(!Number.isSafeInteger(placementCycle)||placementCycle<1||cycle!==undefined&&placementCycle>Math.max(1,cycle))return {ok:false,reason:'storage'};
  if(!saved.items.length||cycle!==undefined&&placementCycle!==cycle)return {ok:true,placement:null};
  const item=saved.items[0],floor=item?.floor??1;
  if(![1,2].includes(floor)||item?.id!==id)return {ok:false,reason:'storage'};
  if(room&&(room.housingFloor??1)!==floor)return {ok:true,placement:null,elsewhere:floor};
  return {...validateWindowPlacement(room??{limit:24,housingFloor:floor},item),floor};
 }catch{return {ok:false,reason:'storage'};}
}
export function readWindowPlacement({storage=()=>globalThis.localStorage,admin=false,room,cycle,id=WINDOW_PLACEMENT_ID}={}){
 return readPlacementState(storage,admin,room,cycle,id).placement??null;
}
export async function commitHousingWindowPlacement({storage=()=>globalThis.localStorage,admin=false,room,wallet,placement,locks,cycle,id=placement?.id??WINDOW_PLACEMENT_ID,isCurrent=()=>true}={}){
 if(!housingWindow(id)||placement&&placement.id!==id)return {ok:false,reason:'invalid'};
 const valid=placement===null?{ok:true,placement:null}:validateWindowPlacement(room,placement);
 if(!valid.ok)return valid;
 const result=await withHousingItemLock(admin,async()=>{
 let owns;
 try{owns=await wallet?.readHousingWindow?.(id);}catch{return {ok:false,reason:'inventory'};}
 if(!isCurrent())return {ok:false,reason:'cancelled'};
 if(!owns?.ok)return {ok:false,reason:'inventory'};
 if(!owns.owned)return {ok:false,reason:'unowned'};
 if(cycle!==undefined&&owns.cycle!==cycle)return {ok:false,reason:'stale'};
 const current=readPlacementState(storage,admin,room,owns.cycle,id);
 if(!current.ok)return current;
 if(current.elsewhere)return {ok:false,reason:"other-floor"};
 if(placement)for(const {id:other,width,fullWall} of HOUSING_WINDOWS){
  if(other===id)continue;
  const existing=readPlacementState(storage,admin,room,undefined,other);
  if(!existing.ok)return existing;
  const p=existing.placement;
  if(p?.wall===placement.wall&&(fullWall||housingWindow(id).fullWall||Math.abs(p.offset-placement.offset)<(width+housingWindow(id).width)/2+.3))return {ok:false,reason:'overlap'};
 }
 try{storage().setItem(housingPlacementKey(admin,id),JSON.stringify({version:1,cycle:owns.cycle??1,items:valid.placement?[{...valid.placement,...(room.housingFloor===2?{floor:2}:{})}]:[]}));}
 catch{return {ok:false,reason:'storage'};}
 return valid;
 },locks);
 return result.code?{ok:false,reason:result.code}:result;
}
const messages={'other-floor':'다른 층에 배치된 물품은 그 층에서 회수해 주세요.',overlap:'다른 창문과 겹치지 않는 곳을 골라 주세요.',stale:'보유 물품이 바뀌었어요. 배치하기를 다시 열어 주세요.',lock:'이 브라우저에서는 안전하게 배치할 수 없어요.',
 'invalid':'선택한 위치를 다시 확인해 주세요.','wall-edge':'모서리에서 조금 더 떨어진 곳을 골라 주세요.',
 entrance:'출입문에 걸리지 않는 곳을 골라 주세요.',inventory:'보유 물품을 불러오지 못했어요.',
 unowned:'보유한 통유리창이 없어요.',storage:'배치 기록을 읽거나 저장하지 못했어요.'
};
function make(doc,tag,text){const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function btn(doc,text,act){const b=make(doc,'button',text);b.type='button';b.addEventListener('click',act);return b;}
const slotIcons=Object.freeze({window:'▦',light:'✦'});
export function renderHousingInventorySlots(doc,{heading,empty,items}){
 const el=make(doc,'section'),h=make(doc,'h3',heading);
 el.className='housing-slot-section';el.append(h);
 if(!doc.getElementById('housingSlotStyles')){
  const css=make(doc,'style');css.id='housingSlotStyles';
  css.textContent=`
   .housing-slot-section{margin:0 0 12px}
   .housing-slot-section>h3{margin:8px 0;font-size:16px}
   .housing-slot-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(92px,100%),1fr));gap:8px}
   .housing-slot-grid>.housing-slot{box-sizing:border-box;position:relative;display:grid;justify-items:center;align-content:start;gap:4px;min-width:0;min-height:102px;padding:10px 4px 6px;border:1px solid #ae93d3;border-radius:10px;background:#eee5fa;color:#402b58;text-align:center;font:inherit;overflow-wrap:anywhere}
   .housing-slot-grid>button.housing-slot{cursor:pointer}
   .housing-slot-grid>button.housing-slot:is(:hover,:focus-visible){border-color:#7452ac;outline:2px solid #ad88ef;outline-offset:-2px;background:#f6efff}
   .housing-slot-icon{font-size:26px;line-height:1.15;color:#625388}
   .housing-slot-name{font-size:13px;font-weight:800;line-height:1.25}
   .housing-slot-meta{font-size:11px;line-height:1.25;color:#56436d}
   .housing-slot-count{position:absolute;right:4px;top:4px;background:#665188;color:#fff;border-radius:999px;padding:1px 4px;font-size:10px;font-weight:800}
  `;
  doc.head.append(css);
 }
 if(!items.length){el.append(make(doc,'p',empty));return el;}
 const grid=make(doc,'div');grid.className='housing-slot-grid';el.append(grid);
 for(const item of items){
  const tile=item.action?btn(doc,undefined,item.action):make(doc,'div');
  tile.className='housing-slot';
  if(item.action)tile.setAttribute('aria-label',[item.label,item.state,item.note,'×'+item.quantity].filter(Boolean).join(' · '));
  if(item.marker)tile.dataset[item.marker]=item.id;
  const icon=make(doc,'span',slotIcons[item.kind]);icon.className='housing-slot-icon';icon.setAttribute('aria-hidden','true');
  const title=make(doc,'strong',item.label);title.className='housing-slot-name';
  const quantity=make(doc,'span','×'+item.quantity);quantity.className='housing-slot-count';
  const meta=make(doc,'span',[item.state,item.note].filter(Boolean).join(' · '));meta.className='housing-slot-meta';
  tile.append(icon,title,quantity,meta);grid.append(tile);
 }
 return el;
}
export function mountHousingInventory({host,storage=()=>globalThis.localStorage,admin=false,room,wallet,world,closeInventory=()=>{},isShown=()=>true}){
 const doc=host.ownerDocument,body=make(doc,'div'),status=make(doc,'p');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 host.append(body,status);let sequence=0;
 return {async refresh(){
  const ticket=++sequence;body.replaceChildren();status.textContent='물품을 확인 중이에요…';
  const records=await Promise.all(HOUSING_WINDOWS.map(async product=>{
   try{return {product,result:await wallet?.readHousingWindow?.(product.id)};}catch{return {product,result:null};}
  }));
  if(ticket!==sequence||!isShown())return false;
  const stored=[],placed=[];
  for(const {product,result} of records){
   if(!result?.ok){status.textContent=messages.inventory;return false;}
   const current=readPlacementState(storage,admin,room,result.cycle,product.id);
   if(!current.ok){status.textContent=messages[current.reason]??messages.storage;return false;}
   if(!result.owned)continue;
   const inUse=!!(current.placement||current.elsewhere);
   const state=current.elsewhere?current.elsewhere+'층에 배치됨':current.placement?(room.housingFloor??1)+'층 배치 중':'보관 중';
   const action=world&&!current.elsewhere?()=>{closeInventory();if(current.placement)world.select(current.placement,result.cycle);else world.start(null,result.cycle,product.id);}:null;
   (inUse?placed:stored).push({kind:'window',id:product.id,label:product.label,quantity:1,state,note:action?(inUse?'이동 / 회수':'배치하기'):'',action,marker:'housingOwnedItem'});
  }
  body.replaceChildren(
   renderHousingInventorySlots(doc,{heading:'보유 창문',empty:'배치할 수 있는 물품이 없어요. 하우징 관리봇이 판매하고 있어요.',items:stored}),
   renderHousingInventorySlots(doc,{heading:'배치된 창문',empty:'아직 배치된 물품이 없어요.',items:placed}));
  status.textContent=world?'':'별빛운하 주택 안에서 배치하거나 회수할 수 있어요.';return true;
 }};
}
// Standalone harness for placement tests. Live world uses the shared inventory tab.
export function mountHousingPlacement({doc=document,storage=()=>globalThis.localStorage,admin=false,room,wallet,world,onClose}){
 const d=make(doc,'dialog');d.id='housingPlacementDialog';d.setAttribute('aria-label','보유 하우징 물품');
 const host=make(doc,'div'),c=btn(doc,'닫기',()=>d.close());
 d.append(host,c);doc.body.append(d);
 for(const e of ['keydown','keyup'])d.addEventListener(e,x=>x.stopPropagation());
 d.addEventListener('close',()=>onClose?.());
 const view=mountHousingInventory({host,room,wallet,world,admin,storage,isShown:()=>d.open,closeInventory:()=>d.close()});
 return {dialog:d,async open(){if(d.open)return false;d.showModal();return view.refresh();}};
}

/** World editor injected into the existing cabin scene and canvas; no new renderer. */
export function createHousingPlacementWorld(T,{stage,canvas,camera,room,admin=false,storage=()=>globalThis.localStorage,wallet,onChange,getPlacedMesh=()=>null,onExit,onReopen,onModeChange,canInteract=()=>true}){
 const doc=stage.ownerDocument, win=doc.defaultView, panel=make(doc,'section'),status=make(doc,'span'),actions=make(doc,'div');
 panel.id='housingPlacementHud';
 panel.setAttribute('aria-label','하우징 배치 모드');
 panel.style.cssText='position:absolute;z-index:12;top:max(54px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);box-sizing:border-box;width:min(435px,calc(100% - 24px));background:#20344af5;color:#fff1d9;border:1px solid #e5bd78;border-radius:12px;padding:11px;box-shadow:0 8px 22px #0007';
 status.setAttribute('aria-live','polite');status.style.cssText='display:block;line-height:1.4;font-size:13px';actions.style.cssText='display:flex;flex-wrap:wrap;margin-top:7px;gap:6px';
 const uiButton=(name,fn)=>{const b=btn(doc,name,fn);b.style.cssText='min-height:40px;padding:7px 12px;background:#3c536b;color:#fff1d9;border:1px solid #e5bd787d;border-radius:7px;font-weight:700';return b;};
 const cancel=uiButton('취소',()=>finish(''));
 const place=uiButton('배치하기',()=>start(selection,selectedCycle));place.dataset.housingAction='move';
 const reclaim=uiButton('회수하기',()=>void confirm(null));reclaim.dataset.housingAction='reclaim';
 const accept=uiButton('여기에 놓기',()=>{if(draft)void confirm(draft);});accept.dataset.housingAction='confirm';
 const wallControls=WINDOW_WALLS.map(wall=>{const b=uiButton(label[wall],()=>chooseWall(wall));b.dataset.housingWall=wall;return b;});
 const change=uiButton('계속 배치하기',()=>{finish('');onReopen?.();});
 panel.replaceChildren(status,actions);panel.hidden=true;stage.append(panel);
 const ray=new T.Raycaster(),coords=new T.Vector2();
 const wallDistance=halfOf(room)-.19;
 const ghostMaterial=new T.MeshBasicMaterial({color:0x7ceafa,opacity:.44,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
 const ghost=new T.Mesh(new T.PlaneGeometry(1,1),ghostMaterial);ghost.name='Housing window placement preview';
 ghost.position.set(0,WINDOW_CENTER_Y,wallDistance);ghost.visible=false;room.root.add(ghost);
 const hoverMaterial=new T.MeshBasicMaterial({color:0xfcc574,opacity:.31,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5});
 const hoverMeshes=[];let hoverRoot=null,mode='idle',generation=0,draft=null,selection=null,selectedCycle=undefined,selectedId=WINDOW_PLACEMENT_ID,down=null,saving=false;
 function setMode(m){mode=m;panel.dataset.mode=m;panel.hidden=m==='idle';onModeChange?.(m);}
 function show(text,...buttons){if(status.textContent!==text)status.textContent=text;if(actions.children.length!==buttons.length||buttons.some((b,i)=>actions.children[i]!==b))actions.replaceChildren(...buttons);}
 function setHover(root){
  if(hoverRoot===root)return;
  while(hoverMeshes.length){const clone=hoverMeshes.pop();clone.parent?.remove(clone);}
  hoverRoot=root;if(!root)return;
  const sources=[];root.traverse(o=>{if(o.isMesh&&o.geometry&&o.visible)sources.push(o);});
  for(const item of sources){const twin=new T.Mesh(item.geometry,hoverMaterial);twin.renderOrder=40;twin.userData.housingSilhouette=true;item.add(twin);hoverMeshes.push(twin);}
 }
 const selectedName=()=>housingWindow(selectedId)?.fullWall?'전면 유리벽':'통유리창';
 function meshRoot(){const model=getPlacedMesh(selectedId);return model?.root??model?.pane??null;}
 function finish(text,reopen=false){
  generation++;draft=null;selection=null;down=null;saving=false;ghost.visible=false;setHover(null);
  if(text){setMode('notice');show(text,reopen?change:cancel);onExit?.();return;}
  setMode('idle');onExit?.();
 }
 function start(old=null,cycle,id=old?.id??WINDOW_PLACEMENT_ID){
  if(!canInteract()||saving||!housingWindow(id))return false;
  generation++;selection=old;selectedCycle=cycle;selectedId=id;draft={id,wall:old?.wall??'south',offset:housingWindow(id).fullWall?0:old?.offset??Math.max(-windowOffsetLimit(room,id),Math.floor(((room.door?.x??0)-1.6-housingWindow(id).width/2)*4)/4)};setHover(null);setMode('position');
  update(draft);
  return true;
 }
 function select(old,cycle){
  if(!canInteract()||!old||saving)return false;
  generation++;selection=old;selectedCycle=cycle;selectedId=old.id;draft=null;ghost.visible=false;setMode('select');
  setHover(null);show('배치된 '+selectedName()+'에 마우스를 대거나, 화면에서 눌러 편집하세요.',cancel);return true;
 }
 function menu(){
  setMode('menu');setHover(meshRoot());show(selectedName()+' · 원하는 작업을 선택하세요.',place,reclaim,cancel);
 }
 let preferredWall='south';
 function chooseWall(wall){
  let offset=housingWindow(selectedId).fullWall?0:draft?.offset??0;
  const limit=windowOffsetLimit(room,selectedId);
  if(wall==='south'&&!validateWindowPlacement(room,{id:selectedId,wall,offset}).ok){
   offset=Math.min(limit,Math.ceil(((room.door?.x??0)+1.425+housingWindow(selectedId).width/2)*4)/4);
   if(!validateWindowPlacement(room,{id:selectedId,wall,offset}).ok)offset=-limit;
  }
  update({id:selectedId,wall,offset});
 }
 function update(candidate){
  const buttons=[...wallControls,accept,cancel];
  if(!candidate){draft=null;ghost.visible=false;accept.disabled=true;show('벽을 가리키거나 아래에서 벽을 선택하세요.',...buttons);return;}
  draft=candidate;preferredWall=candidate.wall;
  const valid=validateWindowPlacement(room,candidate);
  const offset=Math.max(-wallDistance,Math.min(wallDistance,candidate.offset));
  const [axis,sign,tangent]=wallAxes[candidate.wall];
  ghost.position[axis]=sign*wallDistance;ghost.position[tangent]=offset;
  const dimensions=housingWindowDimensions(room,housingWindow(candidate.id));ghost.position.y=dimensions.centerY;ghost.scale.set(dimensions.width,dimensions.height,1);
  ghost.rotation.y=axis==='z'?0:Math.PI/2;
  ghost.visible=true;ghostMaterial.color.setHex(valid.ok?0x7ceafa:0xff876a);
  for(const b of wallControls){const selected=b.dataset.housingWall===candidate.wall;b.setAttribute('aria-pressed',String(selected));b.style.borderColor=selected?'#ffe0a6':'#e5bd787d';}
  accept.disabled=!valid.ok||saving;
  show(label[candidate.wall]+' · '+(valid.ok?'원하는 곳을 클릭하거나 ‘여기에 놓기’를 누르세요.':messages[valid.reason]),...buttons);
 }
 async function confirm(candidate){
  if(saving||!canInteract()||(mode!=='position'&&mode!=='menu'))return;
  const t=generation;
  saving=true;show('저장 중이에요…',cancel);cancel.disabled=true;
  const res=await commitHousingWindowPlacement({storage,admin,room,wallet,placement:candidate,id:selectedId,cycle:selectedCycle,isCurrent:()=>t===generation&&canInteract()});
  saving=false;cancel.disabled=false;
  if(t!==generation)return;
  if(!res.ok){if(mode==='position')update(candidate);else menu();status.textContent=(res.reason==='overlap'&&housingWindow(selectedId)?.fullWall?'다른 창문이 설치된 벽에는 전면 유리벽을 배치할 수 없어요.':messages[res.reason])??'아직 배치할 수 없어요.';return;}
  try{await onChange?.(res.placement,selectedId);}catch{if(t===generation)finish('기록은 저장했어요. 집에 다시 들어오면 적용돼요.');return;}
  if(t!==generation)return;
  finish(selectedName()+(candidate?'을 놓았어요.':'을 보유 물품으로 돌려놓았어요.'),true);
 }
 function setRay(e){const r=canvas.getBoundingClientRect();if(r.width<=0||r.height<=0)return false;
  coords.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(coords,camera);return true;}
 function pickWall(e){return setRay(e)?pickHousingWindowWall(room,ray.ray,selectedId):null;}
 function pickPlaced(e){
  const root=meshRoot();if(!root||!setRay(e))return null;
  const hit=ray.intersectObject(root,true).find(h=>!h.object.userData.housingSilhouette);
  return hit?root:null;
 }
 function movePointer(e){if(!canInteract()||saving)return;
  if(mode==='select'&&e.pointerType!=='touch')setHover(pickPlaced(e));
  if(mode==='position'&&e.pointerType!=='touch'&&e.buttons===0)update(pickWall(e));
 }
 function downPointer(e){if(mode==='position'||mode==='select'){if(e.button!==0||!e.isPrimary)return;down={id:e.pointerId,x:e.clientX,y:e.clientY};}}
 function upPointer(e){
  if(!down||down.id!==e.pointerId)return;
  const p=down;down=null;
  if(!canInteract()||saving||Math.hypot(e.clientX-p.x,e.clientY-p.y)>9)return;
  if(mode==='select'){if(pickPlaced(e))menu();return;}
  if(mode==='position'){
   const point=pickWall(e);update(point);
   if(point&&e.pointerType!=='touch'&&validateWindowPlacement(room,point).ok)void confirm(point);
  }
 }
 function key(e){
  if(mode==='idle'||mode==='notice'||saving||e.repeat)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish('');return;}
  if(mode==='select'&&e.key==='Enter'){e.preventDefault();e.stopImmediatePropagation();menu();return;}
  if(mode!=='position')return;
  if(e.key==='Enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();e.stopImmediatePropagation();if(draft)void confirm(draft);return;}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopImmediatePropagation();
   const i=WINDOW_WALLS.indexOf(draft?.wall??preferredWall),dir=e.key==='ArrowUp'?-1:1;
   chooseWall(WINDOW_WALLS[(i+dir+4)%4]);return;
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();const delta=e.key==='ArrowLeft'?-.25:.25;
   update({id:selectedId,wall:draft?.wall??preferredWall,offset:Math.max(-windowOffsetLimit(room,selectedId),Math.min(windowOffsetLimit(room,selectedId),(draft?.offset??0)+delta))});
  }
 }
 canvas.addEventListener('pointerdown',downPointer,true);
 canvas.addEventListener('pointermove',movePointer,true);
 canvas.addEventListener('pointerup',upPointer,true);
 canvas.addEventListener('pointerleave',()=>{if(mode==='select')setHover(null);});
 win.addEventListener('keydown',key,true);
 return {start,select,get active(){return mode==='select'||mode==='menu'||mode==='position';},cancel:()=>finish(''),refresh(){
  if(mode==='select'||mode==='menu')setHover(null);
 }};
}

export function installHousingPlacement(T,{stage,canvas,camera,room,admin=false,storage=()=>globalThis.localStorage,wallet,onChange,getPlacedMesh,onModeChange,canInteract,openInventory}){
 let ui;
 const world=createHousingPlacementWorld(T,{stage,canvas,camera,room,admin,storage,wallet,onChange,getPlacedMesh,onModeChange,canInteract,onExit:()=>canvas.focus({preventScroll:true}),onReopen:()=>openInventory?openInventory():ui.open()});
 if(!openInventory)ui=mountHousingPlacement({doc:stage.ownerDocument,storage,admin,room,wallet,world,onClose:()=>canvas.focus({preventScroll:true})});
 return {open:()=>openInventory?openInventory():ui.open(),attachInventory:opts=>mountHousingInventory({...opts,storage,admin,room,wallet,world}),get active(){return world.active;},cancel:world.cancel};
}

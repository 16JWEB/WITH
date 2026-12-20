const STEP=.25,DEFAULT_MARGIN=.75;
const NS='http://www.w3.org/2000/svg';
let nextEditor=0;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const halfOf=room=>room?.shellHalf??room?.limit+1;
export function ceilingPlacementLimit(room,margin=DEFAULT_MARGIN){
 const half=halfOf(room);
 if(!Number.isFinite(half)||half<2||half>100||!Number.isFinite(margin)||margin<0||margin>=half)return null;
 return Math.floor((half-margin)/STEP)*STEP;
}
export function snapCeilingPlacement(room,p,margin=DEFAULT_MARGIN){
 const lim=ceilingPlacementLimit(room,margin);
 if(lim===null||!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return null;
 const snap=v=>clamp(Math.round(v/STEP)*STEP,-lim,lim)||0;
 return {x:snap(p.x),z:snap(p.z)};
}
const styles={
 dialog:'box-sizing:border-box;width:min(420px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:16px;border:1px solid #ceab70;border-radius:14px;color:#fff4df;background:#253645',
 button:'min-height:44px;padding:7px 10px;border:1px solid #c6ab7e;border-radius:8px;color:#fff4df;background:#3a5165',
};
export function createHousingCeilingEditor({stage,room,onPlace,onReclaim,onExit,onModeChange,canInteract=()=>true}){
 const d=stage.ownerDocument,key='housing-ceiling-editor-'+(++nextEditor);
 const dialog=d.createElement('dialog'),title=d.createElement('h2'),instructions=d.createElement('p'),status=d.createElement('p'),buttons=d.createElement('div'),legend=d.createElement('p');
 dialog.dataset.housingCeilingEditor='';dialog.style.cssText=styles.dialog;dialog.setAttribute('aria-labelledby',key+'-title');
 title.id=key+'-title';title.style.cssText='font-size:18px;margin:0 0 7px';
 instructions.id=key+'-instructions';instructions.textContent='격자에서 조명 위치를 고르세요. 방향키로도 이동할 수 있어요.';
 instructions.style.cssText='margin:0 0 8px;font-size:13px';
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.cssText='font-size:13px;min-height:1.3em;margin:8px 0';
 legend.style.cssText='margin:7px 0 0;font-size:12px;color:#c4d5df;overflow-wrap:anywhere';
 buttons.style.cssText='display:flex;gap:7px;flex-wrap:wrap';
 function node(svgName,attrs={}){
  const n=d.createElementNS(NS,svgName);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  return n;
 }
 const map=node('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none',tabindex:0,'aria-label':'천장 배치도','aria-describedby':instructions.id,role:'group'});
 map.style.cssText='display:block;box-sizing:border-box;width:min(100%,325px);aspect-ratio:1;margin:0 auto;border-radius:6px;touch-action:none;outline-offset:2px';
 const stageGrid=node('g',{'aria-hidden':true,'pointer-events':'none'}),markers=node('g',{'aria-hidden':true,'pointer-events':'none'});
 const existing=node('circle',{r:2.35,fill:'none',stroke:'#f8b971','stroke-width':.65,'stroke-dasharray':'1.4 1.1','pointer-events':'none','aria-hidden':true});
 const selection=node('g',{'aria-hidden':true,'pointer-events':'none'});
 selection.append(node('circle',{r:2.12,fill:'#ffe6a2',stroke:'#2e404c','stroke-width':.45}),node('path',{d:'M-4.4 0h2.2m4.4 0h2.2M0 -4.4v2.2m0 4.4v2.2',stroke:'#ffe6a2','stroke-width':.55}));
 map.append(stageGrid,markers,existing,selection);
 function button(action,label,fn){
  const b=d.createElement('button');b.type='button';b.dataset.ceilingAction=action;b.textContent=label;b.style.cssText=styles.button;
  b.addEventListener('click',fn);buttons.append(b);return b;
 }
 const center=button('center','가운데',()=>select({x:0,z:0},true));
 const place=button('place','여기에 달기',()=>void submit(false));
 const reclaim=button('reclaim','회수하기',()=>void submit(true));
 const cancel=button('cancel','취소',()=>close());
 dialog.append(title,instructions,map,legend,status,buttons);stage.append(dialog);
 let state=null,serial=0,disposed=false,returnFocus=null,down=null;
 const lens=p=>[4+92*(p.x+state.half)/(2*state.half),4+92*(p.z+state.half)/(2*state.half)];
 function pos(circle,p){
  const [x,y]=lens(p);circle.setAttribute('cx',x);circle.setAttribute('cy',y);
 }
 function disable(){
  const busy=!!state?.busy,active=!!state&&canInteract();
  center.disabled=busy||!active;place.disabled=busy||!state?.chosen||!active||typeof onPlace!=='function';
  reclaim.disabled=busy||!state?.prior||!active||typeof onReclaim!=='function';cancel.disabled=busy;
  map.setAttribute('aria-disabled',String(busy||!active));dialog.setAttribute('aria-busy',String(busy));
 }
 function draw(){
  stageGrid.replaceChildren(node('rect',{x:0,y:0,width:100,height:100,fill:'#172632'}));
  const [sx,sz]=lens({x:-state.limit,z:-state.limit}),[ex,ez]=lens({x:state.limit,z:state.limit});
  stageGrid.append(node('rect',{x:sx,y:sz,width:ex-sx,height:ez-sz,fill:'#293e51'}));
  // Show meter guides at modest density; quarter-meter precision is preserved by snapping.
  const meter=state.half<=16?1:state.half<=28?2:4;
  for(let n=-Math.floor(state.half/meter);n<=Math.floor(state.half/meter);n++){
   const at=lens({x:n*meter,z:0})[0];
   stageGrid.append(node('path',{d:'M'+at+' 4V96M4 '+at+'H96',stroke:n===0?'#a6b9c7':'#617886','stroke-width':n===0?.35:.19,opacity:n===0?.7:.48}));
  }
  stageGrid.append(node('rect',{x:4,y:4,width:92,height:92,fill:'none',stroke:'#d1b27d','stroke-width':.4}));
  const north=node('text',{x:50,y:7.5,fill:'#ffe4aa','font-size':3,'text-anchor':'middle'});north.textContent='북 ↑';stageGrid.append(north);
  markers.replaceChildren();const present=[];
  for(const other of state.others){
   if(!Number.isFinite(other?.x)||!Number.isFinite(other?.z)||Math.abs(other.x)>state.half||Math.abs(other.z)>state.half)continue;
   const marker=node('circle',{r:1.65,fill:'#a6bdd0',stroke:'#1d2f3e','stroke-width':.42});
   const name=String(other.label??'다른 조명');
   const hover=node('title');hover.textContent=name;marker.append(hover);pos(marker,other);markers.append(marker);
   present.push(name);
  }
  legend.hidden=!present.length;legend.textContent=present.length?'파란 점 · '+present.join(', '):'';
  existing.style.display=state.prior?'':'none';if(state.prior)pos(existing,state.prior);
 }
 function select(point,chosen){
  if(!state||state.busy||!canInteract())return false;
  const snapped=snapCeilingPlacement(room,point,state.margin);
  if(!snapped)return false;
  state.draft=snapped;state.chosen=chosen;
  const [x,y]=lens(snapped);selection.setAttribute('transform','translate('+x+' '+y+')');
  status.textContent=(chosen?'선택 위치':'미리보기')+' · X '+snapped.x.toFixed(2)+' / Z '+snapped.z.toFixed(2);
  disable();return true;
 }
 function open({id,label,placement=null,others=[],margin=DEFAULT_MARGIN}={}){
  const lim=ceilingPlacementLimit(room,margin);
  if(disposed||state||lim===null||!canInteract()||typeof label!=='string'||!label.trim())return false;
  const prior=placement?snapCeilingPlacement(room,placement,margin):null;if(placement&&!prior)return false;
  returnFocus=d.activeElement;
  state={id,prior,half:halfOf(room),limit:lim,margin,others:Array.isArray(others)?others:[],draft:null,chosen:false,busy:false,token:++serial};
  title.textContent=label+(prior?' · 천장 위치 변경':' · 천장에 달기');
  reclaim.hidden=!prior||typeof onReclaim!=='function';
  try{dialog.showModal();}catch{state=null;return false;}
  draw();select(prior??{x:0,z:0},false);map.focus({preventScroll:true});onModeChange?.(true);
  return true;
 }
 function finish(outcome,force=false){
  if(!state||state.busy&&!force)return false;
  const {id}=state;state=null;serial++;down=null;
  if(dialog.open)dialog.close();
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=null;onModeChange?.(false);onExit?.(outcome,id);return true;
 }
 function close(){return finish('cancelled');}
 async function submit(remove){
  if(!state||state.busy||!canInteract()||remove&&!state.prior||!remove&&!state.chosen)return;
  const callback=remove?onReclaim:onPlace;if(typeof callback!=='function')return;
  const {id,draft,token}=state;
  state.busy=true;status.textContent='저장 중이에요.';disable();
  let res;
  try{res=await (remove?callback(id):callback({...draft},id));}
  catch{res=false;}
  if(state?.token!==token)return;
  if(res===false||res?.ok===false){
   state.busy=false;disable();
   status.textContent=typeof res?.message==='string'?res.message:'저장하지 못했어요. 다시 시도해 주세요.';
   return;
  }
  finish(remove?'reclaimed':'placed',true);
 }
 function mapPoint(e){
  const r=map.getBoundingClientRect();
  if(!r.width||!r.height||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return null;
  const toWorld=t=>((t-4)/92*2-1)*state.half;
  return {x:toWorld((e.clientX-r.left)/r.width*100),z:toWorld((e.clientY-r.top)/r.height*100)};
 }
 map.addEventListener('pointerdown',e=>{
  if(!state||state.busy||!canInteract()||!e.isPrimary||e.button!==0||!mapPoint(e))return;
  e.preventDefault();map.focus({preventScroll:true});down={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{map.setPointerCapture(e.pointerId);}catch{/* Synthetic tests may not own a pointer. */}
 });
 map.addEventListener('pointerup',e=>{
  const tap=state&&down?.id===e.pointerId&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<10;
  if(down?.id===e.pointerId)down=null;
  if(tap){e.preventDefault();select(mapPoint(e),true);}
 });
 for(const event of ['lostpointercapture','pointercancel'])map.addEventListener(event,()=>{down=null;});
 map.addEventListener('keydown',e=>{
  if(!state)return;
  const motion={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(!Object.hasOwn(motion,e.key))return;
  const [x,z]=motion[e.key];e.preventDefault();
  const step=e.shiftKey?1:STEP;
  select({x:state.draft.x+x*step,z:state.draft.z+z*step},true);
 });
 // Don't let game movement bindings receive input focused inside this modal.
 for(const event of ['keydown','keyup','pointerdown','pointerup','click'])dialog.addEventListener(event,e=>e.stopPropagation());
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('close',()=>{if(state&&!dialog.open)finish('cancelled',true);});
 return {open,close,get active(){return !!state;},dispose(){if(disposed)return;disposed=true;finish('disposed',true);dialog.remove();}};
}

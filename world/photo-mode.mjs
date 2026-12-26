// Shared PC/mobile world photo controls. No additional renderer or render targets.
export function mountPhotoMode({stage,canvas,canEnter,getCamera,getDefaultCamera=getCamera,setCamera,resetCamera,prepare,render,canStay,inventoryDialog=null,toggleInventory=()=>{},inventoryPopups=()=>[],onExit=()=>{}}){
 const panel=document.createElement('section');panel.id='worldPhotoMode';panel.hidden=true;panel.setAttribute('aria-label','포토모드');
 panel.innerHTML='<div class="photo-top"><strong>포토모드</strong><button type="button" data-photo-action="inventory" aria-controls="avatarInventory" aria-expanded="false" aria-haspopup="dialog">인벤토리</button><button type="button" data-photo-action="hide-ui">UI 숨기기</button><button type="button" data-photo-action="reset">초기화</button><button type="button" data-photo-action="exit">나가기</button></div><div class="photo-controls"><label>회전 <input data-photo-field="yaw" type="range" min="-180" max="180" step="1" value="0"></label><label>높이 <input data-photo-field="pitch" type="range" min="-45" max="85" step="1" value="0"></label><label>거리 <input data-photo-field="distance" type="range" min="2" max="16" step="0.1" value="8"></label></div><div class="photo-bottom"><span role="status" aria-live="polite">드래그: 회전 · 두 손가락: 이동/확대 · 휠: 확대</span><button type="button" data-photo-action="capture" aria-label="사진 촬영">📷 촬영</button></div><button type="button" data-photo-action="show-ui" aria-label="UI 표시" hidden>UI 표시</button>';
 stage.append(panel);
 const style=document.createElement('style');style.textContent=`
  #stage.world-photo-active>:not(canvas):not(#worldPhotoMode):not(#avatarInventory):not(#loading){display:none!important}
 #worldPhotoMode[hidden]{display:none!important}
 #worldPhotoMode{position:absolute;inset:0;z-index:1002;pointer-events:none;color:white;font:600 13px system-ui,sans-serif}
 #worldPhotoMode button,#worldPhotoMode input{pointer-events:auto;touch-action:manipulation}
 #worldPhotoMode button{min-height:42px;padding:6px 12px;border:1px solid #c5badc;border-radius:9px;background:#262034dd;color:white;font:inherit;white-space:nowrap}
 #worldPhotoMode .photo-top,#worldPhotoMode .photo-bottom{position:absolute;left:8px;right:8px;display:flex;align-items:center;gap:6px}
 #worldPhotoMode button[hidden]{display:none!important}
 #worldPhotoMode[data-ui-hidden=true] .photo-top,#worldPhotoMode[data-ui-hidden=true] .photo-controls,#worldPhotoMode[data-ui-hidden=true] .photo-bottom{display:none!important}
 #worldPhotoMode [data-photo-action=show-ui]{position:absolute;right:8px;top:8px;min-height:40px;padding:5px 9px;opacity:.72}
 @media(max-width:480px){#worldPhotoMode .photo-top{flex-wrap:wrap;gap:4px}#worldPhotoMode .photo-top button{font-size:12px;padding:4px 6px;min-height:38px}#worldPhotoMode .photo-top strong{padding:4px 5px;font-size:12px}}
 #worldPhotoMode [data-photo-action=inventory][aria-expanded=true]{background:#68518d;color:white;border-color:#dbc5ff}
 #worldPhotoMode .photo-top{top:8px}#worldPhotoMode .photo-top strong{margin-right:auto;background:#262034c9;padding:7px;border-radius:7px}
 #worldPhotoMode .photo-bottom{bottom:8px;justify-content:space-between}
 #worldPhotoMode .photo-bottom span{padding:5px 8px;border-radius:7px;background:#262034c9;font-size:11px}
 #worldPhotoMode .photo-bottom button{background:#f2eafa;color:#372b50;font-size:15px}
 #worldPhotoMode .photo-controls{position:absolute;bottom:61px;right:8px;width:min(220px,55%);display:grid;gap:4px;padding:7px;background:#262034cb;border:1px solid #c5badc66;border-radius:10px;pointer-events:auto}
 #worldPhotoMode label{display:grid;grid-template-columns:35px 1fr;align-items:center;gap:6px}
 #worldPhotoMode input{width:100%;min-width:0;accent-color:#dbc5ff;margin:0;height:25px}
 @media(max-height:480px){#worldPhotoMode .photo-controls{bottom:55px;width:min(215px,48%);padding:4px;gap:1px}#worldPhotoMode input{height:22px}}
 `;document.head.append(style);
 const fields=Object.fromEntries([...panel.querySelectorAll('[data-photo-field]')].map(e=>[e.dataset.photoField,e]));
 const hint='드래그: 회전 · 두 손가락: 이동/확대 · Shift+드래그: 이동 · 휠: 확대';
 const status=panel.querySelector('[role=status]'),shutter=panel.querySelector('[data-photo-action=capture]'),inventoryButton=panel.querySelector('[data-photo-action=inventory]');inventoryButton.hidden=!inventoryDialog;
 const restoreButton=panel.querySelector('[data-photo-action=show-ui]');let uiHidden=false,reopenInventory=false;
 const deg=180/Math.PI,rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let saved=null,state=null,origin=null,capturing=false,epoch=0;
 const pointers=new Map();
 const active=()=>saved!==null;
 const inventoryOpen=()=>!!inventoryDialog?.open;
 const inventoryPopup=()=>inventoryPopups().find(d=>d?.open)||null;
 function paintInventory(){const open=inventoryOpen();inventoryButton.setAttribute('aria-expanded',String(open));inventoryButton.textContent=open?'\uC778\uBCA4 \uB2EB\uAE30':'\uC778\uBCA4\uD1A0\uB9AC';inventoryButton.setAttribute('aria-label',open?'\uC778\uBCA4\uD1A0\uB9AC \uB2EB\uAE30':'\uC778\uBCA4\uD1A0\uB9AC \uC5F4\uAE30');}
 if(inventoryDialog){paintInventory();const observer=new MutationObserver(paintInventory);observer.observe(inventoryDialog,{attributes:true,attributeFilter:['open']});}
 function flipInventory(){if(!active()||uiHidden||!inventoryDialog||inventoryPopup())return false;clearPointers();toggleInventory();paintInventory();return true;}
 function paintUi(hidden){uiHidden=!!hidden;panel.dataset.uiHidden=String(uiHidden);restoreButton.hidden=!uiHidden;}
 function hideUi(){if(!active()||uiHidden||inventoryPopup())return false;clearPointers();reopenInventory=inventoryOpen();if(reopenInventory&&!flipInventory()){reopenInventory=false;return false;}paintUi(true);return true;}
 function showUi(){if(!active()||!uiHidden)return false;clearPointers();const reopen=reopenInventory;reopenInventory=false;paintUi(false);if(reopen&&!inventoryOpen())flipInventory();return true;}
 function back(){if(!active())return false;if(uiHidden)return showUi();const popup=inventoryPopup();if(popup){popup.close();return true;}if(inventoryOpen()){flipInventory();return true;}return leave();}
 function inventoryBounds(){if(!active()||uiHidden)return null;const top=panel.querySelector('.photo-top').getBoundingClientRect().bottom+6,controls=panel.querySelector('.photo-controls').getBoundingClientRect(),footer=panel.querySelector('.photo-bottom').getBoundingClientRect(),view=panel.getBoundingClientRect();
  // Landscape has space beside the sliders; portrait keeps the inventory above them.
  if(view.width>=650&&view.height<500){
   // In touch landscape the inventory can travel in the left column.
   // Keep every interactive photo button/slider outside its rectangle.
   if(matchMedia('(orientation:landscape) and (any-pointer:coarse)').matches){
    const buttonLeft=Math.min(...Array.from(panel.querySelectorAll('.photo-top button:not([hidden])'),b=>b.getBoundingClientRect().left));
    const bottomRight=Math.min(controls.left,shutter.getBoundingClientRect().left)-6;
    const topRight=Math.min(bottomRight,buttonLeft-6);
    const desiredWidth=Math.min(476,innerWidth*.7-11.2);
    const clearTop=topRight-view.left>=desiredWidth+6;
    return {top:clearTop?view.top+6:top,bottom:view.bottom-6,right:clearTop?topRight:bottomRight};
   }
   return {top,bottom:footer.top-6,right:controls.left-6};
  }
  return {top,bottom:Math.min(controls.top,footer.top)-6};}

 function paint(){fields.yaw.value=String(Math.round(state.yaw*deg));fields.pitch.value=String(Math.round(state.pitch*deg));fields.distance.value=String(state.distance);}
 function apply(){state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw));state.pitch=clamp(state.pitch,-45*rad,85*rad);state.distance=clamp(state.distance,Number(fields.distance.min),16);paint();setCamera({...state});}
 function clearPointers(){const ids=[...pointers.keys()];pointers.clear();for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 function enter(){if(active()||!canEnter())return false;prepare();saved={...getCamera()};origin={panX:0,panY:0,panZ:0,...getDefaultCamera()};state={...origin};fields.distance.min=String(Math.min(4.5,Math.max(.25,Number(origin.minDistance)||2)));stage.classList.add('world-photo-active');reopenInventory=false;paintUi(false);panel.hidden=false;paintInventory();status.textContent=hint;apply();return true;}
 function leave(){if(!active())return false;const previous=saved;for(const d of inventoryPopups())if(d?.open)d.close();if(inventoryOpen())inventoryDialog.close();paintInventory();saved=null;state=null;origin=null;epoch++;clearPointers();capturing=false;shutter.disabled=false;reopenInventory=false;paintUi(false);panel.hidden=true;stage.classList.remove('world-photo-active');resetCamera(previous);onExit();return true;}
 function reset(){if(!active())return;clearPointers();state={...origin};apply();}
 function capture(){if(!active()||capturing||!canStay())return false;capturing=true;shutter.disabled=true;const id=epoch;status.textContent='사진 저장 중…';const finish=(text)=>{if(id!==epoch)return;capturing=false;shutter.disabled=false;status.textContent=text;};try{
  // Render immediately before reading the WebGL canvas: preserveDrawingBuffer is unnecessary.
  render();canvas.toBlob(blob=>{if(id!==epoch||!active())return;if(!blob){finish('사진 저장 실패');return;}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='WITH-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);finish('PNG 사진 저장 요청 완료');},'image/png');
 }catch(e){finish('사진 저장 실패: '+(e?.message||e));}return true;}
 for(const [name,input] of Object.entries(fields))input.addEventListener('input',()=>{if(!active())return;state[name]=Number(input.value)*(name==='distance'?1:rad);apply();});
 function activateButton(button){if(!active()||!button||button.disabled)return;const action=button.dataset.photoAction;if(action==='hide-ui')hideUi();else if(action==='show-ui')showUi();else if(action==='inventory')flipInventory();else if(action==='capture')capture();else if(action==='reset')reset();else if(action==='exit')leave();}
 // A touch immediately following a window drag can lose its browser-generated
 // click. Handle a completed stationary toolbar touch directly, while keeping
 // keyboard/mouse clicks and deduplicating the corresponding synthetic click.
 let toolbarTouch=null,lastToolbarTouch=null;
 panel.addEventListener('touchstart',e=>{const button=e.target.closest('[data-photo-action]'),point=e.changedTouches[0];if(button&&!button.disabled&&e.touches.length===1&&point)toolbarTouch={id:point.identifier,button,x:point.clientX,y:point.clientY,moved:false};},{passive:true});
 panel.addEventListener('touchmove',e=>{const hit=toolbarTouch,point=hit&&[...e.changedTouches].find(t=>t.identifier===hit.id);if(point&&Math.hypot(point.clientX-hit.x,point.clientY-hit.y)>12)hit.moved=true;},{passive:true});
 panel.addEventListener('touchcancel',e=>{if(toolbarTouch&&[...e.changedTouches].some(t=>t.identifier===toolbarTouch.id))toolbarTouch=null;});
 panel.addEventListener('touchend',e=>{const hit=toolbarTouch,point=hit&&[...e.changedTouches].find(t=>t.identifier===hit.id);if(!point)return;toolbarTouch=null;if(hit.moved||Math.hypot(point.clientX-hit.x,point.clientY-hit.y)>12||!hit.button.contains(e.target))return;
  // Cancel the compatibility click *before* opening/closing a window. Otherwise
  // Exit may expose the menu underneath and the same tap clicks that menu too.
  e.preventDefault();e.stopPropagation();lastToolbarTouch={button:hit.button,time:performance.now()};activateButton(hit.button);
 },{passive:false});
 panel.addEventListener('click',e=>{const button=e.target.closest('[data-photo-action]');if(button&&lastToolbarTouch?.button===button&&performance.now()-lastToolbarTouch.time<800&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||(!e.pointerType&&e.detail>0))){e.preventDefault();lastToolbarTouch=null;return;}activateButton(button);});
 function consume(e){e.preventDefault();e.stopImmediatePropagation();}
 function span(){const a=[...pointers.values()];return a.length===2?Math.max(1,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)):0;}
 function pan(dx,dy){
  const k=2*state.distance*Math.tan((state.fov||60)*rad/2)/Math.max(1,canvas.clientHeight);
  const sy=Math.sin(state.yaw),cy=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch);
  state.panX+=(-dx*cy-dy*sy*sp)*k;state.panY+=dy*cp*k;state.panZ+=(dx*sy-dy*cy*sp)*k;
  const len=Math.hypot(state.panX,state.panY,state.panZ),max=6;
  if(len>max){state.panX*=max/len;state.panY*=max/len;state.panZ*=max/len;}
 }
 canvas.addEventListener('pointerdown',e=>{if(!active())return;consume(e);if(![0,1,2].includes(e.button)||pointers.size>=2)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.pointerType==='mouse'&&(e.button!==0||e.shiftKey)});canvas.setPointerCapture(e.pointerId);},true);
 canvas.addEventListener('pointermove',e=>{if(!active())return;consume(e);const p=pointers.get(e.pointerId);if(!p)return;
  const before=span(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(pointers.size===2){pan(dx/2,dy/2);state.distance*=before/span();}
  else if(p.pan||e.pointerType==='mouse'&&e.shiftKey)pan(dx,dy);
  else{state.yaw-=dx*.012;state.pitch+=dy*.008;}
  apply();
 },true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(!active())return;consume(e);pointers.delete(e.pointerId);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);},true);
 canvas.addEventListener('wheel',e=>{if(!active())return;consume(e);const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1);state.distance*=Math.exp(clamp(dy,-400,400)*.002);apply();},{capture:true,passive:false});
 canvas.addEventListener('contextmenu',e=>{if(active())consume(e);},true);
 window.addEventListener('keydown',e=>{if(!active())return;
  const popup=inventoryPopup();if(popup?.contains(e.target))return; // The existing modal handles its own keys and Escape.
  const shortcut=!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target?.isContentEditable&&!['TEXTAREA','SELECT'].includes(e.target?.tagName)&&(e.target?.tagName!=='INPUT'||e.target.type==='range');
  if(e.key==='Escape'){consume(e);if(!e.repeat)back();return;}
  if(shortcut&&e.code==='KeyI'&&inventoryDialog){consume(e);if(!e.repeat){if(uiHidden){const reopen=reopenInventory;showUi();if(!reopen)flipInventory();}else flipInventory();}return;}
  if(shortcut&&e.code==='KeyP'){consume(e);if(!e.repeat)capture();return;}
  if(inventoryDialog?.contains(e.target))return; // Native inventory controls own the navigation; its bubble handler blocks world movement.
  if(panel.contains(e.target)){e.stopImmediatePropagation();return;}consume(e);
 },true);
 window.addEventListener('keyup',e=>{if(active()&&!inventoryDialog?.contains(e.target)&&!inventoryPopup()?.contains(e.target))consume(e);},true);
 window.addEventListener('pagehide',leave);
 return {enter,leave,back,capture,get inventoryBounds(){return inventoryBounds();},get active(){return active();},get savedCamera(){return saved?{...saved}:null;},check(){if(active()&&!canStay())leave();}};
}

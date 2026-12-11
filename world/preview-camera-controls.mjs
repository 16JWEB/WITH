// One active camera-button hold per page. Pointer release, cancellation and hidden previews stop it.
let active=null;
export function stopPreviewHold(scope=null){if(active&&(!scope||scope.contains(active.button)))active.stop();}
export function bindPreviewHold(button,action,{repeat=true,canUse=()=>true}={}){
 button.style.touchAction='none';button.style.userSelect='none';button.style.webkitTouchCallout='none';
 const usable=()=>button.isConnected&&!button.disabled&&button.getClientRects().length>0&&!document.hidden&&canUse();
 button.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||!usable())return;
  e.preventDefault();e.stopPropagation();stopPreviewHold();
  const id=e.pointerId;let timer=null;const record={button,stop(){clearTimeout(timer);if(active===record)active=null;try{if(button.hasPointerCapture(id))button.releasePointerCapture(id);}catch{}}};
  active=record;try{button.setPointerCapture(id);}catch{}
  action(false);
  const tick=()=>{if(active!==record||!usable()){record.stop();return;}action(true);timer=setTimeout(tick,85);};
  if(repeat)timer=setTimeout(tick,320);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>{if(active?.button===button){e.stopPropagation();active.stop();}});
 button.addEventListener('click',e=>{e.stopPropagation();if(e.detail===0&&!e.pointerType&&usable())action(false);});
 button.addEventListener('contextmenu',e=>e.preventDefault());
}
if(typeof window!=='undefined'){window.addEventListener('blur',()=>stopPreviewHold());window.addEventListener('pointerup',()=>stopPreviewHold(),true);window.addEventListener('pointercancel',()=>stopPreviewHold(),true);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreviewHold();});}
export function arrangePreviewTools(view,tools){
 const doc=view.ownerDocument;if(!doc.getElementById('with-preview-side-style')){const style=doc.createElement('style');style.id='with-preview-side-style';style.textContent=`
 .preview-side-frame{display:grid!important;grid-template-columns:minmax(0,1fr) 34px;gap:3px;align-items:stretch;min-width:0;min-height:0;width:100%;box-sizing:border-box}
 .preview-side-frame> :first-child{min-width:0;width:100%;box-sizing:border-box}
 .preview-side-frame>.preview-side-tools{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:repeat(5,minmax(0,1fr));gap:2px!important;padding:0!important;margin:0!important;min-width:0;min-height:0;align-self:stretch;overflow:hidden}
 .preview-side-frame>.preview-side-tools>button{width:100%;height:100%;min-height:0!important;min-width:0!important;max-height:34px;padding:0 1px!important;font-size:11px!important;line-height:1!important;white-space:nowrap;border-radius:5px;touch-action:none}
 .preview-side-frame>.preview-side-tools>button:active{filter:brightness(.85)}
 #avatarInventory[data-inventory-tab=motion] .preview-side-frame,#motionAcademyDialog .preview-side-frame{flex:1 1 auto;min-height:0}
 #avatarInventory[data-inventory-tab=motion] .preview-side-frame>.avatar-preview,#motionAcademyDialog .preview-side-frame>.avatar-preview{height:100%!important;min-height:0}
 `;doc.head.append(style);}
 const row=doc.createElement('div');row.className='preview-side-frame';tools.classList.add('preview-side-tools');view.before(row);row.append(view,tools);return row;
}

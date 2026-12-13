// Shared PC/mobile world photo controls. No additional renderer or render targets.
export function mountPhotoMode({stage,canvas,canEnter,getCamera,setCamera,resetCamera,prepare,render,canStay,onExit=()=>{}}){
 const panel=document.createElement('section');panel.id='worldPhotoMode';panel.hidden=true;panel.setAttribute('aria-label','포토모드');
 panel.innerHTML='<div class="photo-top"><strong>포토모드</strong><button type="button" data-photo-action="reset">초기화</button><button type="button" data-photo-action="exit">나가기</button></div><div class="photo-controls"><label>회전 <input data-photo-field="yaw" type="range" min="-180" max="180" step="1" value="0"></label><label>높이 <input data-photo-field="pitch" type="range" min="-45" max="85" step="1" value="0"></label><label>거리 <input data-photo-field="distance" type="range" min="2" max="16" step="0.1" value="8"></label></div><div class="photo-bottom"><span role="status" aria-live="polite">화면 드래그로 회전 · 휠로 확대</span><button type="button" data-photo-action="capture" aria-label="사진 촬영">📷 촬영</button></div>';
 stage.append(panel);
 const style=document.createElement('style');style.textContent=`
 #stage.world-photo-active>:not(canvas):not(#worldPhotoMode):not(#loading){display:none!important}
 #worldPhotoMode[hidden]{display:none!important}
 #worldPhotoMode{position:absolute;inset:0;z-index:60;pointer-events:none;color:white;font:600 13px system-ui,sans-serif}
 #worldPhotoMode button,#worldPhotoMode input{pointer-events:auto;touch-action:manipulation}
 #worldPhotoMode button{min-height:42px;padding:6px 12px;border:1px solid #c5badc;border-radius:9px;background:#262034dd;color:white;font:inherit;white-space:nowrap}
 #worldPhotoMode .photo-top,#worldPhotoMode .photo-bottom{position:absolute;left:8px;right:8px;display:flex;align-items:center;gap:6px}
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
 const status=panel.querySelector('[role=status]'),shutter=panel.querySelector('[data-photo-action=capture]');
 const deg=180/Math.PI,rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 let saved=null,state=null,drag=null,capturing=false,epoch=0,captureTimer=null;
 const clearCaptureTimer=()=>{if(captureTimer!==null){clearTimeout(captureTimer);captureTimer=null;}};
 const active=()=>saved!==null;
 function paint(){fields.yaw.value=String(Math.round(state.yaw*deg));fields.pitch.value=String(Math.round(state.pitch*deg));fields.distance.value=String(state.distance);}
 function apply(){state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw));state.pitch=clamp(state.pitch,-45*rad,85*rad);state.distance=clamp(state.distance,Number(fields.distance.min),16);paint();setCamera({...state});}
 function enter(){if(active()||!canEnter())return false;prepare();saved={...getCamera()};state={...saved};fields.distance.min=String(Math.min(4.5,Math.max(.25,Number(saved.minDistance)||2)));stage.classList.add('world-photo-active');panel.hidden=false;status.textContent='화면 드래그로 회전 · 휠로 확대';apply();return true;}
 function leave(){if(!active())return false;const previous=saved;saved=null;state=null;epoch++;if(drag&&canvas.hasPointerCapture?.(drag.id))canvas.releasePointerCapture(drag.id);drag=null;clearCaptureTimer();capturing=false;shutter.disabled=false;panel.hidden=true;stage.classList.remove('world-photo-active');resetCamera(previous);onExit();return true;}
 function reset(){if(!active())return;state={...saved};apply();}
 function capture(){if(!active()||capturing||!canStay())return false;capturing=true;shutter.disabled=true;const id=++epoch;status.textContent='사진 저장 중…';const finish=(text)=>{if(id!==epoch||!capturing)return;clearCaptureTimer();capturing=false;shutter.disabled=false;status.textContent=text;};
 captureTimer=setTimeout(()=>finish('사진 저장 시간 초과 · 다시 촬영해 주세요'),30000);
 try{
  // Render immediately before reading the WebGL canvas: preserveDrawingBuffer is unnecessary.
  render();canvas.toBlob(blob=>{if(id!==epoch||!active()||!capturing)return;if(!blob){finish('사진 저장 실패 · 다시 촬영해 주세요');return;}let url=null,a=null;try{url=URL.createObjectURL(blob);a=document.createElement('a');a.href=url;a.download='WITH-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';document.body.append(a);a.click();finish('PNG 사진 저장 요청 완료');}catch(e){finish('사진 저장 실패 · 다시 촬영해 주세요');}finally{a?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}},'image/png');
 }catch(e){finish('사진 저장 실패: '+(e?.message||e));}return true;}
 for(const [name,input] of Object.entries(fields))input.addEventListener('input',()=>{if(!active())return;state[name]=Number(input.value)*(name==='distance'?1:rad);apply();});
 panel.addEventListener('click',e=>{const action=e.target.closest('[data-photo-action]')?.dataset.photoAction;if(action==='capture')capture();else if(action==='reset')reset();else if(action==='exit')leave();});
 function consume(e){e.preventDefault();e.stopImmediatePropagation();}
 canvas.addEventListener('pointerdown',e=>{if(!active())return;consume(e);if(drag||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);},true);
 canvas.addEventListener('pointermove',e=>{if(!active())return;consume(e);if(drag?.id!==e.pointerId)return;state.yaw-=(e.clientX-drag.x)*.008;state.pitch+=(e.clientY-drag.y)*.006;drag.x=e.clientX;drag.y=e.clientY;apply();},true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(!active())return;consume(e);if(drag?.id===e.pointerId){drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);}},true);
 canvas.addEventListener('wheel',e=>{if(!active())return;consume(e);state.distance*=Math.exp(clamp(e.deltaY,-600,600)*.001);apply();},{capture:true,passive:false});
 window.addEventListener('keydown',e=>{if(!active())return;if(e.key==='Escape'){consume(e);leave();return;}if(e.code==='KeyP'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey){consume(e);capture();return;}if(panel.contains(e.target)){e.stopImmediatePropagation();return;}consume(e);},true);
 window.addEventListener('keyup',e=>{if(active())consume(e);},true);
 window.addEventListener('pagehide',leave);
 return {enter,leave,capture,get active(){return active();},get savedCamera(){return saved?{...saved}:null;},check(){if(active()&&!canStay())leave();}};
}

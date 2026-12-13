import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../world/index.html',import.meta.url),'utf8');
assert(source.includes('class="avatar-scroll"><button type="button" class="preview-clear" data-clear>모두 해제</button><section class="avatar-equipment-section"'));
assert(source.includes('grid-template-rows:minmax(0,42%) minmax(0,1fr)'));
assert(source.includes('syncMotionPreviewButtons()'));
assert(source.includes("active?'▶ 재생 중'"));
assert(source.includes('#avatarInventory[open]{display:flex;flex-direction:column;overflow:hidden'));
assert(source.includes('#avatarInventory .avatar-scroll{min-width:0;min-height:0;max-height:100%;overflow-y:auto'));
assert(source.includes('button.preview-clear{margin-top:3px;min-height:27px'));
assert(source.includes('cell.dataset.equipmentSlot=id;'));
assert(source.includes("delete equipped[id];commit(item.name+' 해제');"));
// The current general inventory intentionally suppresses redundant guidance.
assert(!source.includes('순간이동 스킬 습득 완료 · 보유한 일반 아이템이 없습니다.'));
assert(source.includes(".spellbook-status:empty{display:none!important}"));
const refresh=source.split('refreshSpellbook=()=>{const state=portalBook.state,')[1]?.split('};')[0];
assert(refresh,'General inventory refresh missing');
assert(refresh.includes("card.hidden=state!=='received'"),'Learned books must not remain visible');
assert(refresh.includes("generalTab.textContent='일반 아이템 ('+n+')'"),'Owned item count missing');
assert(refresh.includes("desc.textContent=''"),'Idle guidance must remain empty');
assert(!source.includes('보유한 일반 아이템이 없습니다. 시작 길목의 산타에게 마법서를 받으세요.'));
const scripts=[...source.matchAll(/<script\s+type="module"[^>]*>([\s\S]*?)<\/script>/g)];
assert(scripts.length>0);
console.log('Inventory compact layout, fixed preview, slot removal and empty general inventory source checks passed');

const movableStart=source.indexOf(' function attachMovableWorldWindow(');
const movableEnd=source.indexOf(' function mountMotion(){',movableStart);
assert(movableStart>=0&&movableEnd>movableStart);
const movableSource=source.slice(movableStart,movableEnd);
function exerciseDrag({vw,vh,rect,width,height,touch,modal=false}){
 const listeners={},props=new Map();
 const style={getPropertyValue:k=>props.get(k)||'',setProperty:(k,v)=>props.set(k,v),removeProperty:k=>props.delete(k),left:'0px',top:'0px'};
 const dialog={open:true,style,getBoundingClientRect(){return {left:parseFloat(style.left),top:parseFloat(style.top),width:Math.min(width,parseFloat(props.get('max-width'))||width),height:Math.min(height,parseFloat(props.get('max-height'))||height)};}};
 const head={addEventListener:(name,fn)=>listeners[name]=fn,classList:{add(){},remove(){}},setPointerCapture(){},hasPointerCapture(){return false;}};
 const stage={getBoundingClientRect:()=>rect};
 const attach=new Function('document','window','stage','matchMedia','innerWidth','innerHeight','ResizeObserver',movableSource+';return attachMovableWorldWindow;')({documentElement:{clientWidth:vw,clientHeight:vh}},{addEventListener(){}},stage,()=>({matches:touch}),vw,vh,undefined);
 const api=attach(dialog,head,{modal});
 api.fitWindow();
 const drag=(x,y)=>{
  const r=dialog.getBoundingClientRect();
  const event={button:0,pointerId:1,target:{closest:()=>null},preventDefault(){}};
  listeners.pointerdown({...event,clientX:r.left+10,clientY:r.top+10});
  listeners.pointermove({...event,clientX:x+10,clientY:y+10});
  listeners.pointerup(event);
 };
 const bounds=modal?{left:0,top:0,right:vw,bottom:vh}:rect;
 drag(-1000,-1000);
 let r=dialog.getBoundingClientRect();
 assert.equal(r.left,bounds.left);assert.equal(r.top,bounds.top);
 drag(2000,2000);
 r=dialog.getBoundingClientRect();
 assert.equal(r.left+r.width,bounds.right);assert.equal(r.top+r.height,bounds.bottom);
 if(!modal){assert.equal(props.get('--inventory-control-clearance'),(rect.bottom-rect.top)+'px');}
}
exerciseDrag({vw:412,vh:915,rect:{left:8,top:62,right:404,bottom:704},width:396,height:490,touch:true});
exerciseDrag({vw:915,vh:412,rect:{left:10,top:38,right:905,bottom:402},width:680,height:280,touch:true});
exerciseDrag({vw:1440,vh:900,rect:{left:20,top:80,right:1420,bottom:780},width:680,height:540,touch:false});
exerciseDrag({vw:412,vh:240,rect:{left:8,top:48,right:404,bottom:220},width:460,height:540,touch:true});
exerciseDrag({vw:915,vh:412,rect:{left:10,top:38,right:905,bottom:402},width:460,height:290,touch:true,modal:true});
console.log('Inventory drag stage limits, joystick overlap and modal isolation passed');

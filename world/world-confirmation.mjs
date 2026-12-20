// Shared world confirmation: never invokes a browser-owned modal.
const mounted=new WeakMap();
function mount(doc){
 const dialog=doc.createElement('dialog');dialog.id='withGameConfirm';
 dialog.setAttribute('aria-labelledby','withGameConfirmTitle');dialog.setAttribute('aria-describedby','withGameConfirmMessage');
 dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(390px,calc(100vw - 32px));max-height:calc(100dvh - 28px);overflow:auto;padding:18px;border:1px solid #d9b77d;border-radius:17px;background:linear-gradient(150deg,#2c4262,#1b2b45);color:#fff2d7;box-shadow:0 20px 52px #070e21a8;box-sizing:border-box';
 dialog.innerHTML='<div style="font-size:12px;color:#eccd91;letter-spacing:.12em">✦ WITH</div><h2 id="withGameConfirmTitle" style="margin:8px 0;font-size:22px;color:#fff2d7"></h2><p id="withGameConfirmMessage" style="margin:8px 0 18px;color:#e7e2ee;line-height:1.5"></p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button id="withGameConfirmCancel" type="button" autofocus style="min-height:44px;border:1px solid #657999;border-radius:10px;background:#273d5b;color:#fff">취소</button><button id="withGameConfirmAccept" type="button" style="min-height:44px;border:1px solid #e5c590;border-radius:10px;background:#dcb97c;color:#332748;font-weight:bold">확인</button></div>';
 const css=doc.createElement('style');css.textContent='#withGameConfirm::backdrop{background:#080e20a6}';doc.head.append(css);
 doc.body.append(dialog);
 let pending=null,returnFocus=null;
 const cancel=dialog.querySelector('#withGameConfirmCancel'),accept=dialog.querySelector('#withGameConfirmAccept');
 function closeWith(answer){
  const done=pending,focus=returnFocus;pending=null;returnFocus=null;
  if(dialog.open)dialog.close();
  try{focus?.focus({preventScroll:true});}catch{}
  done?.(answer);
 }
 accept.addEventListener('click',()=>closeWith(true));
 cancel.addEventListener('click',()=>closeWith(false));
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeWith(false);});
 for(const k of ['keydown','keyup'])dialog.addEventListener(k,e=>{e.stopPropagation();if(k==='keydown'&&e.key==='Escape'){e.preventDefault();closeWith(false);}});
 dialog.addEventListener('close',()=>{if(!dialog.open&&pending)closeWith(false);});
 return {ask({title,message,confirmLabel}){
  if(pending||dialog.open)return Promise.resolve(false);
  dialog.querySelector('#withGameConfirmTitle').textContent=title;
  dialog.querySelector('#withGameConfirmMessage').textContent=message;
  accept.textContent=confirmLabel;returnFocus=doc.activeElement;
  return new Promise(resolve=>{pending=resolve;try{dialog.showModal();cancel.focus({preventScroll:true});}catch{pending=null;returnFocus=null;resolve(false);}});
 }};
}
export function confirmInGame({doc=document,title='확인할까요?',message='',confirmLabel='확인'}={}){
 let view=mounted.get(doc);
 if(!view){view=mount(doc);mounted.set(doc,view);}
 return view.ask({title,message,confirmLabel});
}

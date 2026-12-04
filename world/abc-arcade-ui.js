// Stage 3: a live, authenticated world owns one temporary ABC game frame.
export const ARCADE_MODES=Object.freeze([
 Object.freeze({id:'practice',name:'연습',speed:'기존 설정',description:'글자가 도착하면 멈춰서 입력을 기다려요.',icon:'♪'}),
 Object.freeze({id:'normal',name:'노말',speed:'1.0×',description:'연속 재생 · 기본 속도',icon:'★'}),
 Object.freeze({id:'hard',name:'하드',speed:'1.5×',description:'연속 재생 · 빠른 속도',icon:'◆'}),
 Object.freeze({id:'hell',name:'헬',speed:'2.0×',description:'연속 재생 · 최고 속도',icon:'♛'})
]);
export function createArcadeUI({canAccess,onOpen,onClose}){
 const style=document.createElement('style');style.textContent=`
 #abcArcadeDialog{box-sizing:border-box;width:min(590px,calc(100% - 24px));max-width:none;max-height:calc(100% - 24px);margin:auto;padding:18px;border:3px solid #b78048;border-radius:20px;background:#fff0d6;color:#63402c;box-shadow:0 15px 60px #21110866;overflow:auto;touch-action:pan-y}
 #abcArcadeDialog::backdrop{background:#20130d99}
 #abcArcadeDialog h2{font-size:clamp(19px,4vw,26px);margin:0;color:#633b25}
 #abcArcadeDialog .arc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
 #abcArcadeDialog .arc-head button{flex:none;min-height:42px;background:#70492e;color:#fff5df;border-color:#9f6e42;padding:7px 12px;touch-action:manipulation}
 #abcArcadeDialog .arc-copy{margin:6px 0 12px;font-size:13px;line-height:1.55;color:#78583e}
 #abcArcadeDialog .arc-modes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
 #abcArcadeDialog .arc-mode{display:flex;flex-direction:column;align-items:flex-start;gap:5px;min-width:0;min-height:94px;padding:11px;border-radius:12px;background:#f8dfb5;border:1px solid #c49761;color:#553722;touch-action:manipulation;text-align:left}
 #abcArcadeDialog .arc-mode strong{font-size:17px;color:var(--mode)}
 #abcArcadeDialog .arc-mode span{font-weight:800;font-size:13px}
 #abcArcadeDialog .arc-mode small{color:#674a35;white-space:normal;font-size:11px;line-height:1.45}
 #abcArcadeDialog .arc-mode:hover,#abcArcadeDialog button:focus-visible{outline:2px solid #9a6431;outline-offset:1px}
 #abcArcadeDialog .arc-foot{margin:11px 0 0;font-size:11px;color:#78583e;line-height:1.55}
 #abcArcadeDialog [hidden]{display:none!important}
 #abcArcadeDialog.playing{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;border:0;border-radius:0;padding:0;overflow:hidden;background:#101b2b;display:flex;flex-direction:column}
 #abcArcadeDialog.playing .arc-head{background:#71492f;color:#fff0d6;flex:none;margin:0;padding:7px max(10px,env(safe-area-inset-right)) 7px max(10px,env(safe-area-inset-left));min-height:49px}
 #abcArcadeDialog.playing h2{font-size:15px;color:#fff0d6}
 #abcArcadeDialog.playing .arc-head button{min-height:34px;font-size:12px;background:#f5dfb6;color:#563720}
 #abcArcadeDialog .arc-status{font-size:11px;color:#ffe1aa;display:block;line-height:1.3}
 #abcArcadeDialog .arc-frame{flex:1;min-height:0;position:relative}
 #abcArcadeDialog iframe{width:100%;height:100%;border:0;display:block;background:#101b2b}
 #abcArcadeDialog .arc-error{position:absolute;inset:0;display:grid;place-content:center;padding:18px;color:#ffe1aa;text-align:center;pointer-events:none}
 @media(max-height:450px){#abcArcadeDialog:not(.playing){padding:10px}#abcArcadeDialog .arc-mode{min-height:62px;padding:7px;gap:2px}#abcArcadeDialog .arc-copy,#abcArcadeDialog .arc-foot{margin:5px 0}#abcArcadeDialog.playing .arc-head{min-height:38px;padding:3px 10px}}
 `;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='abcArcadeDialog';dialog.setAttribute('aria-labelledby','arcadeDialogTitle');
 dialog.innerHTML='<div class="arc-head"><div><h2 id="arcadeDialogTitle">♫ ABC Song 타자연습</h2><span class="arc-status" hidden role="status" aria-live="polite"></span></div><button type="button" data-return>닫기</button></div><section data-picker><p class="arc-copy">난이도를 선택하세요.</p><div class="arc-modes"></div><p class="arc-foot">관리자 테스트 3단계 · 연습 모드는 기존 방식입니다. 노말·하드·헬은 현재 연습 방식 미리보기이며 실제 연속 재생과 보상은 다음 단계에서 적용합니다.</p></section><div class="arc-frame" hidden><div class="arc-error" role="status">게임 불러오는 중…</div></div>';
 document.body.append(dialog);
 const picker=dialog.querySelector('[data-picker]'),host=dialog.querySelector('.arc-frame'),error=dialog.querySelector('.arc-error'),status=dialog.querySelector('.arc-status'),title=dialog.querySelector('h2'),back=dialog.querySelector('[data-return]'),grid=dialog.querySelector('.arc-modes');
 let frame=null,mode=null,ready=false,closing=false;
 const colors=['#397651','#3267a0','#ac631d','#ab3838'];
 for(const [i,m] of ARCADE_MODES.entries()){const b=document.createElement('button');b.type='button';b.className='arc-mode';b.dataset.mode=m.id;b.style.setProperty('--mode',colors[i]);b.innerHTML='<strong>'+m.icon+' '+m.name+'</strong><span>'+m.speed+'</span><small>'+m.description+'</small>';b.addEventListener('click',()=>launch(m.id));grid.append(b);}
 const allowed=child=>!!frame&&dialog.open&&!!mode&&canAccess()&&frame.contentWindow===child;
 window.withGameAccess=(kind,child)=>kind==='test'&&allowed(child);
 window.withArcadeSession=child=>allowed(child)?{mode:mode.id,name:mode.name,preview:mode.id!=='practice'}:null;
 window.withArcadeReady=child=>{if(!allowed(child))return false;ready=true;error.hidden=true;return true;};
 window.withArcadeFinished=child=>{if(!allowed(child))return false;status.textContent='연습 완료 · 집으로 돌아가거나 다시 시작할 수 있어요.';return true;};
 window.withArcadeStarted=child=>{if(!allowed(child))return false;status.textContent=mode.id==='practice'?'기존 연습 모드':'난이도 미리보기 · 기존 연습 방식';return true;};
 window.withArcadeReturn=child=>{if(!allowed(child))return false;close();return true;};
 function launch(id){
  const chosen=ARCADE_MODES.find(m=>m.id===id);if(!chosen||!dialog.open||frame||!canAccess())return false;
  mode=chosen;ready=false;picker.hidden=true;host.hidden=false;error.hidden=false;error.textContent='게임 불러오는 중…';dialog.classList.add('playing');
  title.textContent='ABC Song · '+mode.name;status.hidden=false;status.textContent=mode.id==='practice'?'기존 연습 모드':'난이도 미리보기 · 기존 연습 방식';back.textContent='집으로 돌아가기';
  frame=document.createElement('iframe');frame.title='ABC Song '+mode.name;const f=frame;f.addEventListener('load',()=>{if(frame!==f)return;if(!ready){error.hidden=false;error.textContent='게임을 열지 못했습니다. 집으로 돌아가 다시 시도해 주세요.';}else f.focus();});
  f.src='../games/test/abc.html?arcade=1&v=3';host.append(f);return true;
 }
 function cleanup(){
  if(frame){const f=frame;try{f.contentWindow?.withArcadeStop?.();}catch(e){}frame=null;f.remove();}
  mode=null;ready=false;dialog.classList.remove('playing');picker.hidden=false;host.hidden=true;status.hidden=true;title.textContent='♫ ABC Song 타자연습';back.textContent='닫기';
 }
 function close(){if(closing)return;closing=true;const was=dialog.open;cleanup();if(was)dialog.close();closing=false;if(was)onClose();}
 function open(){if(dialog.open||!canAccess())return false;cleanup();onOpen();dialog.showModal();grid.querySelector('button')?.focus({preventScroll:true});return true;}
 back.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('close',()=>{if(!dialog.open&&frame){cleanup();onClose();}});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});dialog.addEventListener('keyup',e=>e.stopPropagation());
 return {open,close,get isOpen(){return dialog.open;},get isPlaying(){return !!frame&&dialog.open;}};
}

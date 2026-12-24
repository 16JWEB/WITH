import {createLearningStore,LEARNING_MODES} from './abc-learning.js?v=1';
import {createPlayStats} from './game-play-stats.js?v=8-daily10';
// Released world arcade and authenticated test arcade reward settlement.
import {ABC_MAX,createAbcRewardSession,previewAbcReward} from './abc-reward.js?v=arcade-payout-20261224';
export const ARCADE_MODES=Object.freeze([
 Object.freeze({id:'practice',name:'연습',speed:'기존 설정',description:'글자가 도착하면 멈춰서 입력을 기다려요.',icon:'♪'}),
 Object.freeze({id:'normal',name:'노말',speed:'1.0×',description:'연속 재생 · 기본 속도',icon:'★'}),
 Object.freeze({id:'hard',name:'하드',speed:'1.5×',description:'연속 재생 · 빠른 속도',icon:'◆'}),
 Object.freeze({id:'hell',name:'헬',speed:'2.0×',description:'연속 재생 · 최고 속도',icon:'♛'})
]);
export function createArcadeUI({canAccess,onOpen,onClose,wallet=null,publicRelease=false}){
 const rewards=createAbcRewardSession({wallet,canAccess}),learning=createLearningStore({storage:()=>window.localStorage,publicRelease});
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
 #abcArcadeDialog .arc-learning-open{width:100%;margin-top:8px;padding:10px;min-height:42px;background:#70492e;color:#fff5df;border:1px solid #9f6e42;border-radius:9px;font-weight:800}#abcArcadeDialog .arc-learning-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}#abcArcadeDialog .arc-learning-tools select{max-width:130px;background:#fff4df;color:#63402c;border:1px solid #9f6e42;border-radius:6px;padding:5px}#abcArcadeDialog .arc-learning-keys{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:5px;max-height:240px;overflow:auto;overscroll-behavior:contain}#abcArcadeDialog .arc-learning-keys article{display:grid;gap:3px;padding:7px;background:#f6dfb9;border:1px solid #c49761;border-radius:8px}#abcArcadeDialog .arc-learning-keys article[data-weak=true]{background:#f5cfc4;border-color:#b76458}#abcArcadeDialog .arc-learning-keys small{font-size:11px;line-height:1.35;color:#63402c}
 #abcArcadeDialog .arc-foot{margin:11px 0 0;font-size:11px;color:#78583e;line-height:1.55}
 #abcArcadeDialog [hidden]{display:none!important}
 #abcArcadeDialog.playing{position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;border:0;border-radius:0;padding:0;overflow:hidden;background:#101b2b;display:flex;flex-direction:column}
 #abcArcadeDialog.playing .arc-head{background:#71492f;color:#fff0d6;flex:none;margin:0;padding:7px max(10px,env(safe-area-inset-right)) 7px max(10px,env(safe-area-inset-left));min-height:49px}
 #abcArcadeDialog.playing.game-ready .arc-head{display:none}
 #abcArcadeDialog.playing h2{font-size:15px;color:#fff0d6}
 #abcArcadeDialog.playing .arc-head button{min-height:34px;font-size:12px;background:#f5dfb6;color:#563720}
 #abcArcadeDialog .arc-status{font-size:11px;color:#ffe1aa;display:block;line-height:1.3}
 #abcArcadeDialog .arc-frame{flex:1;min-height:0;position:relative}
 #abcArcadeDialog iframe{width:100%;height:100%;border:0;display:block;background:#101b2b}
 #abcArcadeDialog .arc-error{position:absolute;inset:0;display:grid;place-content:center;padding:18px;color:#ffe1aa;text-align:center;pointer-events:none}
 @media(max-height:450px){#abcArcadeDialog:not(.playing){padding:10px}#abcArcadeDialog .arc-mode{min-height:62px;padding:7px;gap:2px}#abcArcadeDialog .arc-copy,#abcArcadeDialog .arc-foot{margin:5px 0}#abcArcadeDialog.playing .arc-head{min-height:38px;padding:3px 10px}}
 `;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='abcArcadeDialog';dialog.setAttribute('aria-labelledby','arcadeDialogTitle');
 dialog.innerHTML='<div class="arc-head"><div><h2 id="arcadeDialogTitle">♫ ABC Song 타자연습</h2><span class="arc-status" hidden role="status" aria-live="polite"></span></div><button type="button" data-return>닫기</button></div><section data-picker><p class="arc-copy">난이도를 선택하세요.</p><div class="arc-modes"></div><button class="arc-learning-open" type="button" data-learning-open>⌨ 타자 숙련도 · 취약 키 도감</button><section data-learning hidden><div class="arc-learning-tools"><label>난이도 <select data-learning-mode><option value="practice">연습</option><option value="normal" selected>NORMAL</option><option value="hard">HARD</option><option value="hell">HELL</option></select></label><label><input type="checkbox" data-learning-weak> 취약 키만</label></div><p data-learning-summary role="status"></p><div class="arc-learning-keys" data-learning-keys></div><p class="arc-foot">정답률은 해당 글자 판정·오타 기준입니다. 판정 구간 밖 오타는 특정 글자에 배정하지 않습니다. 기록은 현재 기기 및 서버 환경별로 저장됩니다.</p></section><p class="arc-foot">완료 시 정답 수에 비례한 기본 코인 + 최고 콤보 보너스 + 피버 추가 코인. 5콤보마다 3정답 피버. 정확도는 학습 기록에만 사용.</p></section><div class="arc-frame" hidden><div class="arc-error" role="status">게임 불러오는 중…</div></div>';
 document.body.append(dialog);
 const picker=dialog.querySelector('[data-picker]'),host=dialog.querySelector('.arc-frame'),error=dialog.querySelector('.arc-error'),status=dialog.querySelector('.arc-status'),title=dialog.querySelector('h2'),back=dialog.querySelector('[data-return]'),grid=dialog.querySelector('.arc-modes');
 let frame=null,mode=null,ready=false,closing=false,gameActive=false;
 const learnPanel=picker.querySelector('[data-learning]'),learnMode=picker.querySelector('[data-learning-mode]'),learnWeak=picker.querySelector('[data-learning-weak]'),learnKeys=picker.querySelector('[data-learning-keys]'),learnSummary=picker.querySelector('[data-learning-summary]'),learnOpen=picker.querySelector('[data-learning-open]');
 function paintLearning(){if(learnPanel.hidden||!canAccess())return;learnKeys.replaceChildren();try{const rows=learning.rows(learnMode.value);learnSummary.textContent='학습 '+rows.filter(r=>r.total>0).length+'/26 · 취약 '+rows.filter(r=>r.weak).length+'개';for(const r of rows.filter(r=>!learnWeak.checked||r.weak)){const card=document.createElement('article');card.dataset.weak=String(r.weak);const title=document.createElement('b');title.textContent=r.key+' · '+r.label;const stats=document.createElement('small');stats.textContent='정답률 '+(r.accuracy===null?'—':r.accuracy+'%')+' · 정답 '+r.hit+' / 오답 '+(r.miss+r.wrong);const timing=document.createElement('small');timing.textContent=r.meanMs===null?'타이밍 기록 없음':'평균 타이밍 오차 '+r.meanMs+'ms · PERFECT '+r.perfect;card.append(title,stats,timing);learnKeys.append(card);}if(!learnKeys.children.length)learnSummary.textContent+=' · 취약 키 없음';}catch{learnSummary.textContent='학습 기록을 불러오지 못했습니다.';}}
 learnOpen.onclick=()=>{learnPanel.hidden=!learnPanel.hidden;learnOpen.setAttribute('aria-expanded',String(!learnPanel.hidden));paintLearning();};learnMode.onchange=paintLearning;learnWeak.onchange=paintLearning;
 const colors=['#397651','#3267a0','#ac631d','#ab3838'];
 for(const [i,m] of ARCADE_MODES.entries()){const b=document.createElement('button');b.type='button';b.className='arc-mode';b.dataset.mode=m.id;b.style.setProperty('--mode',colors[i]);b.innerHTML='<strong>'+m.icon+' '+m.name+'</strong><span>'+m.speed+'</span><small>'+m.description+'</small><small>최대 '+ABC_MAX[m.id]+' 위드코인</small>';b.addEventListener('click',()=>launch(m.id));grid.append(b);}
 const playStats=createPlayStats({game:'drop-the-beat',publicRelease,wallet,menu:picker,anchor:picker.querySelector('p')});
 const allowed=child=>!!frame&&dialog.open&&!!mode&&canAccess()&&frame.contentWindow===child;
 window.withGameAccess=(kind,child)=>(kind==='arcade'||!publicRelease&&kind==='test')&&allowed(child);
 window.withArcadeSession=child=>allowed(child)?{mode:mode.id,name:mode.name,preview:false,publicRelease}:null;
 window.withArcadeReady=child=>{if(!allowed(child))return false;ready=true;error.hidden=true;dialog.classList.add('game-ready');return true;};
 window.withArcadeRewardPreview=(child,score)=>allowed(child)?previewAbcReward(mode.id,score):null;
 window.withArcadeFinished=async(child,id,score)=>{
  if(!allowed(child))return {ok:false,code:'denied'};
  const f=frame;status.textContent='게임 완료 · 보상 확인 중…';
  const promise=rewards.finish(id,score);syncBack();
  const result=await promise;
  let learningSaved;if(result.ok&&score.learning&&frame===f&&allowed(child)){try{learningSaved=learning.save(id,mode.id,score.learning);}catch{learningSaved=false;}}
  let bonus=0;if(result.ok&&mode.id!=='practice'&&score.hits>0){try{bonus=await playStats.complete(id,mode.id,{correct:score.hits,attempted:26+score.wrong});}catch{if(frame===f&&allowed(child)){syncBack();status.textContent='플레이 보너스 저장 실패 · 다시 시도해 주세요.';}return {ok:false,code:'storage'};}}
  if(frame===f&&allowed(child)){syncBack();status.textContent=result.ok?(result.eligible?'위드코인 +'+result.amount.toLocaleString('ko-KR')+' 획득 · 저장 완료':'게임 완료 · 보상 조건 미충족'):'보상 저장 실패 · 결과 화면에서 다시 시도하세요.';if(bonus)status.textContent+=' · 10회 플레이 보너스 +'+bonus+'코인!';}
  return {...result,playBonus:bonus,learningSaved,experience:mode?.id!=='practice'&&score.hits>0?playStats.lastExp:0};
 };
 window.withArcadeBegin=child=>{if(!allowed(child)||!ready)return null;const id=rewards.begin(mode.id);playStats.start();return id;};
 window.withArcadeStarted=child=>{if(!allowed(child)||!rewards.reset())return false;status.textContent=mode.id==='practice'?'기존 연습 모드':mode.speed+' 연속 재생';return true;};
 function locked(){return !!frame&&(gameActive||rewards.pending);}
 function syncBack(){back.disabled=locked();}
 window.withArcadeState=(child,active,state)=>{if(!allowed(child))return false;if(state==='idle'||state==='finished')playStats.stop();else if(state==='paused')playStats.setRunning(false);else if(state==='falling'||state==='waiting')playStats.setRunning(true);gameActive=active===true;syncBack();return true;};
 window.withArcadeReturn=child=>{if(!allowed(child)||locked())return false;close();return true;};
 // Explicit in-game menu action may abandon an unfinished run, but never a pending reward.
 window.withArcadeMenuReturn=child=>{
  if(!allowed(child)||rewards.pending)return false;
  cleanup();grid.querySelector('button')?.focus({preventScroll:true});return true;
 };
 window.withArcadeHardwareBack=child=>allowed(child)&&hardwareBack();
 function hardwareBack(){if(!dialog.open)return false;if(rewards.pending)return true;if(frame&&gameActive){try{frame.contentDocument?.getElementById('arcadeReturn')?.click();}catch{}return true;}if(frame){cleanup();grid.querySelector('button')?.focus({preventScroll:true});}else close();return true;}
 function launch(id){
  const chosen=ARCADE_MODES.find(m=>m.id===id);if(!chosen||!dialog.open||frame||!canAccess())return false;
  mode=chosen;ready=false;picker.hidden=true;host.hidden=false;error.hidden=false;error.textContent='게임 불러오는 중…';dialog.classList.add('playing');
  title.textContent='ABC Song · '+mode.name;status.hidden=false;status.textContent=mode.id==='practice'?'기존 연습 모드':mode.speed+' 연속 재생';back.textContent='집으로 돌아가기';
  frame=document.createElement('iframe');frame.title='ABC Song '+mode.name;const f=frame;f.addEventListener('load',()=>{if(frame!==f)return;if(!ready){error.hidden=false;error.textContent='게임을 열지 못했습니다. 집으로 돌아가 다시 시도해 주세요.';}else f.focus();});
  f.src='../games/test/abc.html?arcade=1&v=19&uiTheme=1';host.append(f);return true;
 }
 function cleanup(){playStats.stop();
  if(frame){const f=frame;try{f.contentWindow?.withArcadeStop?.();}catch(e){}frame=null;f.remove();}
  rewards.reset();gameActive=false;back.disabled=false;mode=null;ready=false;dialog.classList.remove('playing','game-ready');picker.hidden=false;host.hidden=true;status.hidden=true;title.textContent='♫ ABC Song 타자연습';back.textContent='닫기';paintLearning();
 }
 function close(){if(closing||(locked()&&canAccess()))return;closing=true;const was=dialog.open;cleanup();if(was)dialog.close();closing=false;if(was)onClose();}
 function open(){if(dialog.open||!canAccess())return false;cleanup();onOpen();dialog.showModal();grid.querySelector('button')?.focus({preventScroll:true});return true;}
 back.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();hardwareBack();});
 dialog.addEventListener('close',()=>{if(!dialog.open&&frame){cleanup();onClose();}});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();hardwareBack();}});dialog.addEventListener('keyup',e=>e.stopPropagation());
 return {open,close,hardwareBack,get isOpen(){return dialog.open;},get isPlaying(){return !!frame&&dialog.open;}};
}

import {createPlayStats} from './game-play-stats.js?v=8-daily10';
import {COIN_ICON,coinTier,createBalanceCounter,createCoinEffects} from './with-coin-effects.js?v=2';
// Released world arcade and authenticated test arcade reward settlement.
import {ABC_MAX,createAbcRewardSession,previewAbcReward} from './abc-reward.js?v=arcade-payout-20261224';
export const ARCADE_MODES=Object.freeze([
 Object.freeze({id:'practice',name:'연습',speed:'기존 설정',description:'글자가 도착하면 멈춰서 입력을 기다려요.',icon:'♪'}),
 Object.freeze({id:'normal',name:'노말',speed:'1.0×',description:'연속 재생 · 기본 속도',icon:'★'}),
 Object.freeze({id:'hard',name:'하드',speed:'1.5×',description:'연속 재생 · 빠른 속도',icon:'◆'}),
 Object.freeze({id:'hell',name:'헬',speed:'2.0×',description:'연속 재생 · 최고 속도',icon:'♛'})
]);
export function createArcadeUI({canAccess,onOpen,onClose,wallet=null,publicRelease=false,onReaction=null}){
 if(publicRelease)throw new Error('Admin effect module is not a public arcade');
 const rewards=createAbcRewardSession({wallet,canAccess});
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
 #abcArcadeDialog .arc-wallet{display:flex;align-items:center;gap:4px;color:#ffedb2;font-size:11px;white-space:nowrap;flex:none}
 #abcArcadeDialog .arc-wallet img{width:26px;height:26px;flex:none}
 #abcArcadeDialog .arc-wallet strong{font-size:15px;font-variant-numeric:tabular-nums;max-width:24vw;overflow-wrap:anywhere;white-space:normal}
 #abcArcadeDialog .arc-wallet[data-tier="rare"]{color:#e3b8ff;text-shadow:0 0 8px #c177ff}
 #abcArcadeDialog .arc-wallet-label{font-size:10px}
 #abcArcadeDialog .arc-fx{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:8}
 @media(max-width:390px){#abcArcadeDialog .arc-wallet-label{display:none}#abcArcadeDialog.playing .arc-head{gap:5px}#abcArcadeDialog.playing h2{font-size:13px}#abcArcadeDialog.playing .arc-head button{padding:4px 7px}}
 #abcArcadeDialog .arc-frame{flex:1;min-height:0;position:relative}
 #abcArcadeDialog iframe{width:100%;height:100%;border:0;display:block;background:#101b2b}
 #abcArcadeDialog .arc-error{position:absolute;inset:0;display:grid;place-content:center;padding:18px;color:#ffe1aa;text-align:center;pointer-events:none}
 @media(max-height:450px){#abcArcadeDialog:not(.playing){padding:10px}#abcArcadeDialog .arc-mode{min-height:62px;padding:7px;gap:2px}#abcArcadeDialog .arc-copy,#abcArcadeDialog .arc-foot{margin:5px 0}#abcArcadeDialog.playing .arc-head{min-height:38px;padding:3px 10px}}
 `;document.head.append(style);
 const dialog=document.createElement('dialog');dialog.id='abcArcadeDialog';dialog.setAttribute('aria-labelledby','arcadeDialogTitle');
 dialog.innerHTML='<div class="arc-head"><div><h2 id="arcadeDialogTitle">♫ ABC Song 타자연습</h2><span class="arc-status" hidden role="status" aria-live="polite"></span></div><div class="arc-wallet" hidden><img alt=""><span class="arc-wallet-label">인벤토리</span><strong aria-label="보유 위드코인">—</strong></div><button type="button" data-return>닫기</button></div><section data-picker><p class="arc-copy">난이도를 선택하세요.</p><div class="arc-modes"></div><p class="arc-foot">완료 시 정답 수에 비례한 기본 코인 + 최고 콤보 보너스 + 피버 추가 코인. 10콤보마다 5정답 피버 ×2. 정확도는 학습 기록에만 사용.</p></section><div class="arc-frame" hidden><div class="arc-error" role="status">게임 불러오는 중…</div></div>';
 document.body.append(dialog);
 const picker=dialog.querySelector('[data-picker]'),host=dialog.querySelector('.arc-frame'),error=dialog.querySelector('.arc-error'),status=dialog.querySelector('.arc-status'),title=dialog.querySelector('h2'),back=dialog.querySelector('[data-return]'),grid=dialog.querySelector('.arc-modes');
 let frame=null,mode=null,ready=false,closing=false,gameActive=false,settling=false,shownRun=null;
 const badge=dialog.querySelector('.arc-wallet'),badgeCoin=badge.querySelector('img'),badgeAmount=badge.querySelector('strong');badgeCoin.src=COIN_ICON;
 const fxLayer=document.createElement('div');fxLayer.className='arc-fx';fxLayer.setAttribute('aria-hidden','true');dialog.append(fxLayer);
 const effects=createCoinEffects({root:fxLayer}),counter=createBalanceCounter(badgeAmount);
 let latest=wallet?.snapshot??null;
 function syncBalance(s,animate=true){latest=s;if(!settling)counter.set(s?.available?s.balance:null,{animate});}
 wallet?.subscribe(s=>syncBalance(s,dialog.open&&!badge.hidden));
 function stopEffects(){effects.cancel();badge.dataset.tier='gold';settling=false;counter.set(latest?.available?latest.balance:null,{animate:false});}
 function flyReward(f,result,id){
  if(!result?.ok||!result.eligible||result.amount<=0||result.duplicate||shownRun===id)return;
  shownRun=id;badge.dataset.tier=coinTier(result.amount);
  const fr=f.getBoundingClientRect(),tr=badgeCoin.getBoundingClientRect();let from={x:fr.left+fr.width*.5,y:fr.top+fr.height*.65},audioContext=null;
  try{const r=f.contentDocument?.querySelector('#arcadeReward img')?.getBoundingClientRect();if(r&&r.width&&r.height&&r.top>=0&&r.bottom<=fr.height&&r.left>=0&&r.right<=fr.width)from={x:fr.left+r.left+r.width/2,y:fr.top+r.top+r.height/2};audioContext=f.contentWindow?.withArcadeCoinAudio?.()??null;}catch{}
  try{effects.play({amount:result.amount,from,to:{x:tr.left+tr.width/2,y:tr.top+tr.height/2},audioContext});}catch{}
 }
 const colors=['#397651','#3267a0','#ac631d','#ab3838'];
 for(const [i,m] of ARCADE_MODES.entries()){const b=document.createElement('button');b.type='button';b.className='arc-mode';b.dataset.mode=m.id;b.style.setProperty('--mode',colors[i]);b.innerHTML='<strong>'+m.icon+' '+m.name+'</strong><span>'+m.speed+'</span><small>'+m.description+'</small><small>최대 '+ABC_MAX[m.id]+' 위드코인</small>';b.addEventListener('click',()=>launch(m.id));grid.append(b);}
 const playStats=createPlayStats({game:'drop-the-beat',publicRelease,wallet,menu:picker,anchor:picker.querySelector('p')});
 const allowed=child=>!!frame&&dialog.open&&!!mode&&canAccess()&&frame.contentWindow===child;
 window.withGameAccess=(kind,child)=>(kind==='arcade'||!publicRelease&&kind==='test')&&allowed(child);
 window.withArcadeRewardPreview=(child,score)=>allowed(child)?previewAbcReward(mode.id,score):null;
 window.withArcadeSession=child=>allowed(child)?{mode:mode.id,name:mode.name,preview:false,publicRelease}:null;
 window.withArcadeReady=child=>{if(!allowed(child))return false;ready=true;error.hidden=true;return true;};
 window.withArcadeFinished=async(child,id,score)=>{
  if(!allowed(child))return {ok:false,code:'denied'};
  const f=frame;settling=true;status.textContent='게임 완료 · 보상 확인 중…';
  const promise=rewards.finish(id,score);syncBack();
  const result=await promise;
  let bonus=0,experience=0;if(result.ok&&mode.id!=='practice'&&score.hits>0){try{bonus=await playStats.complete(id,mode.id,{correct:score.hits,attempted:26+score.wrong});experience=playStats.lastExp;}catch{if(frame===f&&allowed(child)){settling=false;syncBack();status.textContent='플레이 보너스 저장 실패 · 다시 시도해 주세요.';}return {ok:false,code:'storage'};}}
  if(frame===f&&allowed(child)){if(result.ok)onReaction?.(result.eligible?'success':'failure');settling=false;try{flyReward(f,result,id);}catch{}finally{syncBalance(wallet?.snapshot??latest);syncBack();}status.textContent=result.ok?(result.eligible?'위드코인 +'+result.amount.toLocaleString('ko-KR')+' 획득 · 저장 완료':'게임 완료 · 획득 코인 없음'):'보상 저장 실패 · 결과 화면에서 다시 시도하세요.';if(bonus)status.textContent+=' · 10회 플레이 보너스 +'+bonus+'코인!';}
  return result.ok?{...result,playBonus:bonus,experience}:result;
 };
 window.withArcadeBegin=child=>{if(!allowed(child)||!ready)return null;const id=rewards.begin(mode.id);playStats.start();return id;};
 window.withArcadeStarted=child=>{if(!allowed(child)||!rewards.reset())return false;stopEffects();shownRun=null;status.textContent=mode.id==='practice'?'기존 연습 모드':mode.speed+' 연속 재생';return true;};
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
  mode=chosen;ready=false;picker.hidden=true;host.hidden=false;error.hidden=false;error.textContent='게임 불러오는 중…';dialog.classList.add('playing');badge.hidden=false;syncBalance(wallet?.snapshot??latest,false);
  title.textContent='ABC Song · '+mode.name;status.hidden=false;status.textContent=mode.id==='practice'?'기존 연습 모드':mode.speed+' 연속 재생';back.textContent='집으로 돌아가기';
  frame=document.createElement('iframe');frame.title='ABC Song '+mode.name;const f=frame;f.addEventListener('load',()=>{if(frame!==f)return;if(!ready){error.hidden=false;error.textContent='게임을 열지 못했습니다. 집으로 돌아가 다시 시도해 주세요.';}else f.focus();});
  f.src='../games/test/abc.html?arcade=1&v=13&uiTheme=1';host.append(f);return true;
 }
 function cleanup(){playStats.stop();
  stopEffects();shownRun=null;badge.hidden=true;
  if(frame){const f=frame;try{f.contentWindow?.withArcadeStop?.();}catch(e){}frame=null;f.remove();}
  rewards.reset();gameActive=false;back.disabled=false;mode=null;ready=false;dialog.classList.remove('playing');picker.hidden=false;host.hidden=true;status.hidden=true;title.textContent='♫ ABC Song 타자연습';back.textContent='닫기';
 }
 function close(){if(closing||(locked()&&canAccess()))return;closing=true;const was=dialog.open;cleanup();if(was)dialog.close();closing=false;if(was)onClose();}
 function open(){if(dialog.open||!canAccess())return false;cleanup();onOpen();dialog.showModal();grid.querySelector('button')?.focus({preventScroll:true});return true;}
 back.addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();hardwareBack();});
 dialog.addEventListener('close',()=>{if(!dialog.open&&frame){cleanup();onClose();}});
 dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();hardwareBack();}});dialog.addEventListener('keyup',e=>e.stopPropagation());
 return {open,close,hardwareBack,get isOpen(){return dialog.open;},get isPlaying(){return !!frame&&dialog.open;}};
}

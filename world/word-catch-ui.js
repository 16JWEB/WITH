import {confirmInGame} from './world-confirmation.mjs?v=1';
import {createPlayStats} from './game-play-stats.js?v=8-daily10';
import {rewardText} from './arcade-combo-reward.js?v=1';
import {MODES,LEVELS,normalize,wordPool,createRound,createWordHistory,updateRecord,wordMastery,isFever,maxReward,rewardRate} from './word-catch-engine.js?v=arcade-payout-20261224';
const ROOT=new URL('../data/jini-vocabulary/',import.meta.url);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function createLanePicker(random=Math.random){
 const plans=new Map();
 return {reset:()=>plans.clear(),pick(seq,cols){
  let lanes=plans.get(cols);if(!lanes){lanes=[];plans.set(cols,lanes);}
  while(lanes.length<seq){
   const last=lanes.at(-1),repeated=lanes.length>=2&&last===lanes.at(-2);
   const choices=Array.from({length:cols},(_,n)=>n).filter(n=>!repeated||cols===1||n!==last);
   lanes.push(choices[Math.floor(random()*choices.length)]);
  }
  return lanes[seq-1];
 }};
}
export function createWordCatchUI({wallet,canAccess,onOpen,onClose,avatar=null,winter=false,publicRelease=false,onReaction=null}){
 const rewardCoin=new URL(publicRelease?'./with-coin.svg':'./with-coin-admin.svg?v=1',import.meta.url).href;
 const storage=createWordHistory({canAccess,publicRelease}),cache=new Map(),lanePicker=createLanePicker();
 let history={},queue=Promise.resolve(),storageError=false,manifest=null,mode='normal',level='all',round=null,runId='',raf=0,clock=0,last=0,countdown=0,phase='menu',busy=false,effects=[],positions=new Map(),pool=[],previous='',epoch=0,receipt=null,awaitingReady=false;
 const dialog=document.createElement('dialog');dialog.id='wordCatchDialog';
 // Keep landscape touch keys at the device's portrait width, independent of browser chrome.
 const portraitWidth=Math.min(window.screen.width,window.screen.height);
 if(Number.isFinite(portraitWidth)&&portraitWidth>0)dialog.style.setProperty('--wc-portrait-width',`${portraitWidth}px`);
 const style=document.createElement('style');style.textContent=
 '#wordCatchDialog{box-sizing:border-box;width:min(700px,calc(100% - 20px));max-width:none;max-height:calc(100% - 20px);margin:auto;padding:16px;background:linear-gradient(145deg,#222744,#483963);border:2px solid #c1a5ec;color:#fff0d0;border-radius:18px;overflow:auto;touch-action:pan-y;box-shadow:0 14px 55px #15102399;font:14px system-ui,sans-serif}'+
 '#wordCatchDialog::backdrop{background:#17152ac0}#wordCatchDialog *{box-sizing:border-box}#wordCatchDialog [hidden]{display:none!important}#wordCatchDialog h2,#wordCatchDialog h3{margin:0}#wordCatchDialog button{background:#413959;color:#fff0d0;border:1px solid #a891d0;border-radius:10px;min-height:38px;padding:8px 12px;touch-action:manipulation;font:inherit;font-weight:700}#wordCatchDialog button:disabled{opacity:.5}#wordCatchDialog button[aria-pressed=true]{background:#f1d894;color:#39284e;border-color:#ffebbe}#wordCatchDialog .wc-head,#wordCatchDialog .wc-stats,#wordCatchDialog .wc-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#wordCatchDialog .wc-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 14px}#wordCatchDialog .wc-modes{grid-template-columns:repeat(3,minmax(0,1fr))}#wordCatchDialog small{display:block;color:#ded4f5;font-size:11px;font-weight:400}#wordCatchDialog .wc-start{width:100%;background:#d8c4f5;color:#30213e;border-color:#eee0ff;margin:10px 0}#wordCatchDialog .wc-note{font-size:12px;color:#e2d8f6;line-height:1.5;margin:8px 0}#wordCatchDialog .wc-table{width:100%;border-collapse:collapse;font-size:12px}#wordCatchDialog .wc-table td,#wordCatchDialog .wc-table th{padding:7px 4px;text-align:right;border-bottom:1px solid #8e80b23b}#wordCatchDialog .wc-table td:first-child,#wordCatchDialog .wc-table th:first-child{text-align:left;overflow-wrap:anywhere}#wordCatchDialog .wc-scroll{max-height:48vh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;isolation:isolate;border-top:1px solid #8e80b255}#wordCatchDialog .wc-scroll .wc-table{border-collapse:separate;border-spacing:0}#wordCatchDialog .wc-scroll thead th{position:sticky;top:0;z-index:2;background:#302c4d;background-clip:padding-box;box-shadow:0 1px 0 #a891d080;white-space:nowrap}#wordCatchDialog input{min-width:0;width:100%;padding:9px 12px;border:1px solid #b9a6e2;border-radius:9px;background:#211c39;color:white;font:16px system-ui;outline-color:#ffe1a3}'+
 '#wordCatchDialog.wc-playing{position:fixed;inset:0;width:100%;height:100dvh;max-height:none;max-width:none;margin:0;padding:0;border:0;border-radius:0;overflow:hidden;display:flex;flex-direction:column;background:#1e2546}#wordCatchDialog .wc-play{display:flex;flex:1;min-height:0;flex-direction:column}#wordCatchDialog .wc-stats{flex:none;min-height:34px;padding:6px 10px;background:#23213d;color:#fce4ac;font-size:12px}#wordCatchDialog .wc-heart{color:#ff91ac;letter-spacing:2px}#wordCatchDialog .wc-field{position:relative;flex:1;min-height:0;overflow:hidden}#wordCatchDialog canvas{width:100%;height:100%;display:block;touch-action:none}#wordCatchDialog .wc-count{position:absolute;inset:0;display:grid;place-content:center;font-size:clamp(30px,9vw,90px);font-weight:900;text-shadow:0 0 20px #ffdf96;pointer-events:none}#wordCatchDialog .wc-input{flex:none;padding:6px 10px max(6px,env(safe-area-inset-bottom));background:#25203d;display:flex;gap:6px;align-items:center}#wordCatchDialog .wc-input input{flex:1}#wordCatchDialog .wc-input button{flex:none;min-height:36px;padding:6px 10px}#wordCatchDialog .wc-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}#wordCatchDialog .wc-result{background:#ffffff0c;border:1px solid #a893cf66;border-radius:10px;padding:12px}#wordCatchDialog .wc-result b{display:block;font-size:22px;color:#ffe5a3}'+
 '@media(max-width:480px){#wordCatchDialog{padding:10px}#wordCatchDialog .wc-options button{padding:6px 3px;font-size:12px}#wordCatchDialog .wc-stats{font-size:10px;gap:4px}#wordCatchDialog .wc-input{padding:4px 7px}#wordCatchDialog .wc-table{font-size:11px}}';
 style.textContent+='#wordCatchDialog .wc-book-tools{display:flex;gap:6px;flex-wrap:wrap;margin:9px 0}#wordCatchDialog .wc-book-tools button{font-size:12px;padding:6px 9px;min-height:36px}#wordCatchDialog .wc-book-tools button[aria-pressed=true]{background:#f1d894;color:#39284e}#wordCatchDialog .wc-book-word{display:inline-flex;align-items:center;gap:3px;flex-wrap:wrap}#wordCatchDialog .wc-listen{font-size:12px;min-height:32px;padding:3px 7px}#wordCatchDialog .wc-mastery{display:inline-block;font-size:10px;font-weight:750;color:#e2d8f6;white-space:nowrap}#wordCatchDialog .wc-mastery[data-rank="1"]{color:#ffc2ad}#wordCatchDialog .wc-mastery[data-rank="3"],#wordCatchDialog .wc-mastery[data-rank="4"]{color:#b8f4d7}#wordCatchDialog .wc-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px 2px;max-height:48vh;overflow:auto;overscroll-behavior:contain}#wordCatchDialog .wc-collect-card,#wordCatchDialog .wc-review-card{padding:14px;border:1px solid #bba1dc;border-radius:13px;background:linear-gradient(145deg,#302a4e,#51436a);overflow-wrap:anywhere}#wordCatchDialog .wc-collect-card h3{font-size:18px;color:#ffebc0;margin:6px 0}#wordCatchDialog .wc-collect-card p{margin:6px 0}#wordCatchDialog .wc-review-card{text-align:center;min-height:180px;display:grid;align-content:center;gap:10px;margin:12px 0}#wordCatchDialog [data-review-word]{font-size:clamp(23px,5vw,38px);color:#ffe8af}#wordCatchDialog [data-review-answer]{font-size:17px;line-height:1.5}#wordCatchDialog .wc-review-actions{display:flex;gap:8px;flex-wrap:wrap}#wordCatchDialog .wc-review-actions button{flex:1}#wordCatchDialog [data-review-known]{background:#31594d}#wordCatchDialog [data-review-missed]{background:#6b414d}@media(max-width:480px){#wordCatchDialog .wc-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#wordCatchDialog .wc-collect-card{padding:9px}#wordCatchDialog .wc-table{min-width:430px}#wordCatchDialog .wc-book-tools button{font-size:11px}}';

 // Menu readability: high-contrast secondary labels, accessible focus and narrow viewport fit.
 style.textContent+='#wordCatchDialog:not(.wc-playing){width:min(760px,calc(100% - 20px));max-width:calc(100vw - 20px);max-height:calc(100dvh - 20px);overflow-x:hidden}#wordCatchDialog [data-menu] .wc-options button{min-width:0;min-height:58px;padding:9px 5px;line-height:1.35;font-size:15px;overflow-wrap:anywhere}#wordCatchDialog [data-menu] .wc-options button small{font-size:12px;font-weight:650;color:#f1e8ff;line-height:1.4;margin-top:2px}#wordCatchDialog [data-menu] .wc-options button[aria-pressed=true]{color:#30213e;background:#d8c4f5;border-color:#eee0ff}#wordCatchDialog [data-menu] .wc-options button[aria-pressed=true] small{color:#49335f;font-weight:750}#wordCatchDialog [data-menu] .wc-note{color:#f1e8ff;font-size:13px;line-height:1.6;overflow-wrap:anywhere}#wordCatchDialog .wc-start{color:#30213e;font-size:15px;font-weight:800;min-height:44px}#wordCatchDialog button:focus-visible{outline:2px solid #fff1b9;outline-offset:2px}#wordCatchDialog .wc-head h2{font-size:clamp(18px,3.7vw,23px);line-height:1.25}#wordCatchDialog [data-menuhead]{flex-wrap:nowrap}#wordCatchDialog [data-menuhead] button{flex:none;white-space:nowrap}@media(max-width:480px){#wordCatchDialog [data-menu] .wc-options button{font-size:13px;min-height:48px;padding:6px 3px}#wordCatchDialog [data-menu] .wc-options button small{font-size:11px}#wordCatchDialog [data-menu] .wc-note{font-size:12px}#wordCatchDialog [data-menu] .wc-options{gap:5px;margin:6px 0 10px}}@media(max-width:330px){#wordCatchDialog [data-menu] [data-level]{grid-template-columns:repeat(2,minmax(0,1fr))}}';
 style.textContent+='#wordCatchDialog .wc-stats{flex-wrap:nowrap;gap:4px}#wordCatchDialog .wc-stats [data-quit]{margin-left:auto;flex:none;min-height:25px;padding:3px 7px;font-size:11px;white-space:nowrap}#wordCatchDialog .wc-stats>span,#wordCatchDialog .wc-stats>b{white-space:nowrap}#wordCatchDialog .wc-input input{min-width:0}#wordCatchDialog .wc-input [data-enter]{min-width:44px;font-size:20px;line-height:1}#wordCatchDialog .wc-keyrow button[data-key="enter"]{flex:0 1 20%;font-size:20px}#wordCatchDialog .wc-keyrow:nth-child(3) button[data-key="backspace"]{flex:0 1 calc((100% - 9 * var(--wc-key-gap,5px))/8);font-size:17px}@media(max-width:360px){#wordCatchDialog .wc-stats{padding:5px;gap:3px;font-size:9px}#wordCatchDialog .wc-heart{letter-spacing:0}#wordCatchDialog .wc-stats [data-quit]{padding:3px 5px;font-size:10px}}';
 // Built-in keyboard stays within the game layout.
 style.textContent+='#wordCatchDialog.wc-touch{inset:0 0 auto;touch-action:none}#wordCatchDialog .wc-keyboard{--wc-key-gap:5px;flex:none;display:grid;gap:6px;padding:5px 6px max(6px,env(safe-area-inset-bottom));background:#211d39;user-select:none;-webkit-user-select:none;touch-action:manipulation}#wordCatchDialog .wc-keyrow{display:flex;justify-content:center;gap:var(--wc-key-gap);min-width:0}#wordCatchDialog .wc-keyrow button{flex:0 1 calc((100% - 9 * var(--wc-key-gap))/10);min-width:0;min-height:0;height:clamp(32px,5.5dvh,46px);padding:0;border-radius:7px;background:#4b3c70;color:#fff3dc;border:1px solid #ad96d5;font-size:clamp(15px,4.3vw,21px);font-weight:700;box-shadow:0 2px 0 #151126;touch-action:manipulation}#wordCatchDialog .wc-keyrow button:active{background:#e5ca8e;color:#31254b;transform:translateY(1px);box-shadow:none}#wordCatchDialog .wc-keyrow button[data-key="space"]{flex:1;font-size:13px}#wordCatchDialog .wc-keyrow button[data-key="clear"],#wordCatchDialog .wc-keyrow button[data-key="backspace"]{flex:0 1 20%;font-size:12px}#wordCatchDialog .wc-keyrow button[data-key="-"]{flex:0 1 12%}#wordCatchDialog.wc-touch .wc-input input{caret-color:transparent;pointer-events:none}#wordCatchDialog.wc-touch .wc-input{padding:4px 6px}'+
 '@media(orientation:landscape) and (max-height:550px){#wordCatchDialog.wc-touch .wc-play{display:flex;flex-direction:column;gap:0}#wordCatchDialog.wc-touch .wc-stats{min-height:27px;padding:2px 8px;font-size:11px;gap:6px}#wordCatchDialog.wc-touch .wc-stats [data-quit]{min-height:23px;padding:2px 8px}#wordCatchDialog.wc-touch .wc-field{flex:1;min-height:0}#wordCatchDialog.wc-touch .wc-input{padding:2px 6px;gap:4px;width:100%;max-width:var(--wc-portrait-width,100lvh);align-self:center}#wordCatchDialog.wc-touch .wc-input input{height:27px;padding:2px 8px;font-size:14px}#wordCatchDialog.wc-touch .wc-input [data-enter]{height:27px;min-height:27px;padding:0 10px;font-size:17px}#wordCatchDialog.wc-touch .wc-keyboard{flex:none;align-content:center;min-height:0;gap:3px;padding:2px max(6px,env(safe-area-inset-right)) max(2px,env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left))}#wordCatchDialog.wc-touch .wc-keyrow{width:100%;max-width:calc(var(--wc-portrait-width,100lvh) - 12px);margin:0 auto;gap:var(--wc-key-gap)}#wordCatchDialog.wc-touch .wc-keyrow button{height:clamp(19px,calc((100dvh - 230px)/4),34px);font-size:clamp(12px,4.2dvh,16px);line-height:1;border-radius:5px;box-shadow:none}#wordCatchDialog.wc-touch .wc-keyrow button[data-key="clear"],#wordCatchDialog.wc-touch .wc-keyrow button[data-key="space"]{font-size:12px}#wordCatchDialog.wc-touch .wc-keyrow button[data-key="backspace"],#wordCatchDialog.wc-touch .wc-keyrow button[data-key="enter"]{font-size:16px}}';
 style.textContent+='#wordCatchDialog .wc-coin-result{margin:12px 0;padding:14px 12px;border:1px solid #e9c56e;border-radius:12px;background:#342844;text-align:center;color:#ffe8ae}#wordCatchDialog .wc-coin-result strong{display:flex;justify-content:center;align-items:center;gap:8px;font-size:clamp(25px,6vw,38px);line-height:1.2;color:#ffdf86;margin:5px 0;font-variant-numeric:tabular-nums}#wordCatchDialog .wc-coin-result .wc-reward-coin{width:56px;height:56px;object-fit:contain;filter:drop-shadow(0 0 5px #ffcf7055)}#wordCatchDialog .wc-coin-result .wc-reward-coin.rare{filter:drop-shadow(0 0 8px #ba78ff) drop-shadow(0 0 13px #b660ff)}#wordCatchDialog [data-coin-balance] img{width:20px;height:20px;object-fit:contain;vertical-align:middle;margin-right:4px}#wordCatchDialog .wc-coin-result p{margin:4px 0;font-size:12px;line-height:1.45}#wordCatchDialog [data-coins]{color:#ffe4a1;font-weight:800;white-space:nowrap}#wordCatchDialog .wc-reward-guide{margin:7px 0 12px;color:#ffe4a1;font-size:12px;line-height:1.5}';
 style.textContent+='#wordCatchDialog [data-ready]{font-size:22px;font-weight:900;border:2px solid #ffefc2;box-shadow:0 5px 0 #94703d,0 8px 18px #191225aa;transition:transform .09s,filter .09s,box-shadow .09s;touch-action:manipulation}#wordCatchDialog [data-ready]:active:not(:disabled){transform:translateY(4px) scale(.97);filter:brightness(.94);box-shadow:0 1px 0 #94703d}#wordCatchDialog [data-start]:active:not(:disabled){transform:scale(.97);filter:brightness(.92)}@media(prefers-reduced-motion:reduce){#wordCatchDialog [data-ready]{transition:none}}';
 style.textContent+='#wordCatchDialog .arcade-book-level{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0}#wordCatchDialog .arcade-book-level button{padding:5px;font-size:13px}';
 document.head.append(style);
 dialog.innerHTML='<div class="wc-head" data-menuhead><h2>✦ '+(publicRelease?'WORD CATCH':'CATCH CATCH')+'</h2><button data-close>나가기</button></div><section data-menu><p class="wc-note">하늘에서 떨어지는 영단어를 타이핑하고 우사기의 마법 올가미로 수집해요!</p><p class="wc-note">초등·중등·고등 전체 단어 혼합 출제</p><b>난이도</b><div class="wc-options wc-modes" data-mode><button data-value="normal">NORMAL<small>12개 · ♥ 7</small></button><button data-value="hard">HARD<small>18개 · ♥ 6</small></button><button data-value="hell">HELL<small>25개 · ♥ 5</small></button></div><p class="wc-reward-guide" data-reward-guide></p><button class="wc-start" data-start>게임 시작 · 약 1분</button><div class="wc-actions"><button data-book>📖 단어 도감</button><span data-note class="wc-note" role="status"></span></div><p class="wc-note">영어와 한글 뜻을 함께 표시합니다. 정답 단어는 영어 음성으로 자동 재생됩니다. 시간 초과마다 목숨 1개 감소, 오타는 목숨을 차감하지 않습니다. '+(publicRelease?'획득 기록과 위드코인은 정식 월드에 저장됩니다.':'테스트 전용 기록 및 코인.')+'</p></section><section class="wc-play" data-play hidden><div class="wc-stats"><b data-time>01:00</b><span data-progress>0/12</span><span data-combo>COMBO 0</span><span data-coins>✦ 코인 +0</span><span class="wc-heart" data-life></span><button type="button" data-quit>중단</button></div><div class="wc-field"><canvas aria-label="떨어지는 단어와 마법 올가미"></canvas><div class="wc-count" data-count hidden></div><button data-ready hidden style="position:absolute;inset:0;margin:auto;width:min(220px,85%);height:54px;background:#f1d894;color:#39284e;z-index:2">▶ 게임 시작</button></div><div class="wc-input"><input data-type type="text" lang="en-US" aria-label="영단어 입력" placeholder="영단어를 입력하세요" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" inputmode="email" enterkeyhint="done"><button type="button" data-enter aria-label="입력 완료">↵</button></div><div class="wc-keyboard" data-keyboard role="group" aria-label="게임 영문 자판" hidden></div></section><section data-result hidden></section><section data-collection hidden><div class="wc-head"><h3>📖 나의 단어 도감</h3><button data-menu-back>메뉴</button></div><p data-summary class="wc-note"></p><input data-search placeholder="영어 또는 한글 뜻 검색"><div data-book-level class="arcade-book-level" role="group" aria-label="도감 학년"><button type="button" data-book-grade="all" aria-pressed="true">전체</button><button type="button" data-book-grade="elementary" aria-pressed="false">초등</button><button type="button" data-book-grade="middle" aria-pressed="false">중등</button><button type="button" data-book-grade="high" aria-pressed="false">고등</button></div><div class="wc-book-tools"><button data-only aria-pressed="false">획득 단어만 보기</button><button data-weak aria-pressed="false">취약 단어</button><button data-cards aria-pressed="false">획득 카드</button><button data-review-start>취약 단어 복습</button></div><p class="wc-note" data-book-status role="status"></p><div class="wc-scroll" data-book-table><table class="wc-table"><thead><tr><th>단어</th><th>출현</th><th>성공</th><th>놓침</th><th>성공률</th><th>평균/최고</th></tr></thead><tbody data-rows></tbody></table></div><div class="wc-cards" data-book-cards hidden></div><div class="wc-actions"><button data-prev>이전</button><span data-page-label></span><button data-next>다음</button></div><p class="wc-note">숙련도는 게임 성공률과 복습 평가를 바탕으로 표시됩니다. 발음은 기기 음성 기능을 사용합니다.</p></section><section data-review hidden><div class="wc-head"><h3>취약 단어 복습</h3><button data-review-back>도감으로</button></div><p class="wc-note" data-review-progress></p><div class="wc-review-card"><b data-review-word></b><small data-review-ipa></small><button data-review-speak>발음 듣기</button><div data-review-answer hidden></div><button data-review-reveal>뜻 확인</button></div><div class="wc-review-actions"><button data-review-missed hidden>다시 복습</button><button data-review-known hidden>알고 있어요</button></div><p class="wc-note" data-review-status role="status"></p></section>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),$$=s=>[...dialog.querySelectorAll(s)],menu=$('[data-menu]'),play=$('[data-play]'),result=$('[data-result]'),collection=$('[data-collection]'),input=$('[data-type]'),canvas=$('canvas'),ctx=canvas.getContext('2d'),note=$('[data-note]');
 const keyboard=$('[data-keyboard]'),touchMedia=matchMedia('(any-pointer:coarse),(pointer:coarse)');
 let touchKeyboard=false;
 for(const keys of ['qwertyuiop','asdfghjkl',[...'zxcvbnm','backspace'],['-','clear','space','enter']]){
  const row=document.createElement('div');row.className='wc-keyrow';
  for(const key of keys){const b=document.createElement('button');b.type='button';b.dataset.key=key;b.textContent=({clear:'지우기',space:'SPACE',backspace:'⌫',enter:'↵'})[key]||key.toUpperCase();b.setAttribute('aria-label',({clear:'전체 지우기',space:'공백',backspace:'한 글자 지우기',enter:'입력 완료','-':'하이픈'})[key]||key);row.append(b);}keyboard.append(row);
 }
 function configureKeyboard(){touchKeyboard=touchMedia.matches||(navigator.maxTouchPoints>0&&/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));keyboard.hidden=!touchKeyboard;dialog.classList.toggle('wc-touch',touchKeyboard);input.readOnly=touchKeyboard;input.tabIndex=touchKeyboard?-1:0;input.inputMode=touchKeyboard?'none':pool.some(w=>/\s/.test(w.answer))?'text':'email';if(touchKeyboard){input.blur();const active=document.activeElement;if(active?.matches('input,textarea,[contenteditable=true]'))active.blur();}}
 function gameFocus(){if(!touchKeyboard)input.focus({preventScroll:true});}
 input.addEventListener('focus',()=>{if(touchKeyboard)input.blur();});
 function virtualKey(key){if(!touchKeyboard||!round||phase!=='playing'||!canAccess()||round.state.done||awaitingReady||countdown>0||cramped||layoutOverflow||document.hidden)return;
  if(key==='enter'){submitEntry();return;}
  if(key==='clear'){input.value='';inputChanged();return;}
  if(key==='backspace')input.value=input.value.slice(0,-1);else if(key==='space'){if(!input.value||input.value.endsWith(' '))return;input.value+=' ';}else if(/^[a-z-]$/.test(key)&&input.value.length<128)input.value+=key;else return;
  inputChanged();
 }
 keyboard.addEventListener('pointerdown',e=>{if(e.target.closest('[data-key]'))e.preventDefault();});
 keyboard.addEventListener('click',e=>{const b=e.target.closest('[data-key]');if(b)virtualKey(b.dataset.key);});
 dialog.addEventListener('keydown',e=>{if(!touchKeyboard||phase!=='playing'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;const k=e.key.toLowerCase();if(/^[a-z-]$/.test(k)||k==='backspace'||(k===' '&&e.target.tagName!=='BUTTON')){e.preventDefault();virtualKey(k===' '?'space':k);}else if(k==='enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();virtualKey('enter');}});
 let bookLevel='all',bookPool=[],page=0,only=false,weakOnly=false,cardView=false,bookById=new Map(),reviewSession=null;const textCache=new Map();let cramped=false,layoutOverflow=false,speechEpoch=0;
 const playStats=createPlayStats({game:'word-catch',publicRelease,wallet,menu,anchor:menu.querySelector('p')});
 function show(p){if(p==='playing')playStats.start(false);else playStats.stop();if(p!=='playing')avatar?.dispose();phase=p;menu.hidden=p!=='menu';play.hidden=p!=='playing';result.hidden=p!=='result';collection.hidden=p!=='collection';$('[data-review]').hidden=p!=='review';if(p!=='review'&&p!=='collection'&&!(p==='result'&&round?.state.reason!=='abort'))stopSpeech();$('[data-menuhead]').hidden=p==='playing';dialog.classList.toggle('wc-playing',p==='playing');if(p!=='playing'){dialog.style.height='';dialog.style.top='';dialog.classList.remove('wc-touch');keyboard.hidden=true;input.readOnly=false;input.tabIndex=0;touchKeyboard=false;}}
 function choose(){for(const [sel,value] of [['[data-level]',level],['[data-mode]',mode]])for(const b of $$(sel+' button'))b.setAttribute('aria-pressed',String(b.dataset.value===value));for(const b of $$('[data-mode] button')){const q=MODES[b.dataset.value];b.querySelector('small').textContent=q.count+'개 · 목숨 '+q.life+' · 최대 '+q.cap+'코인';}const m=MODES[mode];$('[data-reward-guide]').textContent='위드코인 · 단어당 약 ×'+rewardRate(m.coin,m)+' · 최고 콤보 보너스 · 5콤보마다 3정답 피버 약 +'+rewardRate(m.fever,m)+' · 최대 '+maxReward(m)+'코인 (합산 반올림) · 초/중/고 '+({normal:'6/4/2',hard:'5/7/6',hell:'4/9/12'}[mode])+'개';}
 choose();
 for(const b of $$('[data-level] button'))b.onclick=()=>{if(!busy){level=b.dataset.value;choose();}};
 for(const b of $$('[data-mode] button'))b.onclick=()=>{if(!busy){mode=b.dataset.value;choose();}};
 async function load(which){
  if(!manifest){const response=await fetch(new URL('manifest.json',ROOT),{cache:'no-cache'});if(!response.ok)throw Error('manifest');manifest=await response.json();if(manifest.schemaVersion!==1||!Array.isArray(manifest.files))throw Error('manifest');}
  const levels=which==='all'?Object.keys(LEVELS):[which];
  const lists=await Promise.all(levels.map(async k=>{if(cache.has(k))return cache.get(k);const info=manifest.files.find(f=>f.name===k+'.json');if(!info)throw Error('level');const response=await fetch(new URL(info.name+'?v='+encodeURIComponent(info.gitBlobSha),ROOT));if(!response.ok)throw Error('data');const rows=await response.json();if(!Array.isArray(rows)||rows.length!==info.count)throw Error('count');const list=wordPool(rows,k);if(list.length!==rows.length||new Set(list.map(w=>w.id)).size!==list.length)throw Error('invalid vocabulary');cache.set(k,list);return list;}));return lists.flat();
 }
 function save(e){history[e.word.id]=updateRecord(history[e.word.id],e);queue=queue.then(()=>storage.record(e)).catch(()=>{storageError=true;});}
 function reset(){stopSpeech();avatar?.dispose();sceneryCache=null;textCache.clear();layoutOverflow=false;cramped=false;input.disabled=false;cancelAnimationFrame(raf);raf=0;round=null;effects=[];positions.clear();lanePicker.reset();input.value='';previous='';receipt=null;}
 function close(force=false){if(!dialog.open)return true;if(!force&&(phase==='playing'||busy))return false;playStats.stop();if(round&&!round.state.done)round.abort();epoch++;stopSpeech();reviewSession=null;reset();busy=false;dialog.close();onClose();return true;}
 function open(){if(dialog.open||!canAccess())return false;epoch++;reset();$('[data-start]').disabled=false;$('[data-book]').disabled=false;for(const b of dialog.querySelectorAll('[data-level] button,[data-mode] button'))b.disabled=false;manifest=null;cache.clear();note.textContent='';show('menu');choose();onOpen();dialog.showModal();return true;}
 function hardwareBack(){if(!dialog.open)return false;if(busy)return true;if(phase==='playing'){void quit(true);return true;}if(phase==='review'){backToBook();return true;}if(phase!=='menu'){show('menu');return true;}close();return true;}
 $('[data-close]').onclick=()=>close();dialog.addEventListener('cancel',e=>{e.preventDefault();hardwareBack();});dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();hardwareBack();}});dialog.addEventListener('keyup',e=>e.stopPropagation());
 const viewport=()=>{if(phase!=='playing')return;if(touchKeyboard){dialog.style.height=innerHeight+'px';dialog.style.top='0px';return;}const v=window.visualViewport;if(v){dialog.style.height=v.height+'px';dialog.style.top=v.offsetTop+'px';}};
 window.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);
 async function start(){
  if(busy||!canAccess()||!dialog.open)return;busy=true;const generation=++epoch;note.textContent='단어 불러오는 중…';$('[data-start]').disabled=true;$('[data-book]').disabled=true;for(const b of dialog.querySelectorAll('[data-level] button,[data-mode] button'))b.disabled=true;
  try{await queue;const [words,records]=await Promise.all([load('all'),storage.read()]);if(generation!==epoch||!canAccess()||!dialog.open)return;pool=words;history=records;storageError=false;reset();runId=crypto.randomUUID();round=createRound({mode,pool,history,onEvent:save,mixed:true});clock=0;countdown=3;last=performance.now();configureKeyboard();awaitingReady=true;show('playing');viewport();$('[data-ready]').hidden=!awaitingReady;if(!awaitingReady)gameFocus();raf=requestAnimationFrame(frame);}
  catch(e){note.textContent='단어 또는 저장소를 불러오지 못했어요. 연결 및 저장 권한을 확인하고 다시 시도해 주세요.';console.warn('WORD CATCH load',e);}
  finally{if(generation===epoch){busy=false;$('[data-start]').disabled=false;$('[data-book]').disabled=false;for(const b of dialog.querySelectorAll('[data-level] button,[data-mode] button'))b.disabled=false;}}
 }
 $('[data-start]').onclick=start;
 $('[data-ready]').onclick=()=>{if(!awaitingReady||phase!=='playing'||!round||!canAccess())return;awaitingReady=false;$('[data-ready]').hidden=true;last=performance.now();gameFocus();};
 function inputChanged(){if(!round||phase!=='playing'||!canAccess()||round.state.done)return;if(awaitingReady||countdown>0||cramped||layoutOverflow||document.hidden){input.value='';previous='';return;}const text=input.value,answer=normalize(text);if(!answer){round.corrected();previous=text;return;}const active=round.state.active;if(active.some(c=>c.word.answer.startsWith(answer)))round.corrected();
  // Full words are unambiguous because overlapping prefixes cannot spawn together.
  const found=active.find(c=>c.word.answer===answer);if(found){const p=positions.get(found.seq);const card=round.type(text);if(card){speakCaughtWord(card.word);onReaction?.(round.state.combo>=3?'combo':'correct');}if(card&&p)effects.push({x:p.x,y:p.y,cw:p.cw,ch:p.ch,word:card.word.word,meaning:card.word.meaning,layout:p,at:performance.now(),combo:round.state.combo});input.value='';previous='';return;}
  if(text.length>previous.length&&!active.some(c=>c.word.answer.startsWith(answer))){round.wrong(previous);onReaction?.('wrong');}previous=text;
 }
 function submitEntry(){if(!round||phase!=='playing'||!canAccess()||round.state.done||awaitingReady||countdown>0||cramped||layoutOverflow||document.hidden)return;inputChanged();round.commitWrong();input.value='';previous='';}
 $('[data-enter]').addEventListener('pointerdown',e=>e.preventDefault());$('[data-enter]').onclick=()=>{submitEntry();gameFocus();};
 input.addEventListener('input',e=>{if(!e.isComposing)inputChanged();});input.addEventListener('compositionend',inputChanged);input.addEventListener('paste',e=>e.preventDefault());input.addEventListener('drop',e=>e.preventDefault());input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submitEntry();}});canvas.addEventListener('pointerdown',gameFocus);
 $('[data-quit]').onclick=()=>void quit(false);
 async function quit(returnToMenu){
  if(!dialog.open||phase!=='playing'||busy||!round||round.state.done)return;
  const active=round,generation=epoch;
  const accepted=await confirmInGame({title:returnToMenu?'메뉴로 돌아갈까요?':'게임을 중단할까요?',message:'획득 단어는 저장되고 코인은 지급되지 않습니다.',confirmLabel:'중단하기'});
  if(!accepted||!dialog.open||phase!=='playing'||busy||epoch!==generation||round!==active||active.state.done)return;
  active.abort();await finish();
  if(returnToMenu&&dialog.open&&epoch===generation&&round===active&&phase==='result'&&!busy)show('menu');
 }
 function size(){const b=canvas.getBoundingClientRect(),w=Math.max(1,b.width),h=Math.max(1,b.height),d=Math.min(window.devicePixelRatio||1,1.75);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}ctx.setTransform(d,0,0,d,0,0);return {w,h};}
 function ellipse(x,y,rx,ry,color,angle=0){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();}
 function star(x,y,r,color){ctx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,k=i%2?r*.44:r;ctx.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);}ctx.closePath();ctx.fillStyle=color;ctx.fill();}
 // Keep core source glosses; parenthetical grammar notes remain available in the collection.
 function gloss(meaning){let depth=0,out='';for(const ch of meaning){if(ch==='('||ch==='（'){depth++;continue;}if(ch===')'||ch==='）'){depth=Math.max(0,depth-1);continue;}if(!depth)out+=ch;}return out.replace(/\s*\/[^/]+\/\s*/g,' ').replace(/\s+/g,' ').replace(/\s+([,;])/g,'$1').trim()||meaning;}
 function wrapText(text,maxWidth){const lines=[];let line='';for(const word of text.split(/\s+/)){const test=line?line+' '+word:word;if(ctx.measureText(test).width<=maxWidth){line=test;continue;}if(line){lines.push(line);line='';}for(const ch of word){if(line&&ctx.measureText(line+ch).width>maxWidth){lines.push(line);line='';}line+=ch;}}if(line)lines.push(line);return lines;}
 function cardText(word,cw,compact,packed=false,shortField=false){const key=word.id+'|'+cw+'|'+compact+'|'+packed+'|'+shortField;if(textCache.has(key))return textCache.get(key);
  const english=packed?16:compact?18:24,korean=packed?14:compact?16:21;
  // On landscape phones, fit short words instead of filling the entire lane.
  if(shortField){ctx.font='800 '+english+'px system-ui';const ew=ctx.measureText(word.word).width;ctx.font='800 '+korean+'px system-ui';const kw=ctx.measureText(gloss(word.meaning)).width;cw=Math.min(cw,Math.max(100,Math.min(185,Math.ceil(Math.max(ew+14,kw+20)))));}
  const width=cw-(shortField?14:18);let e=english;ctx.font='800 '+e+'px system-ui';while(ctx.measureText(word.word).width>width&&e>14){e--;ctx.font='800 '+e+'px system-ui';}
  let en=wrapText(word.word,width);
  ctx.font='800 '+korean+'px system-ui';const core=gloss(word.meaning),clauses=core.split(';').map(a=>a.trim()).filter(Boolean);let shown=clauses[0]||core,lines=wrapText(shown,width-6);
  // A cramped keyboard viewport can show the first complete comma-delimited sense.
  // Never replace it with an invented gloss or cut the last syllable.
  if(packed&&lines.length>2){const first=shown.split(/[,，]/)[0].trim();if(first&&first!==shown){shown=first;lines=wrapText(shown,width-6);}}
  if(!packed&&lines.length<=2)for(const clause of clauses.slice(1)){const candidate=shown+'; '+clause,l=wrapText(candidate,width-6);if(l.length>2)break;shown=candidate;lines=l;}
  const ch=(shortField?19:27)+en.length*(e+2)+lines.length*(korean+2);
  const value={en,e,korean,lines,ch,cw,shortField,more:shown!==core};if(textCache.size>=512)textCache.clear();textCache.set(key,value);return value;
 }
 function arrange(w,h){const active=round.state.active,n=active.length;if(!n||w<200||h<90){layoutOverflow=!!n;return [];}const shortField=touchKeyboard&&window.matchMedia('(orientation: landscape) and (max-height:550px)').matches,compact=shortField||h<320||w<600,baseCols=w<410?2:w<650?3:Math.max(3,Math.min(5,Math.floor(w/200))),old=active.slice().sort((a,b)=>a.seq-b.seq),gap=5;
  let best=null;
  // Try persistent randomized lanes first. On a crowded keyboard viewport, use a
  // balanced layout and only then the compact card format. Keep both languages.
  search:for(const packed of [false,true])for(const cols of [...new Set([baseCols,baseCols+1,baseCols+2])].filter(c=>w/c>=100)){
   const cw=Math.floor(Math.min(245,w/cols-9)),groups=Array.from({length:cols},()=>[]),heights=Array(cols).fill(0);
   for(const c of old){const t=cardText(c.word,cw,compact,packed,shortField),p=Math.max(0,Math.min(1,(round.state.elapsed-c.created)/(c.deadline-c.created)));const preferred=lanePicker.pick(c.seq,cols);
    let lane=preferred;if(heights[lane]+t.ch+gap>h-8){lane=heights.indexOf(Math.min(...heights));}
    groups[lane].push({c,p,cw,...t});heights[lane]+=t.ch+gap;
   }
   const maxHeight=Math.max(...heights),candidate={cols,groups,maxHeight,packed};if(!best||maxHeight<best.maxHeight)best=candidate;
   if(maxHeight<=h-8){best=candidate;break search;}
  }
  if(!best||best.maxHeight>h-8){layoutOverflow=true;return [];}layoutOverflow=false;
  const {cols,groups}=best,laneWidth=w/cols,result=[];
  for(let lane=0;lane<cols;lane++){const g=groups[lane].sort((a,b)=>a.p-b.p),needed=g.reduce((sum,v)=>sum+v.ch+gap,0),avatarSpace=Math.min(165,Math.max(42,h*.25));let cursor=3;
   const bottom=Math.min(h-3,Math.max(h-avatarSpace,needed+3));
   for(const p of g){p.x=(lane+.5)*laneWidth;p.y=Math.max(cursor+p.ch/2,p.ch/2+3+p.p*Math.max(0,bottom-p.ch-6));cursor=p.y+p.ch/2+gap;}
   let edge=bottom;for(let i=g.length-1;i>=0;i--){const p=g[i];p.y=Math.max(p.ch/2+3,Math.min(p.y,edge-p.ch/2));edge=p.y-p.ch/2-gap;}
   result.push(...g);
  }return result;
 }
 function paintCard(p,typed){const {c,x,y,cw,ch,en,e,korean,lines,shortField}=p,near=p.p>.8,selected=typed&&c.word.answer.startsWith(typed),left=x-cw/2,top=y-ch/2;
  const colors=['#dbf1ff','#f2dcff','#e1f5e3','#fff0cc'];ctx.save();ctx.shadowColor=selected?'#b3ffd1':near?'#ff9aa9':'#cdbbff';ctx.shadowBlur=selected?12:5;ctx.beginPath();ctx.roundRect(left,top,cw,ch,Math.min(16,ch*.20));ctx.fillStyle=colors[(c.seq-1)%colors.length];ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=selected?'#4dc58a':near?'#e77791':'#e9e2ff';ctx.lineWidth=selected?3:1.5;ctx.stroke();
  const pad=shortField?4:7,labelPad=shortField?1:2,barInset=shortField?6:8,barHeight=shortField?3:4;
  let yy=top+pad+e/2;ctx.font='800 '+e+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#25214b';for(const line of en){ctx.fillText(line,x,yy);yy+=e+2;}
  const labelTop=top+pad+en.length*(e+2),labelHeight=lines.length*(korean+2)+labelPad*2;ctx.beginPath();ctx.roundRect(left+6,labelTop,cw-12,labelHeight,8);ctx.fillStyle='#fff5cf';ctx.fill();ctx.font='800 '+korean+'px system-ui';ctx.fillStyle='#35253a';yy=labelTop+labelPad+korean/2;for(const line of lines){ctx.fillText(line,x,yy);yy+=korean+2;}
  ctx.fillStyle='#80799a65';ctx.beginPath();ctx.roundRect(left+10,top+ch-barInset,cw-20,barHeight,2);ctx.fill();ctx.fillStyle=near?'#e36a87':'#31ad81';ctx.beginPath();ctx.roundRect(left+10,top+ch-barInset,Math.max(.5,(cw-20)*(1-p.p)),barHeight,2);ctx.fill();ctx.restore();
 }
 // Capture choreography is independent of the scoring clock and storage.
 const CATCH_FX_MS=820;
 const clamp01=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp01(v);return v*v*(3-2*v);};
 function catchPose(now){
  let cast=0,pull=0,joy=0,aim=0;
  for(const e of effects){
   const age=now-e.at;if(age<0||age>=CATCH_FX_MS)continue;
   const launch=ease(age/115)*(1-ease((age-245)/165));
   const tug=ease((age-230)/120)*(1-ease((age-500)/140));
   const cheer=ease((age-530)/90)*(1-ease((age-670)/150))*(e.combo%5===0?1:.55);
   if(launch+tug>cast+pull)aim=clamp01(e.x/Math.max(1,canvas.clientWidth))*2-1;
   cast=Math.max(cast,launch);pull=Math.max(pull,tug);joy=Math.max(joy,cheer);
  }
  return {cast,pull,joy,aim};
 }
 function catchEffect(e,now,hand,compact){
  const age=now-e.at;if(age<0||age>=CATCH_FX_MS)return;
  const launch=ease(age/210),lock=ease((age-175)/85),pull=ease((age-265)/300),burst=ease((age-565)/200);
  const cx=e.x+(hand.x-e.x)*pull,cy=e.y+(hand.y-e.y)*pull;
  const tipX=hand.x+(cx-hand.x)*launch,tipY=hand.y+(cy-hand.y)*launch;
  const color=isFever(e.combo)?'#ffcf56':e.combo>=20?'#d9aaff':e.combo>=10?'#a9eaff':'#ffe29b',white='#fffbed';
  const radius=Math.max(18,e.cw*.53)*(1-.80*pull),ry=Math.max(12,e.ch*.58)*(1-.78*pull);
  const bend=(1-pull)*Math.sin(age*.013)*14,midX=(hand.x+tipX)*.5+bend,midY=(hand.y+tipY)*.5-24*(1-pull);
  ctx.save();
  if(age<590){
   ctx.globalAlpha=1-ease((age-520)/70);
   // One luminous ribbon, a narrow white core and travelling energy beads.
   const rope=()=>{ctx.beginPath();ctx.moveTo(hand.x,hand.y);ctx.quadraticCurveTo(midX,midY,tipX,tipY);};
   ctx.lineCap='round';ctx.shadowColor=color;ctx.shadowBlur=compact?7:15;ctx.strokeStyle=color;ctx.lineWidth=6;rope();ctx.stroke();
   ctx.shadowBlur=0;ctx.strokeStyle=white;ctx.lineWidth=1.7;rope();ctx.stroke();
   for(let i=0;i<(compact?3:5);i++){const f=((age*.005+i/5)%1),q=1-f;ellipse(q*q*hand.x+2*q*f*midX+f*f*tipX,q*q*hand.y+2*q*f*midY+f*f*tipY,2.5,2.5,white);}
   // A spell circle opens around the target card, tightens and follows it.
   const open=.25+.75*launch,rr=radius*open,rh=ry*open;
   ctx.shadowColor=color;ctx.shadowBlur=compact?6:12;ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.beginPath();ctx.ellipse(tipX,tipY,rr,rh,-.10,0,Math.PI*2);ctx.stroke();
   ctx.shadowBlur=0;ctx.strokeStyle=white;ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(tipX,tipY,rr*.86,rh*.86,-.10,age*.006,age*.006+Math.PI*1.55);ctx.stroke();
   if(lock>.05){for(let i=0;i<4;i++){const a=i*Math.PI/2+age*.004;star(tipX+Math.cos(a)*rr,tipY+Math.sin(a)*rh,3+2*lock,color);}}
   // Keep both original card text lines legible until the actual pull begins.
   const shrink=1-.77*pull,ww=e.cw*shrink,hh=e.ch*shrink;
   if(pull<.83){ctx.globalAlpha=1-ease((pull-.55)/.28);ctx.beginPath();ctx.roundRect(cx-ww/2,cy-hh/2,ww,hh,Math.min(12,hh*.2));ctx.fillStyle='#f2f0ff';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
    const layout=e.layout;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#25214b';
    let yy=cy-hh/2+7*shrink+(layout.e*shrink)/2;ctx.font='800 '+Math.max(8,layout.e*shrink)+'px system-ui';
    for(const line of layout.en){ctx.fillText(line,cx,yy,ww-6);yy+=(layout.e+2)*shrink;}
    ctx.font='800 '+Math.max(8,layout.korean*shrink)+'px system-ui';ctx.fillStyle='#35253a';
    for(const line of layout.lines){ctx.fillText(line,cx,yy,ww-6);yy+=(layout.korean+2)*shrink;}
   }
  }
  if(age>=530){
   // The catch resolves at the equipped avatar's hand, not at the old card position.
   const p=clamp01((age-530)/290),fade=1-ease(p),r=8+burst*39;
   ctx.globalAlpha=fade;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(hand.x,hand.y,r,0,Math.PI*2);ctx.stroke();
   for(let i=0;i<(compact?6:10);i++){const a=i*Math.PI*2/(compact?6:10)+e.combo*.23;star(hand.x+Math.cos(a)*r,hand.y+Math.sin(a)*r,Math.max(1,5*fade),i%2?white:color);}
   ctx.font='900 '+(e.combo%5===0?19:14)+'px system-ui';ctx.textAlign='center';ctx.fillStyle=white;ctx.strokeStyle='#342550';ctx.lineWidth=3;
   const label=e.combo%5===0?'COMBO '+e.combo:'CATCH!';ctx.strokeText(label,hand.x,hand.y-24-p*20);ctx.fillText(label,hand.x,hand.y-24-p*20);
  }
  ctx.restore();
 }
 // Background artwork is cached at bounded resolution; only ambient motion is redrawn.
 let sceneryCache=null;
 const bgRand=i=>{const n=Math.sin(i*127.1+311.7)*43758.5453;return n-Math.floor(n);};
 const bgCompact=matchMedia('(any-pointer:coarse)').matches||(navigator.deviceMemory||8)<=4;
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 function makeScenery(w,h,compact){
  const layer=document.createElement('canvas'),scale=Math.min(1,1280/w,720/h);
  layer.width=Math.max(1,Math.round(w*scale));layer.height=Math.max(1,Math.round(h*scale));
  const g=layer.getContext('2d');g.scale(layer.width/w,layer.height/h);
  const sky=g.createLinearGradient(0,0,0,h);
  const stops=winter?[[0,'#101c3d'],[.52,'#354969'],[1,'#8598b3']]:[[0,'#397ca2'],[.53,'#84b6c5'],[1,'#d4ddbd']];
  for(const [p,c] of stops)sky.addColorStop(p,c);g.fillStyle=sky;g.fillRect(0,0,w,h);
  function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();}
  function ridge(base,amp,seed,top,bottom,steps=12){
   const grad=g.createLinearGradient(0,Math.max(0,base-amp),0,h);grad.addColorStop(0,top);grad.addColorStop(1,bottom);g.fillStyle=grad;
   g.beginPath();g.moveTo(0,h);g.lineTo(0,base);
   for(let i=1;i<=steps;i++){const x=w*i/steps,y=base+amp*(bgRand(seed+i)*2-1);g.lineTo(x,y);}
   g.lineTo(w,h);g.closePath();g.fill();
  }
  if(winter){
   for(let i=0;i<(compact?42:90);i++){const x=bgRand(i+30)*w,y=bgRand(i+180)*h*.65;oval(x,y,.55+bgRand(i+440)*1.15,.55+bgRand(i+440)*1.15,i%7===0?'#e4f7fbb0':'#d3e5f75c');}
   const moonX=w*.82,moonY=h*.15,r=Math.max(7,Math.min(23,h*.048));
   const glow=g.createRadialGradient(moonX,moonY,r*.4,moonX,moonY,r*3.2);glow.addColorStop(0,'#fff4d55c');glow.addColorStop(1,'#fff4d500');g.fillStyle=glow;g.fillRect(moonX-r*3.2,moonY-r*3.2,r*6.4,r*6.4);oval(moonX,moonY,r,r,'#f6efd6b8');
   ridge(h*.78,h*.10,61,'#4b617e','#768ca7',13);ridge(h*.88,h*.07,77,'#7793ac','#b9cadc',15);
   for(let i=0;i<(compact?15:29);i++){
    const x=(i+.45)/(compact?15:29)*w,y=h*(.88+bgRand(i+900)*.06),hh=h*(.045+bgRand(i+740)*.095),ww=hh*.32;
    g.fillStyle='#304d61';g.fillRect(x-ww*.07,y-hh*.22,ww*.14,hh*.23);
    for(let k=0;k<3;k++){const yy=y-hh*(.93-k*.25),width=ww*(.58+k*.25);g.fillStyle=k===0?'#315569':'#416377';g.beginPath();g.moveTo(x,yy-hh*.12);g.lineTo(x-width,yy+hh*.36);g.lineTo(x+width,yy+hh*.36);g.closePath();g.fill();g.strokeStyle='#d6e4ed77';g.lineWidth=1;g.beginPath();g.moveTo(x-width*.85,yy+hh*.31);g.lineTo(x,yy-hh*.045);g.lineTo(x+width*.65,yy+hh*.24);g.stroke();}
   }
   ridge(h*.96,h*.022,201,'#c1d5e4','#dce4ed',9);
  }else{
   const sx=w*.19,sy=h*.13,r=Math.max(10,Math.min(32,h*.065));const sun=g.createRadialGradient(sx,sy,r*.3,sx,sy,r*3);sun.addColorStop(0,'#fff2b59c');sun.addColorStop(1,'#fff2b500');g.fillStyle=sun;g.fillRect(sx-r*3,sy-r*3,r*6,r*6);oval(sx,sy,r,r,'#fff2c6b8');
   function hill(y,amp,phase,a,b){const gr=g.createLinearGradient(0,y-amp,0,h);gr.addColorStop(0,a);gr.addColorStop(1,b);g.fillStyle=gr;g.beginPath();g.moveTo(0,h);for(let i=0;i<=28;i++){const x=w*i/28,yy=y+amp*Math.sin(i/28*Math.PI*3+phase)+amp*.32*Math.sin(i/28*Math.PI*7+phase);g.lineTo(x,yy);}g.lineTo(w,h);g.closePath();g.fill();}
   hill(h*.79,h*.085,.8,'#689aa0','#83ac9b');hill(h*.89,h*.055,2.7,'#54897e','#89aa83');hill(h*.97,h*.025,.4,'#6c966b','#9bb184');
   for(let i=0;i<(compact?22:48);i++){const x=bgRand(i+450)*w,y=h*(.95+.045*bgRand(i+51)),len=3+bgRand(i+92)*8;g.strokeStyle='#426e58a0';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+2,y-len*.6,x-2,y-len);g.stroke();if(i%3===0)oval(x-2,y-len,2,1.8,['#f8deb1','#efd0d6','#f6eac8'][i%3]);}
  }
  return layer;
 }
 function drawScenery(now,w,h,compact){
  const key=Math.round(w)+'x'+Math.round(h)+'|'+compact;
  if(sceneryCache?.key!==key)sceneryCache={key,image:makeScenery(w,h,compact)};
  ctx.drawImage(sceneryCache.image,0,0,w,h);
  const t=reducedMotion.matches?0:now*.001;
  ctx.save();
  if(winter){
   // Wide translucent curtains; upper glow tapers smoothly, no blur/filter passes.
   const count=compact?3:5,colors=['#4ee9af','#7f9eff','#bc89ed','#71ddc8','#b5e78e'];
   for(let j=0;j<count;j++){
    const base=h*(.15+j*.075),height=h*(.17+(j%3)*.055),phase=j*1.67,segments=compact?24:40;
    const wave=x=>base+h*.075*Math.sin(x*5.7+phase+t*.15)+h*.035*Math.sin(x*11.5-phase+t*.1);
    ctx.beginPath();
    for(let i=0;i<=segments;i++){const x=i/segments;ctx.lineTo(x*w,wave(x)-height);}
    for(let i=segments;i>=0;i--){const x=i/segments;ctx.lineTo(x*w,wave(x));}
    ctx.closePath();
    const g=ctx.createLinearGradient(0,base-height-h*.11,0,base+h*.11);g.addColorStop(0,colors[j]+'00');g.addColorStop(.48,colors[j]+'13');g.addColorStop(.76,colors[j]+'42');g.addColorStop(1,colors[j]+'00');ctx.fillStyle=g;ctx.fill();
    ctx.globalAlpha=.20;ctx.strokeStyle=colors[j];ctx.lineWidth=compact?1.4:2.1;ctx.beginPath();for(let i=0;i<=segments;i++){const x=i/segments;ctx.lineTo(x*w,wave(x));}ctx.stroke();
    ctx.globalAlpha=.14;ctx.lineWidth=1;for(let i=0;i<(compact?14:25);i++){const x=(i+.5)/(compact?14:25),y=wave(x),len=height*(.35+.55*bgRand(i+j*77));ctx.beginPath();ctx.moveTo(x*w,y);ctx.lineTo(x*w+Math.sin(t*.17+x*7+j)*5,y-len);ctx.stroke();}ctx.globalAlpha=1;
   }
   for(let i=0;i<(compact?16:28);i++){const x=((bgRand(i+42)+t*(.009+i%3*.003))%1)*w,y=((bgRand(i+76)+t*(.018+i%4*.005))%1)*h;ellipse(x,y,i%4?1.1:1.8,i%4?1.1:1.8,'#f3faff70');}
  }else{
   ctx.globalAlpha=.24;
   for(let i=0;i<(compact?3:5);i++){const x=((bgRand(i+16)+t*.006)%1)*(w+100)-50,y=h*(.12+bgRand(i+32)*.38),r=Math.min(52,w*.085);ellipse(x,y,r,r*.30,'#eef4e9');ellipse(x-r*.40,y-r*.12,r*.55,r*.34,'#eef4e9');ellipse(x+r*.28,y-r*.20,r*.47,r*.35,'#eef4e9');}ctx.globalAlpha=1;
   for(let i=0;i<(compact?9:17);i++){const x=((bgRand(i+112)+t*.014)%1)*w,y=((bgRand(i+55)+t*.009)%1)*h;ellipse(x,y,2.4,1.2,i%2?'#fff0be90':'#f7d7df80',Math.sin(t*.7+i));}
  }
  ctx.restore();
  // Quiet backdrop in the active word field, leaving the opaque cards untouched.
  const veil=ctx.createLinearGradient(0,0,0,h);veil.addColorStop(0,'#10193620');veil.addColorStop(.63,'#17213d26');veil.addColorStop(1,'#17213d00');ctx.fillStyle=veil;ctx.fillRect(0,0,w,h);
 }
 function draw(now){
  if(!ctx||!round)return;const {w,h}=size();drawScenery(now,w,h,bgCompact||w<600||h<320);
  const bx=w*.5,by=h-2,avatarSize=Math.max(48,Math.min(216,h*.34,w*.28));
  effects=effects.filter(e=>now-e.at<CATCH_FX_MS);
  const portrait=avatar?.render(now,catchPose(now)),ax=bx-avatarSize/2,ay=by-avatarSize,hand=portrait?{x:ax+portrait.hand.x*avatarSize,y:ay+portrait.hand.y*avatarSize}:{x:bx+avatarSize*.14,y:by-avatarSize*.45};
  if(portrait){ellipse(bx,by-4,avatarSize*.25,5,'#15173750');ctx.drawImage(portrait.image,ax,ay,avatarSize,avatarSize);}
  const typed=normalize(input.value);positions.clear();const cards=arrange(w,h);for(const p of cards){positions.set(p.c.seq,p);paintCard(p,typed);}
  for(const e of effects)catchEffect(e,now,hand,w<600||h<320);
  if(isFever(round.state.combo)){ctx.save();ctx.strokeStyle='#ffcf56';ctx.lineWidth=3;ctx.strokeRect(2,2,w-4,h-4);ctx.restore();}
  if(!portrait){ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2c4';ctx.fillText('아바타 표시를 확인해 주세요',bx,h-8);}
 }
 function frame(now){if(phase!=='playing'||!round)return;if(!canAccess()){close(true);return;}const dt=document.hidden?0:Math.max(0,Math.min(.12,(now-last)/1000));last=now;const box=canvas.getBoundingClientRect();cramped=box.height<155||box.width<280;if(!awaitingReady&&!cramped&&!layoutOverflow)clock+=dt;countdown=Math.max(0,3-clock);playStats.setRunning(!awaitingReady&&!cramped&&!layoutOverflow&&countdown<=0&&!round.state.done);const count=$('[data-count]');count.hidden=awaitingReady||(!cramped&&countdown<=0);count.textContent=cramped?'화면 공간을 넓혀 주세요':String(Math.ceil(countdown));count.style.fontSize=cramped?'16px':'';if(countdown<=0&&!round.state.done&&!cramped&&!layoutOverflow&&!awaitingReady)round.advance(clock-3);
  const s=round.state,m=MODES[mode],remain=Math.max(0,Math.ceil(60-s.elapsed));$('[data-time]').textContent=s.elapsed>60?'마무리':String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');$('[data-progress]').textContent='획득 '+s.caught+'/'+m.count;$('[data-life]').textContent='♥'.repeat(s.life)+'♡'.repeat(m.life-s.life);$('[data-combo]').textContent='COMBO '+s.combo+(isFever(s.combo)?' 🔥 FEVER':'');$('[data-coins]').textContent='✦ 코인 +'+round.breakdown(true).amount;draw(now);if(layoutOverflow||cramped){count.hidden=false;count.textContent='화면 공간을 넓혀 주세요 · 일시정지';count.style.fontSize='16px';}if(s.done&&effects.length===0){finish();return;}raf=requestAnimationFrame(frame);
 }
 document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden&&dialog.open)stopSpeech();});
 async function finish(){if(!round||phase!=='playing')return;cancelAnimationFrame(raf);const s=round.state,amount=round.reward(),id=runId,generation=epoch,completedMode=mode;input.blur();onReaction?.(s.reason==='clear'?'success':'failure');show('result');busy=true;
  const rate=s.caught+s.missed?Math.round(100*s.caught/(s.caught+s.missed)):0;const title=s.reason==='clear'?'CATCH COMPLETE!':s.reason==='gameover'?'GAME OVER':'게임 중단';
  result.innerHTML='<h2>'+title+'</h2><p class="wc-note">'+esc(level==='all'?'전체':LEVELS[level])+' · '+esc(MODES[mode].label)+' · '+s.elapsed.toFixed(1)+'초</p><div class="wc-coin-result"><span>획득 위드코인</span><strong><img class="wc-reward-coin'+(amount>=100?' rare':'')+'" src="'+esc(rewardCoin)+'" alt="" width="56" height="56">+'+amount+'</strong><p>'+(s.reason==='abort'?'중도 포기 · 코인 미지급':rewardText(round.breakdown())+' · 피버 정답 '+s.feverHits+'개')+'</p><p data-reward role="status" aria-live="polite">보상 저장 확인 중…</p><p data-coin-balance hidden></p></div><div class="wc-results">'+[['단어 획득',s.caught+' / '+s.spawned],['획득 성공률',rate+'%'],['새 단어',s.newWords+'개'],['반복 획득',s.repeat+'회'],['놓친 단어',s.missed+'개'],['최고 콤보',s.best],['오타 입력',s.wrong],['미완료 단어',s.spawned-s.caught-s.missed]].map(a=>'<div class="wc-result">'+a[0]+'<b>'+a[1]+'</b></div>').join('')+'</div><div class="wc-actions"><button data-retry disabled>다시 하기</button><button data-result-menu disabled>메뉴로 돌아가기</button><button data-reward-retry hidden>보상 재시도</button></div><p class="wc-note">놓친 단어: '+(s.results.filter(r=>r.kind==='missed').map(r=>esc(r.word.word)+' ('+esc(r.word.meaning)+')').join(' · ')||'없음')+'</p>';
  const info=$('[data-reward]'),retry=$('[data-reward-retry]');async function settle(){busy=true;retry.disabled=true;$('[data-retry]').disabled=true;$('[data-result-menu]').disabled=true;try{await queue;if(generation!==epoch||!canAccess())return;receipt=amount?await wallet?.earn({source:publicRelease?'word-catch':'test',id:'word-catch:'+id,amount}):{ok:true};if(generation!==epoch)return;const bonus=receipt?.ok&&s.reason!=='abort'&&s.caught>0?await playStats.complete(id,completedMode,{correct:s.caught,attempted:s.caught+s.missed}):0;if(generation!==epoch)return;info.textContent=(storageError?'일부 학습 기록 저장 실패. ':'단어 도감 저장 완료. ')+(receipt?.ok?(amount?'코인 '+amount+'개 지급 완료.':'지급 코인 0개.'):'코인 저장 실패. 재시도 가능.');if(bonus)info.textContent+=' · 10회 플레이 보너스 +'+bonus+'코인!';if(receipt?.ok&&s.reason!=='abort'&&s.caught>0&&playStats.lastExp)info.textContent+=' · +'+playStats.lastExp+' EXP';if(s.reason!=='abort'&&s.caught===0)info.textContent+=' · 0정답: 10회 보너스 미인정';const balance=wallet?.snapshot?.balance??receipt?.balance;const balanceLabel=$('[data-coin-balance]');if(receipt?.ok&&Number.isSafeInteger(balance)&&balance>=0){const coin=document.createElement('img');coin.src=rewardCoin;coin.alt='';coin.width=20;coin.height=20;balanceLabel.replaceChildren(coin,document.createTextNode('현재 보유 위드코인 '+balance+'개'));balanceLabel.hidden=false;}retry.hidden=!!receipt?.ok;}catch{info.textContent=playStats.expError?'경험치 저장 실패. 재시도해 주세요.':'보상 저장 실패. 재시도해 주세요.';retry.hidden=false;}finally{if(generation===epoch){busy=false;retry.disabled=false;$('[data-retry]').disabled=false;$('[data-result-menu]').disabled=false;}}}
  retry.onclick=()=>{if(!busy)void settle();};$('[data-retry]').onclick=()=>{if(!busy){show('menu');start();}};$('[data-result-menu]').onclick=()=>{if(!busy)show('menu');};await settle();
 }
 function stopSpeech(){speechEpoch++;try{globalThis.speechSynthesis?.cancel();}catch{}}
 // Capture pronunciation uses the device speech queue: no overlap, no score or clock dependency.
 function speakCaughtWord(w){
  if(!w?.word||!canAccess()||phase!=='playing'||document.hidden)return;
  try{const synth=globalThis.speechSynthesis;if(!synth||typeof SpeechSynthesisUtterance==='undefined')return;const utter=new SpeechSynthesisUtterance(w.word);utter.lang='en-US';utter.rate=.95;const voices=synth.getVoices();const voice=voices.find(v=>v.localService&&v.lang==='en-US')||voices.find(v=>v.localService&&/^en[-_]/i.test(v.lang))||voices.find(v=>v.lang==='en-US');if(voice)utter.voice=voice;synth.speak(utter);}catch{/* Speech availability must not affect capture, score, or timing. */}
 }
 function speakWord(w,status){
  if(!w||!canAccess())return;
  const synth=globalThis.speechSynthesis;
  if(!synth||typeof SpeechSynthesisUtterance==='undefined'){status.textContent='이 기기에서는 발음 재생을 지원하지 않습니다.';return;}
  try{
   stopSpeech();const token=speechEpoch,utter=new SpeechSynthesisUtterance(w.word);utter.lang='en-US';utter.rate=.88;
   const voices=synth.getVoices(),voice=voices.find(v=>v.localService&&v.lang==='en-US')||voices.find(v=>v.localService&&/^en[-_]/i.test(v.lang))||voices.find(v=>v.lang==='en-US');
   if(voice)utter.voice=voice;
   status.textContent='발음 재생: '+w.word;
   utter.onend=()=>{if(token===speechEpoch&&status.textContent==='발음 재생: '+w.word)status.textContent='';};
   utter.onerror=event=>{if(token===speechEpoch&&event.error!=='interrupted'&&event.error!=='canceled')status.textContent='영어 음성을 재생하지 못했습니다. 기기의 음성 설정을 확인해 주세요.';};
   synth.speak(utter);
  }catch{status.textContent='발음 재생을 사용할 수 없습니다.';}
 }
 function masteryBadge(r){const m=wordMastery(r);return '<span class="wc-mastery" data-rank="'+m.rank+'">'+m.label+'</span>';}
 function weakWords(){return bookPool.filter(w=>(bookLevel==='all'||w.level===bookLevel)&&wordMastery(history[w.id]).weak).sort((a,b)=>{const ar=history[a.id],br=history[b.id];return Number(br.reviewLast==='missed')-Number(ar.reviewLast==='missed')||(ar.reviewAt||0)-(br.reviewAt||0)||(br.missed||0)-(ar.missed||0)||a.word.localeCompare(b.word);});}
 function scrollBookTop(){$('[data-book-table]').scrollTop=0;$('[data-book-cards]').scrollTop=0;}
 async function openBook(){if(busy||!canAccess())return;busy=true;const generation=++epoch;note.textContent='도감 불러오는 중…';try{await queue;const [words,records]=await Promise.all([load('all'),storage.read()]);if(generation!==epoch||!canAccess()||!dialog.open)return;bookPool=words;bookById=new Map(words.map(w=>[w.id,w]));history=records;page=0;only=false;weakOnly=false;cardView=false;reviewSession=null;$('[data-search]').value='';$('[data-book-status]').textContent='';show('collection');renderBook();scrollBookTop();note.textContent='';}catch{note.textContent='도감 불러오기 실패. 다시 시도해 주세요.';}finally{if(generation===epoch)busy=false;}}
 function backToBook(){if(busy)return;stopSpeech();reviewSession=null;show('collection');renderBook();scrollBookTop();}
 function renderBook(){
  const q=normalize($('[data-search]').value),total=bookPool.filter(w=>history[w.id]?.caught>0).length,weak=weakWords().length;
  const rows=bookPool.filter(w=>(bookLevel==='all'||w.level===bookLevel)&&(!(only||cardView)||history[w.id]?.caught>0)&&(!weakOnly||wordMastery(history[w.id]).weak)&&(!q||normalize(w.word).includes(q)||normalize(w.meaning).includes(q)));
  const perPage=cardView?12:35,pages=Math.max(1,Math.ceil(rows.length/perPage));page=Math.max(0,Math.min(pages-1,page));
  $('[data-summary]').textContent='수집 '+total+' / '+bookPool.length+' · 누적 획득 '+Object.values(history).reduce((a,r)=>a+(r.caught||0),0)+'회 · 취약 '+weak+'개';
  $('[data-only]').textContent=only?'전체 보기':'획득 단어만 보기';$('[data-only]').setAttribute('aria-pressed',String(only));$('[data-only]').disabled=cardView;
  $('[data-weak]').setAttribute('aria-pressed',String(weakOnly));$('[data-cards]').setAttribute('aria-pressed',String(cardView));$('[data-cards]').textContent=cardView?'목록 보기':'획득 카드';
  $('[data-review-start]').disabled=!weak;$('[data-page-label]').textContent=(page+1)+' / '+pages;$('[data-prev]').disabled=page===0;$('[data-next]').disabled=page>=pages-1;
  $('[data-book-table]').hidden=cardView;$('[data-book-cards]').hidden=!cardView;
  const visible=rows.slice(page*perPage,page*perPage+perPage);
  const listen=w=>'<button type="button" class="wc-listen" data-speak="'+esc(w.id)+'" aria-label="'+esc(w.word)+' 발음 듣기">🔊</button>';
  if(cardView){
   $('[data-rows]').replaceChildren();
   $('[data-book-cards]').innerHTML=visible.map(w=>{const r=history[w.id];return '<article class="wc-collect-card"><small>✦ 획득 '+r.caught+'회 · '+esc(LEVELS[w.level])+'</small><h3>'+esc(w.word)+' '+listen(w)+'</h3>'+(w.ipa?'<small>'+esc(w.ipa)+'</small>':'')+'<p>'+esc(w.meaning)+'</p>'+masteryBadge(r)+'</article>';}).join('')||'<p class="wc-note">조건에 맞는 획득 단어가 없어요.</p>';
  }else{
   $('[data-book-cards]').replaceChildren();
   $('[data-rows]').innerHTML=visible.map(w=>{const r=history[w.id]||{appeared:0,caught:0,missed:0,totalMs:0,bestMs:null};return '<tr><td><span class="wc-book-word"><b>'+esc(w.word)+'</b>'+listen(w)+'</span><small>'+esc(w.meaning)+' · '+esc(LEVELS[w.level])+'</small>'+masteryBadge(r)+'</td><td>'+r.appeared+'</td><td>'+r.caught+'</td><td>'+r.missed+'</td><td>'+(r.caught+r.missed?Math.round(100*r.caught/(r.caught+r.missed))+'%':'–')+'</td><td>'+(r.caught?(r.totalMs/r.caught/1000).toFixed(1)+' / '+(r.bestMs/1000).toFixed(1)+'초':'–')+'</td></tr>';}).join('')||'<tr><td colspan="6">조건에 맞는 단어가 없어요.</td></tr>';
  }
 }
 function renderReview(){
  const session=reviewSession;if(!session)return;
  const w=session.words[session.index];session.revealed=false;
  $('[data-review-progress]').textContent=w?(session.index+1)+' / '+session.words.length+' · 복습은 게임 기록 및 코인에 영향을 주지 않아요.':'복습 완료 · '+session.words.length+'개';
  $('[data-review-word]').textContent=w?w.word:'복습 완료!';
  $('[data-review-ipa]').textContent=w?(w.ipa||''):'';
  $('[data-review-speak]').hidden=!w;$('[data-review-reveal]').hidden=!w;
  $('[data-review-answer]').hidden=!!w;$('[data-review-answer]').textContent=w?w.meaning:'알고 있는 단어 '+session.known+'개 · 다시 복습 '+(session.words.length-session.known)+'개';
  $('[data-review-known]').hidden=true;$('[data-review-missed]').hidden=true;
  $('[data-review-status]').textContent=w?'뜻을 떠올린 후 확인해 보세요.':'복습 기록 저장 완료';
 }
 function startReview(){if(busy||!canAccess())return;const words=weakWords().slice(0,10);if(!words.length){$('[data-book-status]').textContent='복습할 취약 단어가 없어요.';return;}stopSpeech();reviewSession={words,index:0,known:0,revealed:false};show('review');renderReview();}
 async function rateReview(rating){
  const session=reviewSession,w=session?.words[session.index];if(busy||!session?.revealed||!w||!canAccess())return;
  const generation=epoch;busy=true;$('[data-review-known]').disabled=true;$('[data-review-missed]').disabled=true;$('[data-review-back]').disabled=true;
  try{await queue;const updated=await storage.review(w,rating);if(generation!==epoch||reviewSession!==session||!dialog.open)return;history[w.id]=updated;session.index++;if(rating==='known')session.known++;stopSpeech();renderReview();}
  catch{$('[data-review-status]').textContent='복습 기록을 저장하지 못했어요. 다시 눌러 주세요.';}
  finally{if(generation===epoch){busy=false;$('[data-review-known]').disabled=false;$('[data-review-missed]').disabled=false;$('[data-review-back]').disabled=false;}}
 }
 function refreshBook(){page=0;renderBook();scrollBookTop();}
 $('[data-book]').onclick=openBook;$('[data-menu-back]').onclick=()=>show('menu');$('[data-search]').oninput=refreshBook;for(const b of $$('button[data-book-grade]'))b.onclick=()=>{bookLevel=b.dataset.bookGrade;for(const x of $$('button[data-book-grade]'))x.setAttribute('aria-pressed',String(x===b));refreshBook();};$('[data-only]').onclick=()=>{only=!only;refreshBook();};$('[data-weak]').onclick=()=>{weakOnly=!weakOnly;refreshBook();};$('[data-cards]').onclick=()=>{cardView=!cardView;refreshBook();};$('[data-prev]').onclick=()=>{page--;renderBook();scrollBookTop();};$('[data-next]').onclick=()=>{page++;renderBook();scrollBookTop();};
 collection.addEventListener('click',event=>{const b=event.target.closest('[data-speak]');if(b)speakWord(bookById.get(b.dataset.speak),$('[data-book-status]'));});
 $('[data-review-start]').onclick=startReview;$('[data-review-back]').onclick=backToBook;$('[data-review-speak]').onclick=()=>speakWord(reviewSession?.words[reviewSession.index],$('[data-review-status]'));
 $('[data-review-reveal]').onclick=()=>{if(!reviewSession)return;reviewSession.revealed=true;$('[data-review-answer]').hidden=false;$('[data-review-reveal]').hidden=true;$('[data-review-known]').hidden=false;$('[data-review-missed]').hidden=false;};
 $('[data-review-known]').onclick=()=>rateReview('known');$('[data-review-missed]').onclick=()=>rateReview('missed');
 return {open,close:()=>close(true),hardwareBack,get isOpen(){return dialog.open;},get isPlaying(){return phase==='playing'&&dialog.open;}};
}

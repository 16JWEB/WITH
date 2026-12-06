import {MODES,LEVELS,normalize,wordPool,createRound,createWordHistory,updateRecord} from './word-catch-engine.js?v=1';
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
export function createWordCatchUI({wallet,canAccess,onOpen,onClose,avatar=null,winter=false}){
 const storage=createWordHistory({canAccess}),cache=new Map(),lanePicker=createLanePicker();
 let history={},queue=Promise.resolve(),storageError=false,manifest=null,mode='normal',level='all',round=null,runId='',raf=0,clock=0,last=0,countdown=0,phase='menu',busy=false,effects=[],positions=new Map(),pool=[],previous='',epoch=0,receipt=null,awaitingReady=false;
 const dialog=document.createElement('dialog');dialog.id='wordCatchDialog';
 const style=document.createElement('style');style.textContent=
 '#wordCatchDialog{box-sizing:border-box;width:min(700px,calc(100% - 20px));max-width:none;max-height:calc(100% - 20px);margin:auto;padding:16px;background:linear-gradient(145deg,#222744,#483963);border:2px solid #c1a5ec;color:#fff0d0;border-radius:18px;overflow:auto;touch-action:pan-y;box-shadow:0 14px 55px #15102399;font:14px system-ui,sans-serif}'+
 '#wordCatchDialog::backdrop{background:#17152ac0}#wordCatchDialog *{box-sizing:border-box}#wordCatchDialog [hidden]{display:none!important}#wordCatchDialog h2,#wordCatchDialog h3{margin:0}#wordCatchDialog button{background:#413959;color:#fff0d0;border:1px solid #a891d0;border-radius:10px;min-height:38px;padding:8px 12px;touch-action:manipulation;font:inherit;font-weight:700}#wordCatchDialog button:disabled{opacity:.5}#wordCatchDialog button[aria-pressed=true]{background:#f1d894;color:#39284e;border-color:#ffebbe}#wordCatchDialog .wc-head,#wordCatchDialog .wc-stats,#wordCatchDialog .wc-actions{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}#wordCatchDialog .wc-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0 14px}#wordCatchDialog .wc-modes{grid-template-columns:repeat(3,minmax(0,1fr))}#wordCatchDialog small{display:block;color:#ded4f5;font-size:11px;font-weight:400}#wordCatchDialog .wc-start{width:100%;background:#f1d894;color:#39284e;margin:10px 0}#wordCatchDialog .wc-note{font-size:12px;color:#e2d8f6;line-height:1.5;margin:8px 0}#wordCatchDialog .wc-table{width:100%;border-collapse:collapse;font-size:12px}#wordCatchDialog .wc-table td,#wordCatchDialog .wc-table th{padding:7px 4px;text-align:right;border-bottom:1px solid #8e80b23b}#wordCatchDialog .wc-table td:first-child,#wordCatchDialog .wc-table th:first-child{text-align:left;overflow-wrap:anywhere}#wordCatchDialog .wc-scroll{max-height:48vh;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;isolation:isolate;border-top:1px solid #8e80b255}#wordCatchDialog .wc-scroll .wc-table{border-collapse:separate;border-spacing:0}#wordCatchDialog .wc-scroll thead th{position:sticky;top:0;z-index:2;background:#302c4d;background-clip:padding-box;box-shadow:0 1px 0 #a891d080;white-space:nowrap}#wordCatchDialog input{min-width:0;width:100%;padding:9px 12px;border:1px solid #b9a6e2;border-radius:9px;background:#211c39;color:white;font:16px system-ui;outline-color:#ffe1a3}'+
 '#wordCatchDialog.wc-playing{position:fixed;inset:0;width:100%;height:100dvh;max-height:none;max-width:none;margin:0;padding:0;border:0;border-radius:0;overflow:hidden;display:flex;flex-direction:column;background:#1e2546}#wordCatchDialog .wc-play{display:flex;flex:1;min-height:0;flex-direction:column}#wordCatchDialog .wc-stats{flex:none;min-height:34px;padding:6px 10px;background:#23213d;color:#fce4ac;font-size:12px}#wordCatchDialog .wc-heart{color:#ff91ac;letter-spacing:2px}#wordCatchDialog .wc-field{position:relative;flex:1;min-height:0;overflow:hidden}#wordCatchDialog canvas{width:100%;height:100%;display:block;touch-action:none}#wordCatchDialog .wc-count{position:absolute;inset:0;display:grid;place-content:center;font-size:clamp(30px,9vw,90px);font-weight:900;text-shadow:0 0 20px #ffdf96;pointer-events:none}#wordCatchDialog .wc-input{flex:none;padding:6px 10px max(6px,env(safe-area-inset-bottom));background:#25203d;display:flex;gap:6px;align-items:center}#wordCatchDialog .wc-input input{flex:1}#wordCatchDialog .wc-input button{flex:none;min-height:36px;padding:6px 10px}#wordCatchDialog .wc-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}#wordCatchDialog .wc-result{background:#ffffff0c;border:1px solid #a893cf66;border-radius:10px;padding:12px}#wordCatchDialog .wc-result b{display:block;font-size:22px;color:#ffe5a3}'+
 '@media(max-width:480px){#wordCatchDialog{padding:10px}#wordCatchDialog .wc-options button{padding:6px 3px;font-size:12px}#wordCatchDialog .wc-stats{font-size:10px;gap:4px}#wordCatchDialog .wc-input{padding:4px 7px}#wordCatchDialog .wc-table{font-size:11px}}';
 document.head.append(style);
 dialog.innerHTML='<div class="wc-head" data-menuhead><h2>✦ WORD CATCH</h2><button data-close>나가기</button></div><section data-menu><p class="wc-note">하늘에서 떨어지는 영단어를 타이핑하고 우사기의 마법 올가미로 수집해요!</p><b>단어 범위</b><div class="wc-options" data-level><button data-value="all">전체<small>모든 단어</small></button><button data-value="elementary">초등</button><button data-value="middle">중등</button><button data-value="high">고등</button></div><b>난이도</b><div class="wc-options wc-modes" data-mode><button data-value="normal">NORMAL<small>20개 · ♥ 5</small></button><button data-value="hard">HARD<small>30개 · ♥ 5</small></button><button data-value="hell">HELL<small>40개 · ♥ 3</small></button></div><button class="wc-start" data-start>게임 시작 · 약 1분</button><div class="wc-actions"><button data-book>📖 단어 도감</button><span data-note class="wc-note" role="status"></span></div><p class="wc-note">영어와 한글 뜻을 함께 표시합니다. 시간 초과마다 목숨 1개 감소, 오타는 목숨을 차감하지 않습니다. 테스트 전용 기록 및 코인.</p></section><section class="wc-play" data-play hidden><div class="wc-stats"><b data-time>01:00</b><span data-progress>0/20</span><span data-combo>COMBO 0</span><span data-coins>✦ +0</span><span class="wc-heart" data-life></span></div><div class="wc-field"><canvas aria-label="떨어지는 단어와 마법 올가미"></canvas><div class="wc-count" data-count hidden></div><button data-ready hidden style="position:absolute;inset:0;margin:auto;width:min(220px,85%);height:54px;background:#f1d894;color:#39284e;z-index:2">터치하여 시작</button></div><div class="wc-input"><input data-type aria-label="영단어 입력" placeholder="영단어를 입력하세요" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" inputmode="text" enterkeyhint="done"><button data-quit>중단</button></div></section><section data-result hidden></section><section data-collection hidden><div class="wc-head"><h3>📖 나의 단어 도감</h3><button data-menu-back>메뉴</button></div><p data-summary class="wc-note"></p><input data-search placeholder="영어 또는 한글 뜻 검색"><div class="wc-actions"><button data-only>획득 단어만 보기</button><span data-page-label></span></div><div class="wc-scroll"><table class="wc-table"><thead><tr><th>단어</th><th>출현</th><th>성공</th><th>놓침</th><th>성공률</th><th>평균/최고</th></tr></thead><tbody data-rows></tbody></table></div><div class="wc-actions"><button data-prev>이전</button><button data-next>다음</button></div></section>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),$$=s=>[...dialog.querySelectorAll(s)],menu=$('[data-menu]'),play=$('[data-play]'),result=$('[data-result]'),collection=$('[data-collection]'),input=$('[data-type]'),canvas=$('canvas'),ctx=canvas.getContext('2d'),note=$('[data-note]');
 let bookPool=[],page=0,only=false;const textCache=new Map();let cramped=false;
 function show(p){if(p!=='playing')avatar?.dispose();phase=p;menu.hidden=p!=='menu';play.hidden=p!=='playing';result.hidden=p!=='result';collection.hidden=p!=='collection';$('[data-menuhead]').hidden=p==='playing';dialog.classList.toggle('wc-playing',p==='playing');if(p!=='playing'){dialog.style.height='';dialog.style.top='';}}
 function choose(){for(const [sel,value] of [['[data-level]',level],['[data-mode]',mode]])for(const b of $$(sel+' button'))b.setAttribute('aria-pressed',String(b.dataset.value===value));}
 choose();
 for(const b of $$('[data-level] button'))b.onclick=()=>{level=b.dataset.value;choose();};
 for(const b of $$('[data-mode] button'))b.onclick=()=>{mode=b.dataset.value;choose();};
 async function load(which){
  if(!manifest){const response=await fetch(new URL('manifest.json',ROOT),{cache:'no-cache'});if(!response.ok)throw Error('manifest');manifest=await response.json();if(manifest.schemaVersion!==1||!Array.isArray(manifest.files))throw Error('manifest');}
  const levels=which==='all'?Object.keys(LEVELS):[which];
  const lists=await Promise.all(levels.map(async k=>{if(cache.has(k))return cache.get(k);const info=manifest.files.find(f=>f.name===k+'.json');if(!info)throw Error('level');const response=await fetch(new URL(info.name+'?v='+encodeURIComponent(info.gitBlobSha),ROOT));if(!response.ok)throw Error('data');const rows=await response.json();if(!Array.isArray(rows)||rows.length!==info.count)throw Error('count');const list=wordPool(rows,k);if(list.length!==rows.length||new Set(list.map(w=>w.id)).size!==list.length)throw Error('invalid vocabulary');cache.set(k,list);return list;}));return lists.flat();
 }
 function save(e){history[e.word.id]=updateRecord(history[e.word.id],e);queue=queue.then(()=>storage.record(e)).catch(()=>{storageError=true;});}
 function reset(){avatar?.dispose();textCache.clear();cancelAnimationFrame(raf);raf=0;round=null;effects=[];positions.clear();lanePicker.reset();input.value='';previous='';receipt=null;}
 function close(force=false){if(!dialog.open)return true;if(!force&&(phase==='playing'||busy))return false;if(round&&!round.state.done)round.abort();epoch++;reset();busy=false;dialog.close();onClose();return true;}
 function open(){if(dialog.open||!canAccess())return false;epoch++;reset();manifest=null;cache.clear();note.textContent='';show('menu');choose();onOpen();dialog.showModal();return true;}
 function hardwareBack(){if(!dialog.open)return false;if(phase==='playing'||busy)return true;if(phase!=='menu'){show('menu');return true;}close();return true;}
 $('[data-close]').onclick=()=>close();dialog.addEventListener('cancel',e=>{e.preventDefault();hardwareBack();});dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();hardwareBack();}});dialog.addEventListener('keyup',e=>e.stopPropagation());
 const viewport=()=>{if(phase!=='playing')return;const v=window.visualViewport;if(v){dialog.style.height=v.height+'px';dialog.style.top=v.offsetTop+'px';}};
 window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);
 async function start(){
  if(busy||!canAccess()||!dialog.open)return;busy=true;const generation=++epoch;note.textContent='단어 불러오는 중…';$('[data-start]').disabled=true;$('[data-book]').disabled=true;
  try{await queue;const [words,records]=await Promise.all([load(level),storage.read()]);if(generation!==epoch||!canAccess()||!dialog.open)return;pool=words;history=records;storageError=false;reset();runId=crypto.randomUUID();round=createRound({mode,pool,history,onEvent:save});clock=0;countdown=3;last=performance.now();awaitingReady=matchMedia('(any-pointer:coarse)').matches;show('playing');viewport();$('[data-ready]').hidden=!awaitingReady;if(!awaitingReady)input.focus({preventScroll:true});raf=requestAnimationFrame(frame);}
  catch(e){note.textContent='단어 또는 저장소를 불러오지 못했어요. 연결 및 저장 권한을 확인하고 다시 시도해 주세요.';console.warn('WORD CATCH load',e);}
  finally{if(generation===epoch){busy=false;$('[data-start]').disabled=false;$('[data-book]').disabled=false;}}
 }
 $('[data-start]').onclick=start;
 $('[data-ready]').onclick=()=>{awaitingReady=false;$('[data-ready]').hidden=true;last=performance.now();input.focus({preventScroll:true});};
 function inputChanged(){if(!round||phase!=='playing'||awaitingReady||countdown>0||round.state.done)return;const text=input.value,answer=normalize(text);if(!answer){previous=text;return;}const active=round.state.active;
  // Full words are unambiguous because overlapping prefixes cannot spawn together.
  const found=active.find(c=>c.word.answer===answer);if(found){const p=positions.get(found.seq);const card=round.type(text);if(card&&p)effects.push({x:p.x,y:p.y,cw:p.cw,ch:p.ch,word:card.word.word,meaning:card.word.meaning,layout:p,at:performance.now(),combo:round.state.combo});input.value='';previous='';return;}
  if(text.length>previous.length&&!active.some(c=>c.word.answer.startsWith(answer)))round.wrong(previous);previous=text;
 }
 input.addEventListener('input',e=>{if(!e.isComposing)inputChanged();});input.addEventListener('compositionend',inputChanged);input.addEventListener('paste',e=>e.preventDefault());input.addEventListener('drop',e=>e.preventDefault());input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();inputChanged();input.value='';previous='';}});canvas.addEventListener('pointerdown',()=>input.focus({preventScroll:true}));
 $('[data-quit]').onclick=()=>{if(phase==='playing'&&round&&!round.state.done&&window.confirm('게임을 중단할까요? 획득 단어는 저장되고 코인은 지급되지 않습니다.')){round.abort();finish();}};
 function size(){const b=canvas.getBoundingClientRect(),w=Math.max(1,b.width),h=Math.max(1,b.height),d=Math.min(window.devicePixelRatio||1,1.75);if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}ctx.setTransform(d,0,0,d,0,0);return {w,h};}
 function ellipse(x,y,rx,ry,color,angle=0){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fill();}
 function star(x,y,r,color){ctx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,k=i%2?r*.44:r;ctx.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);}ctx.closePath();ctx.fillStyle=color;ctx.fill();}
 // Keep core source glosses; parenthetical grammar notes remain available in the collection.
 function gloss(meaning){let depth=0,out='';for(const ch of meaning){if(ch==='('||ch==='（'){depth++;continue;}if(ch===')'||ch==='）'){depth=Math.max(0,depth-1);continue;}if(!depth)out+=ch;}return out.replace(/\s*\/[^/]+\/\s*/g,' ').replace(/\s+/g,' ').replace(/\s+([,;])/g,'$1').trim()||meaning;}
 function wrapText(text,maxWidth){const lines=[];let line='';for(const word of text.split(/\s+/)){const test=line?line+' '+word:word;if(ctx.measureText(test).width<=maxWidth){line=test;continue;}if(line){lines.push(line);line='';}for(const ch of word){if(line&&ctx.measureText(line+ch).width>maxWidth){lines.push(line);line='';}line+=ch;}}if(line)lines.push(line);return lines;}
 function cardText(word,cw,compact,packed=false){const key=word.id+'|'+cw+'|'+compact+'|'+packed;if(textCache.has(key))return textCache.get(key);
  const width=cw-18,english=packed?16:compact?18:24,korean=packed?14:compact?16:21;let e=english;ctx.font='800 '+e+'px system-ui';while(ctx.measureText(word.word).width>width&&e>14){e--;ctx.font='800 '+e+'px system-ui';}
  let en=wrapText(word.word,width);
  ctx.font='800 '+korean+'px system-ui';const core=gloss(word.meaning),clauses=core.split(';').map(a=>a.trim()).filter(Boolean);let shown=clauses[0]||core,lines=wrapText(shown,width-6);
  // A cramped keyboard viewport can show the first complete comma-delimited sense.
  // Never replace it with an invented gloss or cut the last syllable.
  if(packed&&lines.length>2){const first=shown.split(/[,，]/)[0].trim();if(first&&first!==shown){shown=first;lines=wrapText(shown,width-6);}}
  if(!packed&&lines.length<=2)for(const clause of clauses.slice(1)){const candidate=shown+'; '+clause,l=wrapText(candidate,width-6);if(l.length>2)break;shown=candidate;lines=l;}
  const ch=12+en.length*(e+2)+lines.length*(korean+2)+15;
  const value={en,e,korean,lines,ch,more:shown!==core};textCache.set(key,value);return value;
 }
 function arrange(w,h){const active=round.state.active,n=active.length;if(!n||w<200||h<90)return [];const compact=h<320||w<600,baseCols=w<410?2:w<650?3:Math.max(3,Math.min(5,Math.floor(w/200))),old=active.slice().sort((a,b)=>a.seq-b.seq),gap=5;
  let best=null;
  // Try persistent randomized lanes first. On a crowded keyboard viewport, use a
  // balanced layout and only then the compact card format. Keep both languages.
  search:for(const packed of [false,true])for(const cols of [...new Set([baseCols,baseCols+1,baseCols+2])].filter(c=>w/c>=100)){
   const cw=Math.floor(Math.min(245,w/cols-9)),groups=Array.from({length:cols},()=>[]),heights=Array(cols).fill(0);
   for(const c of old){const t=cardText(c.word,cw,compact,packed),p=Math.max(0,Math.min(1,(round.state.elapsed-c.created)/(c.deadline-c.created)));const preferred=lanePicker.pick(c.seq,cols);
    let lane=preferred;if(heights[lane]+t.ch+gap>h-8){lane=heights.indexOf(Math.min(...heights));}
    groups[lane].push({c,p,cw,...t});heights[lane]+=t.ch+gap;
   }
   const maxHeight=Math.max(...heights),candidate={cols,groups,maxHeight,packed};if(!best||maxHeight<best.maxHeight)best=candidate;
   if(maxHeight<=h-8){best=candidate;break search;}
  }
  const {cols,groups}=best,laneWidth=w/cols,result=[];
  for(let lane=0;lane<cols;lane++){const g=groups[lane].sort((a,b)=>a.p-b.p),needed=g.reduce((sum,v)=>sum+v.ch+gap,0),avatarSpace=Math.min(165,Math.max(42,h*.25));let cursor=3;
   const bottom=Math.min(h-3,Math.max(h-avatarSpace,needed+3));
   for(const p of g){p.x=(lane+.5)*laneWidth;p.y=Math.max(cursor+p.ch/2,p.ch/2+3+p.p*Math.max(0,bottom-p.ch-6));cursor=p.y+p.ch/2+gap;}
   let edge=bottom;for(let i=g.length-1;i>=0;i--){const p=g[i];p.y=Math.max(p.ch/2+3,Math.min(p.y,edge-p.ch/2));edge=p.y-p.ch/2-gap;}
   result.push(...g);
  }return result;
 }
 function paintCard(p,typed){const {c,x,y,cw,ch,en,e,korean,lines}=p,near=p.p>.8,selected=typed&&c.word.answer.startsWith(typed),left=x-cw/2,top=y-ch/2;
  const colors=['#dbf1ff','#f2dcff','#e1f5e3','#fff0cc'];ctx.save();ctx.shadowColor=selected?'#b3ffd1':near?'#ff9aa9':'#cdbbff';ctx.shadowBlur=selected?12:5;ctx.beginPath();ctx.roundRect(left,top,cw,ch,Math.min(16,ch*.20));ctx.fillStyle=colors[(c.seq-1)%colors.length];ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=selected?'#4dc58a':near?'#e77791':'#e9e2ff';ctx.lineWidth=selected?3:1.5;ctx.stroke();
  let yy=top+7+e/2;ctx.font='800 '+e+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#25214b';for(const line of en){ctx.fillText(line,x,yy);yy+=e+2;}
  const labelTop=top+7+en.length*(e+2),labelHeight=lines.length*(korean+2)+4;ctx.beginPath();ctx.roundRect(left+6,labelTop,cw-12,labelHeight,8);ctx.fillStyle='#fff5cf';ctx.fill();ctx.font='800 '+korean+'px system-ui';ctx.fillStyle='#35253a';yy=labelTop+2+korean/2;for(const line of lines){ctx.fillText(line,x,yy);yy+=korean+2;}
  ctx.fillStyle='#80799a65';ctx.beginPath();ctx.roundRect(left+10,top+ch-8,cw-20,4,2);ctx.fill();ctx.fillStyle=near?'#e36a87':'#31ad81';ctx.beginPath();ctx.roundRect(left+10,top+ch-8,Math.max(.5,(cw-20)*(1-p.p)),4,2);ctx.fill();ctx.restore();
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
  const color=e.combo>=20?'#d9aaff':e.combo>=10?'#a9eaff':'#ffe29b',white='#fffbed';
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
 function draw(now){
  if(!ctx||!round)return;const {w,h}=size(),gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,winter?'#172759':'#202d54');gradient.addColorStop(.55,winter?'#434983':'#635795');gradient.addColorStop(1,winter?'#9e9dcd':'#9e8cba');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  if(winter){for(let j=0;j<3;j++){ctx.save();ctx.globalAlpha=.11;ctx.strokeStyle=['#7ae8c5','#bba4fa','#75d2ee'][j];ctx.lineWidth=24+j*9;ctx.beginPath();ctx.moveTo(-30,h*.08+j*9);ctx.bezierCurveTo(w*.28,h*.38+j*15,w*.63,-h*.05,w+25,h*.22+j*12);ctx.stroke();ctx.restore();}}
  for(let i=0;i<38;i++){const x=((i*97+17)%997)/997*w,y=((i*61+13)%997)/997*h;ellipse(x,y,i%5?1:1.6,i%5?1:1.6,'#ded9ff80');}
  ctx.fillStyle=winter?'#b6c4e1':'#4d786e';ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,h-23);ctx.quadraticCurveTo(w*.22,h-58,w*.45,h-18);ctx.quadraticCurveTo(w*.72,h-47,w,h-25);ctx.lineTo(w,h);ctx.fill();
  const bx=w*.5,by=h-2,avatarSize=Math.max(48,Math.min(216,h*.34,w*.28));
  effects=effects.filter(e=>now-e.at<CATCH_FX_MS);
  const portrait=avatar?.render(now,catchPose(now)),ax=bx-avatarSize/2,ay=by-avatarSize,hand=portrait?{x:ax+portrait.hand.x*avatarSize,y:ay+portrait.hand.y*avatarSize}:{x:bx+avatarSize*.14,y:by-avatarSize*.45};
  if(portrait){ellipse(bx,by-4,avatarSize*.25,5,'#15173750');ctx.drawImage(portrait.image,ax,ay,avatarSize,avatarSize);}
  const typed=normalize(input.value);positions.clear();const cards=arrange(w,h);for(const p of cards){positions.set(p.c.seq,p);paintCard(p,typed);}
  for(const e of effects)catchEffect(e,now,hand,w<600||h<320);
  if(!portrait){ctx.font='12px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2c4';ctx.fillText('아바타 표시를 확인해 주세요',bx,h-8);}
 }
 function frame(now){if(phase!=='playing'||!round)return;if(!canAccess()){close(true);return;}const dt=document.hidden?0:Math.max(0,Math.min(.12,(now-last)/1000));last=now;const box=canvas.getBoundingClientRect();cramped=box.height<155||box.width<280;if(!awaitingReady&&!cramped)clock+=dt;countdown=Math.max(0,3-clock);const count=$('[data-count]');count.hidden=awaitingReady||(!cramped&&countdown<=0);count.textContent=cramped?'화면 공간을 넓혀 주세요':String(Math.ceil(countdown));count.style.fontSize=cramped?'16px':'';if(countdown<=0&&!round.state.done)round.advance(clock-3);
  const s=round.state,m=MODES[mode],remain=Math.max(0,Math.ceil(60-s.elapsed));$('[data-time]').textContent=s.elapsed>60?'마무리':String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');$('[data-progress]').textContent='획득 '+s.caught+'/'+m.count;$('[data-life]').textContent='♥'.repeat(s.life)+'♡'.repeat(m.life-s.life);$('[data-combo]').textContent='COMBO '+s.combo;$('[data-coins]').textContent='✦ +'+Math.floor(s.caught*m.coin);draw(now);if(s.done&&effects.length===0){finish();return;}raf=requestAnimationFrame(frame);
 }
 document.addEventListener('visibilitychange',()=>{last=performance.now();});
 async function finish(){if(!round||phase!=='playing')return;cancelAnimationFrame(raf);const s=round.state,amount=round.reward(),id=runId,generation=epoch;input.blur();show('result');busy=true;
  const rate=s.caught+s.missed?Math.round(100*s.caught/(s.caught+s.missed)):0;const title=s.reason==='clear'?'CATCH COMPLETE!':s.reason==='gameover'?'GAME OVER':'게임 중단';
  result.innerHTML='<h2>'+title+'</h2><p class="wc-note">'+esc(level==='all'?'전체':LEVELS[level])+' · '+esc(MODES[mode].label)+' · '+s.elapsed.toFixed(1)+'초</p><div class="wc-results">'+[['단어 획득',s.caught+' / '+s.spawned],['획득 성공률',rate+'%'],['새 단어',s.newWords+'개'],['반복 획득',s.repeat+'회'],['놓친 단어',s.missed+'개'],['최고 콤보',s.best],['오타 입력',s.wrong],['미완료 단어',s.spawned-s.caught-s.missed]].map(a=>'<div class="wc-result">'+a[0]+'<b>'+a[1]+'</b></div>').join('')+'</div><p data-reward class="wc-note">기록 저장 중…</p><div class="wc-actions"><button data-retry disabled>다시 하기</button><button data-result-menu disabled>메뉴로 돌아가기</button><button data-reward-retry hidden>보상 재시도</button></div><p class="wc-note">놓친 단어: '+(s.results.filter(r=>r.kind==='missed').map(r=>esc(r.word.word)+' ('+esc(r.word.meaning)+')').join(' · ')||'없음')+'</p>';
  const info=$('[data-reward]'),retry=$('[data-reward-retry]');async function settle(){busy=true;retry.disabled=true;try{await queue;if(generation!==epoch||!canAccess())return;receipt=amount?await wallet?.earn({source:'test',id:'word-catch:'+id,amount}):{ok:true};if(generation!==epoch)return;info.textContent=(storageError?'일부 학습 기록 저장 실패. ':'단어 도감 저장 완료. ')+(receipt?.ok?'WITH COIN +'+amount:'코인 저장 실패. 재시도 가능.');retry.hidden=!amount||!!receipt?.ok;}catch{info.textContent='보상 저장 실패. 재시도해 주세요.';retry.hidden=!amount;}finally{if(generation===epoch){busy=false;retry.disabled=false;$('[data-retry]').disabled=false;$('[data-result-menu]').disabled=false;}}}
  retry.onclick=settle;$('[data-retry]').onclick=()=>{if(!busy){show('menu');start();}};$('[data-result-menu]').onclick=()=>{if(!busy)show('menu');};await settle();
 }
 async function openBook(){if(busy||!canAccess())return;busy=true;const generation=++epoch;note.textContent='도감 불러오는 중…';try{await queue;const [words,records]=await Promise.all([load('all'),storage.read()]);if(generation!==epoch||!canAccess())return;bookPool=words;history=records;page=0;only=false;$('[data-search]').value='';show('collection');renderBook();note.textContent='';}catch{note.textContent='도감 불러오기 실패. 다시 시도해 주세요.';}finally{if(generation===epoch)busy=false;}}
 $('[data-book]').onclick=openBook;$('[data-menu-back]').onclick=()=>show('menu');$('[data-search]').oninput=()=>{page=0;renderBook();};$('[data-only]').onclick=()=>{only=!only;page=0;renderBook();};$('[data-prev]').onclick=()=>{page--;renderBook();};$('[data-next]').onclick=()=>{page++;renderBook();};
 function renderBook(){const q=normalize($('[data-search]').value),total=bookPool.filter(w=>history[w.id]?.caught>0).length,rows=bookPool.filter(w=>(!only||history[w.id]?.caught>0)&&(!q||normalize(w.word).includes(q)||normalize(w.meaning).includes(q))),pages=Math.max(1,Math.ceil(rows.length/35));page=Math.max(0,Math.min(pages-1,page));$('[data-summary]').textContent='수집 '+total+' / '+bookPool.length+' · 누적 획득 '+Object.values(history).reduce((a,r)=>a+r.caught,0)+'회';$('[data-only]').textContent=only?'전체 보기':'획득 단어만 보기';$('[data-page-label]').textContent=(page+1)+' / '+pages;$('[data-prev]').disabled=page===0;$('[data-next]').disabled=page>=pages-1;$('[data-rows]').innerHTML=rows.slice(page*35,page*35+35).map(w=>{const r=history[w.id]||{appeared:0,caught:0,missed:0,totalMs:0,bestMs:null};return '<tr><td><b>'+esc(w.word)+'</b><small>'+esc(w.meaning)+' · '+esc(LEVELS[w.level])+'</small></td><td>'+r.appeared+'</td><td>'+r.caught+'</td><td>'+r.missed+'</td><td>'+(r.caught+r.missed?Math.round(100*r.caught/(r.caught+r.missed))+'%':'–')+'</td><td>'+(r.caught?(r.totalMs/r.caught/1000).toFixed(1)+' / '+(r.bestMs/1000).toFixed(1)+'초':'–')+'</td></tr>';}).join('');}
 return {open,close:()=>close(true),hardwareBack,get isOpen(){return dialog.open;},get isPlaying(){return phase==='playing'&&dialog.open;}};
}

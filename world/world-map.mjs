import {SANTA_TARGET} from './santa-polymorph.mjs?v=admin-complete3-target3';
// WITH world map: north = -Z, east = +X. No travel or save-state mutations.
const NS='http://www.w3.org/2000/svg';
const make=(tag,attrs={},text)=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!=null)el.textContent=text;return el;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function mapDistrict(x,z,limit=108){return [Math.min(2,Math.max(0,Math.floor((z+limit)/(limit*2/3)))),Math.min(2,Math.max(0,Math.floor((x+limit)/(limit*2/3))))];}
export function mapLandmarks(id,layout,square,winterSpecs={}){
 const plot=id=>layout.plots?.find(p=>p.id===id);
 const point=(name,icon,p,dx=0,dz=0)=>p&&({name,icon,x:p.x,z:p.z,dx,dz});
 const sq= square;
 const shared=[point('위드스퀘어','✦',sq,0,15),point('위드패션','♟',sq?.shop,-4,-7),point('모션 아카데미','♫',sq&&{x:sq.x+12.2,z:sq.z-11.1},0,-8)];
 if(id==='meadow')return [point('풍차 언덕','✿',plot('windmill-hill')),point('호수와 폭포','≋',layout.lake),point('중앙정원','❀',plot('plaza-reserve'),0,5),point('게임하우스','▣',plot('east-north'),0,-9),point('피크닉 정원','♧',plot('picnic-reserve'),-12,10),point('꽃밭','✿',plot('flowers-reserve'),15,8),...shared].filter(Boolean);
 const {districts=[],rides={},tower}=winterSpecs;
 const find=id=>districts.find(p=>p.id===id);
 return [point('눈썰매장','◇',find('sled')&&{x:-48.5,z:-58.5}),point('오로라 전망대','▲',tower||find('aurora'),0,9),point('게임하우스','▣',find('east-north'),0,-8),point('빈집터','⌂',find('east-south')),point('중앙광장','★',find('plaza')),point('시계탑','◷',rides.clock,0,8),point('대관람차','◉',rides.wheel,-10,9),point('회전목마','♞',rides.carousel,-5,-9),point('산책로','♣',find('winter-walk')),point('아이스링크','❄',find('rink')),...shared].filter(Boolean);
}
// Interior coordinates are local to the room. Resolve the building's actual outdoor anchor instead.
export function indoorMapPosition(id,houseId,{layout,square,winterSpecs={}}){
 const plot=key=>layout.plots?.find(p=>p.id===key);
 const district=key=>winterSpecs.districts?.find(p=>p.id===key);
 let p;
 if(houseId==='motion-academy')p=square&&{x:square.x+12.2,z:square.z-11.1};
 else if(houseId==='with-fashion')p=square?.shop;
 else if(houseId==='east-north'||houseId==='east-south')p=(id==='christmas'?district(houseId):plot(houseId))||plot(houseId);
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{x:p.x,z:p.z}:null;
}
// Read-only quest journal. Unknown records are never shown as completed.
export function worldQuestEntries({portal,giftOpened,giftOwned,poly,counts,games=[],target=SANTA_TARGET,disciple}={}){
 const entry=(id,title,state,detail,extra={})=>({id,title,state,detail,...extra});
 const rows=[entry('portal','순간이동 마법서',portal==='learned'?'done':portal==='received'?'active':'new',portal==='learned'?'순간이동 스킬 습득 완료':portal==='received'?'인벤토리에서 마법서를 읽으세요.':'바람의 정원 · 마법사 산타')];
 rows.push(entry('gift','별빛 환영 선물',giftOpened||giftOwned?'done':portal==='learned'?'active':'new',giftOpened?'크리스마스 선물상자 수령 완료':giftOwned?'기존 보유 보상 인정':'크리스마스 마을 · 중앙 트리 앞'+(portal==='learned'?'':' · 순간이동 습득 후')));
 const valid=Array.isArray(counts)&&counts.length===4&&counts.every(n=>Number.isSafeInteger(n)&&n>=0)&&games.length===4;
 const steps=valid?games.map((g,j)=>({label:g[1],value:Math.min(target,counts[j]),max:target})):null;
 const ready=valid&&steps.every(s=>s.value===target),state=poly==='learned'?'done':poly==='accepted'||poly==='received'?'active':'new';
 rows.push(entry('poly','산타의 새로운 재미',state,poly==='learned'?'퀘스트 완료 · 알 수 없는 책 수령':poly==='received'?'알 수 없는 책을 인벤토리에서 읽으세요.':poly==='accepted'?(ready?'조건 달성! 마법사 산타에게 돌아가세요.':valid?'게임 4종 노말 이상 각각 '+target+'회 정상 완료':'완료 기록을 확인하지 못했습니다.'):(portal==='learned'?'바람의 정원 · 마법사 산타에게 수령':'순간이동 스킬 습득 후 수령'),{steps:poly==='accepted'?steps:null,ready:poly==='accepted'&&ready}));
 const discipleState=poly==='learned'?(disciple==='done'?'done':disciple==='active'?'active':'new'):'new';
 rows.push(entry('disciple','모션 아카데미 수제자 만나기',discipleState,discipleState==='done'?'마법사 산타의 수제자와 대화 완료':discipleState==='active'?'위드스퀘어 · 모션 아카데미 내부의 마법사 수제자와 대화하세요.':poly==='learned'?(disciple===null?'퀘스트 기록 확인 실패 · 다시 시도하세요.':'바람의 정원 · 마법사 산타에게 퀘스트 수령'):'산타의 새로운 재미 퀘스트 완료 필요',{ready:discipleState==='active'}));
 return rows;
}
export function mountWorldMap({stage,canvas,activeMap,indoors,houseId,getPosition,loadMap,canOpen,onOpen,back,getQuests,refreshQuests,attachWindow,canTravel,onWaygate}){
 const style=document.createElement('style');style.textContent=`
 #hud:has(#worldLocationMapToggle){pointer-events:auto}
 #worldLocationMapToggle{display:block;appearance:none;border:0;background:none;box-shadow:none;color:inherit;font:inherit;font-weight:inherit;text-align:left;white-space:normal;padding:0;min-width:0;min-height:26px;pointer-events:auto;touch-action:manipulation;cursor:pointer}
 #worldLocationMapToggle:focus-visible{outline:2px solid #ffe5aa;outline-offset:2px;border-radius:3px}
 #worldMapToggle{min-height:42px;padding:4px 6px;font-weight:800;white-space:nowrap}#worldMapToggle kbd{font-size:13.2px;font-weight:800;padding:1px 3px;border-radius:4px}
 #stage.has-world-map.has-avatar-menu #worldLocationHud,#stage.has-world-map.has-avatar-menu #hud{max-width:max(50px,calc(100% - 280px))}
 #stage.has-world-map #worldLocationHud #hud{max-width:none}
 #withWorldMap{box-sizing:border-box;width:min(620px,calc(100vw - 12px));max-height:calc(100dvh - 10px);padding:7px;border:1px solid #b6a5d4;border-radius:18px;background:#f3edf9;color:#382b50;overflow:auto;box-shadow:0 16px 60px #160c3559}
 #withWorldMap::backdrop{background:#1b173e88}#withWorldMap h2{font-size:19px;margin:0;white-space:nowrap}#withWorldMap .wm-head,#withWorldMap .wm-tabs,#withWorldMap .wm-foot{display:flex;align-items:center;gap:4px}#withWorldMap .wm-head{justify-content:space-between;margin-bottom:4px}#withWorldMap .wm-tabs{margin-bottom:4px}#withWorldMap button{min-height:34px;border:1px solid #b6a6cb;border-radius:10px;background:#e5dced;color:#392b50;font-weight:800;padding:4px 7px;touch-action:manipulation}#withWorldMap .wm-tabs button{flex:1}#withWorldMap button[aria-pressed=true]{background:#d4e6b5;border-color:#7f9c5d;color:#294c35}#withWorldMap button[data-map=christmas][aria-pressed=true]{background:#d4d8fa;border-color:#8d88cf;color:#39346b}
 #withWorldMap .wm-board{display:grid;place-items:center;border-radius:12px;background:#cde5ac;overflow:hidden}#withWorldMap svg{display:block;width:100%;height:auto;max-height:calc(100dvh - 125px);min-height:0}#withWorldMap .wm-foot{font-size:11px;justify-content:space-between;flex-wrap:wrap;margin-top:3px;color:#53456c}#withWorldMap .wm-foot kbd{font-size:13.2px;font-weight:800}
 #withWorldMap .wm-player-pulse{transform-box:fill-box;transform-origin:center;animation:wmPlayerPulse 1.35s ease-in-out infinite;pointer-events:none}
 @keyframes wmPlayerPulse{0%,100%{transform:scale(.85)}50%{transform:scale(1.38)}}
 @media(prefers-reduced-motion:reduce){#withWorldMap .wm-player-pulse{animation:none;transform:none}}
 #withWorldMap .wm-status{font-size:13px;padding:18px;min-height:80px}
 #withWorldMap .wm-head{justify-content:flex-start;position:relative}#withWorldMap .wm-head [data-close]{margin-left:auto}#withWorldMap .wm-quest-toggle{background:#e2d9f5;border-color:#b2a0d8;white-space:nowrap;font-size:15px;min-height:40px;margin-left:5px}#withWorldMap .wm-quest-toggle[aria-expanded=true]{background:#cfc0ee;border-color:#8e77c2}
 #withWorldMap .wm-quest-panel{position:absolute;z-index:6;top:44px;left:clamp(7px,19%,116px);width:min(380px,calc(100% - 14px));max-height:min(540px,calc(100dvh - 67px));overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:9px;border:1px solid #9c85c6;border-radius:14px;background:#faf6fd;color:#3e3055;box-shadow:0 7px 22px #31214e44}
 #withWorldMap .wm-quest-panel[hidden]{display:none!important}#withWorldMap .wm-quest-panel h3{margin:0 0 8px;font-size:19px}#withWorldMap .wm-quest-group{margin-top:6px}#withWorldMap .wm-quest-heading{font-size:15px;font-weight:800;border-radius:7px;padding:6px 8px;background:#e1d8f4}#withWorldMap .wm-quest-group[data-status=done] .wm-quest-heading{background:#dceacb;color:#3d6032}#withWorldMap .wm-quest-group[data-status=new] .wm-quest-heading{background:#e6dfeb;color:#655770}
 #withWorldMap .wm-quest-item{margin-top:6px;padding:8px 9px;border:1px solid #e0d5e8;background:#fffdfb;border-radius:8px}#withWorldMap .wm-quest-item strong{font-size:16px;font-weight:800;line-height:1.4;display:block}#withWorldMap .wm-quest-item small{display:block;font-size:14px;line-height:1.5;color:#51425f;margin-top:4px;overflow-wrap:anywhere}#withWorldMap .wm-quest-item[data-ready=true]{border-color:#8eaf61;background:#f5f9ea}#withWorldMap .wm-quest-item[data-planned=true]{background:#f1edf4;color:#70627d}
 #withWorldMap .wm-quest-step{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 7px;font-size:13px;font-weight:600;margin-top:6px}#withWorldMap .wm-quest-step progress{grid-column:1/-1;width:100%;height:9px;accent-color:#82ad4e;border:0;border-radius:8px;overflow:hidden}#withWorldMap .wm-quest-empty{font-size:13px;color:#64566e;padding:6px 8px}
 @media(max-width:440px){#withWorldMap .wm-quest-panel{left:7px}#withWorldMap .wm-quest-toggle{margin-left:2px}}
 @media(max-height:470px) and (orientation:landscape){#withWorldMap .wm-quest-panel{top:46px;max-height:calc(100dvh - 62px)}}
 @media(max-width:650px){#worldMapToggle{min-height:42px;padding:4px 5px;font-size:12px}#worldMapToggle kbd{display:none}#stage.has-world-map.has-avatar-menu #worldLocationHud,#stage.has-world-map.has-avatar-menu #hud{max-width:max(48px,calc(100% - 225px))}#stage.has-world-map #worldLocationHud #hud{max-width:none}}
 @media(max-height:470px) and (orientation:landscape){#withWorldMap{width:min(540px,calc(100vw - 12px));padding:5px}#withWorldMap .wm-head,#withWorldMap .wm-tabs{margin-bottom:4px}#withWorldMap svg{max-height:calc(100dvh - 106px)}#withWorldMap .wm-foot{margin-top:4px}}
 /* Quest mode owns the dialog height; the list is in flow, not clipped by the map. */
 #withWorldMap[open].wm-quests-open{display:flex;flex-direction:column;height:min(600px,calc(100dvh - 16px));max-height:calc(100dvh - 16px);overflow:hidden;touch-action:pan-y}
 #withWorldMap.wm-quests-open .wm-head{flex:0 0 auto}
 #withWorldMap.wm-quests-open .wm-tabs,#withWorldMap.wm-quests-open .wm-board,#withWorldMap.wm-quests-open .wm-foot{display:none}
 #withWorldMap.wm-quests-open .wm-quest-panel{position:static;width:100%;flex:1 1 0;min-height:0;max-height:none;overflow-x:hidden;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));scroll-padding-bottom:16px}
 /* Compact, square map board: no empty horizontal bands in landscape. */
 #withWorldMap{position:fixed;inset:auto;margin:0;width:min(400px,calc(100vw - 12px),calc(var(--inventory-control-clearance,100dvh) - 68px));padding:5px;border-radius:11px;overflow:hidden;min-width:0}
 #withWorldMap .wm-head,#withWorldMap .wm-tabs{gap:3px;margin-bottom:3px}
 #withWorldMap .wm-head{cursor:grab;touch-action:none;user-select:none}
 #withWorldMap h2{font-size:13px;line-height:1.2}
 #withWorldMap h2::before{content:"⠿ ";color:#776394}
 #withWorldMap button,#withWorldMap .wm-quest-toggle{min-height:27px;padding:2px 5px;font-size:11px;line-height:1.2;border-radius:6px;margin-left:0}
 #withWorldMap .wm-tabs button{min-width:0;white-space:normal;overflow-wrap:anywhere}
 #withWorldMap .wm-board{aspect-ratio:1;border-radius:7px}
 #withWorldMap svg{width:100%;height:100%;max-height:none}
 #withWorldMap .wm-foot{font-size:9px;line-height:1.2;gap:1px;margin:2px 0 0}
 #withWorldMap .wm-foot kbd{font-size:9px}
 #withWorldMap[open].wm-quests-open{width:min(360px,calc(100vw - 12px));height:min(440px,var(--inventory-control-clearance,100dvh));padding:5px}
 #withWorldMap.wm-quests-open .wm-quest-panel{padding:5px 5px 12px}
 #withWorldMap .wm-quest-panel h3{font-size:14px;margin:0 0 4px}
 #withWorldMap .wm-quest-heading{font-size:12px;padding:4px 6px}
 #withWorldMap .wm-quest-item{margin-top:4px;padding:5px 6px}
 #withWorldMap .wm-quest-item strong{font-size:13px}
 #withWorldMap .wm-quest-item small{font-size:12px;line-height:1.35;margin-top:2px}
 #withWorldMap .wm-quest-step{font-size:11px;margin-top:3px}
 `;document.head.append(style);
 const toggle=document.createElement('button');toggle.id='worldMapToggle';toggle.type='button';toggle.innerHTML='지도 <kbd>M</kbd>';toggle.setAttribute('aria-label','월드맵 (M)');toggle.setAttribute('aria-haspopup','dialog');toggle.setAttribute('aria-controls','withWorldMap');toggle.setAttribute('aria-expanded','false');document.getElementById('worldMenuButtons').append(toggle);stage.classList.add('has-world-map');
 // The current map name is the same map shortcut as the menu; keep its existing pill styling.
 const mapLabel=document.getElementById('mapName');
 let locationToggle=null;
 if(mapLabel){
  locationToggle=document.createElement('button');locationToggle.type='button';locationToggle.id='worldLocationMapToggle';
  locationToggle.textContent=mapLabel.textContent.trim();
  locationToggle.setAttribute('aria-label',locationToggle.textContent+' 지도 열기');
  locationToggle.setAttribute('aria-haspopup','dialog');locationToggle.setAttribute('aria-controls','withWorldMap');locationToggle.setAttribute('aria-expanded','false');
  locationToggle.title='현재 위치 지도 열기';
  mapLabel.replaceChildren(locationToggle);
 }
 const dialog=document.createElement('dialog');dialog.id='withWorldMap';dialog.setAttribute('aria-labelledby','wmTitle');dialog.innerHTML='<div class="wm-head"><h2 id="wmTitle">🗺 위드 월드</h2><button type="button" class="wm-quest-toggle" aria-controls="wmQuestPanel" aria-expanded="false" hidden>📖 퀘스트 ▾</button><button type="button" data-close aria-label="닫기">✕</button></div><div class="wm-tabs"><button type="button" data-map="meadow">🌿 바람의 정원</button><button type="button" data-map="christmas">❄ 크리스마스 마을</button></div><div class="wm-board"></div><div class="wm-foot"><span data-note>북 ↑ · 점선: 구역 경계</span><span><span style="color:#ef5d75">●</span> 현재 위치 · <kbd>M</kbd> 닫기</span></div><section id="wmQuestPanel" class="wm-quest-panel" aria-label="퀘스트 목록" tabindex="0" hidden></section>';document.body.append(dialog);
 const movable=attachWindow?.(dialog,dialog.querySelector('.wm-head'),{center:true});
 const board=dialog.querySelector('.wm-board'),note=dialog.querySelector('[data-note]'),tabs=[...dialog.querySelectorAll('[data-map]')],cache=new Map();let selected=activeMap,revision=0,pin=null,timer=0;
 const questButton=dialog.querySelector('.wm-quest-toggle'),questPanel=dialog.querySelector('#wmQuestPanel');let questRevision=0;
 questButton.hidden=typeof getQuests!=='function';
 function paintQuests(){const previousScroll=questPanel.scrollTop,rows=getQuests?.()||[];questPanel.replaceChildren();const title=document.createElement('h3');title.textContent='📖 퀘스트';questPanel.append(title);
  for(const [state,label] of [['active','▶ 진행 중'],['done','✓ 완료'],['new','◇ 미수령']]){
   const group=document.createElement('section');group.className='wm-quest-group';group.dataset.status=state;const items=rows.filter(r=>r.state===state),heading=document.createElement('div');heading.className='wm-quest-heading';heading.textContent=label+' ('+items.length+')';group.append(heading);
   if(!items.length){const empty=document.createElement('div');empty.className='wm-quest-empty';empty.textContent='해당 퀘스트 없음';group.append(empty);}
   for(const r of items){const item=document.createElement('div');item.className='wm-quest-item';item.dataset.ready=String(!!r.ready);item.dataset.planned=String(!!r.planned);const name=document.createElement('strong');name.textContent=(state==='done'?'✓ ':r.ready?'! ':'')+r.title;const desc=document.createElement('small');desc.textContent=r.detail;item.append(name,desc);
    for(const step of r.steps||[]){const line=document.createElement('div');line.className='wm-quest-step';const text=document.createElement('span'),num=document.createElement('span'),bar=document.createElement('progress');text.textContent=step.label;num.textContent=step.value+'/'+step.max;bar.max=step.max;bar.value=step.value;bar.setAttribute('aria-label',step.label+' '+num.textContent);line.append(text,num,bar);item.append(line);}
    group.append(item);
   }questPanel.append(group);
  }
  questPanel.scrollTop=previousScroll;
 }
 function closeQuests(){questRevision++;questPanel.hidden=true;dialog.classList.remove('wm-quests-open');questButton.setAttribute('aria-expanded','false');questButton.textContent='📖 퀘스트 ▾';movable?.fitWindow();}
 async function openQuests(){if(!dialog.open||!getQuests)return;const version=++questRevision;dialog.classList.add('wm-quests-open');questPanel.hidden=false;questPanel.scrollTop=0;questButton.setAttribute('aria-expanded','true');questButton.textContent='📖 퀘스트 ▴';paintQuests();movable?.fitWindow();const status=document.createElement('div');status.className='wm-quest-empty';status.textContent='진행 기록 확인 중…';questPanel.append(status);
  try{await refreshQuests?.();}catch(error){console.warn('WITH quest journal',error);}if(version===questRevision&&dialog.open&&!questPanel.hidden)paintQuests();
 }
 questButton.onclick=()=>{if(questPanel.hidden)void openQuests();else closeQuests();};
 board.addEventListener('pointerdown',()=>{if(!questPanel.hidden)closeQuests();});
 function updatePin(){if(!pin||selected!==activeMap||indoors)return;const p=getPosition();if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)){pin.setAttribute('transform','translate('+clamp(p.x,-106,106)+' '+clamp(p.z,-106,106)+')');}}
 function render(data,id){const {layout,square,winterSpecs}=data,L=layout.limit||108,step=L*2/3,w=id==='christmas',svg=make('svg',{viewBox:[-L,-L,L*2,L*2].join(' '),role:'img','aria-label':id==='meadow'?'바람의 정원 구역 지도':'크리스마스 마을 구역 지도'});board.replaceChildren(svg);pin=null;
 const add=(tag,a,t)=>{const e=make(tag,a,t);svg.append(e);return e;};
 const colors=w?['#b9cee8','#bdcdea','#aebfdf','#c6d7ed','#dae4f3','#bec6e4','#c9dcef','#bfdce9','#c8d3ee']:['#b1ce86','#d4e7ac','#94be82','#c0d99d','#d5e5a7','#c5df93','#a8d5ac','#d9e7b2','#b9d6a0'];
 for(let r=0;r<3;r++)for(let c=0;c<3;c++){add('rect',{x:-L+c*step,y:-L+r*step,width:step,height:step,fill:colors[r*3+c]});}
 if(!w){const lake=layout.lake;if(lake){add('ellipse',{cx:lake.x,cy:lake.z,rx:lake.rx,ry:lake.rz,fill:'#7ecce0',stroke:'#58a9c1','stroke-width':1});if(lake.cliff)add('ellipse',{cx:lake.cliff.x,cy:lake.cliff.z,rx:lake.cliff.rx,ry:lake.cliff.rz,fill:'#a6aaa3'});add('path',{d:'M -91 43 Q -86 49 -85 57',stroke:'#e6fbff','stroke-width':3,fill:'none'});}const hill=layout.plots?.find(p=>p.id==='windmill-hill');if(hill){for(let r=42;r>8;r-=9)add('circle',{cx:hill.x,cy:hill.z,r,fill:'none',stroke:'#a0b970','stroke-width':.7,opacity:.7});}}
 const trees=w?[[ -85,-34],[-65,32],[-90,60],[45,-95],[95,38]]:[[93,-14],[-88,0],[-66,12]];
 for(const [x,z] of trees){for(let i=0;i<3;i++)add('path',{d:'M '+(x+i*4)+' '+(z-4+i%2*3)+' l -3 6 h 2 v 2 h 2 v -2 h 2 Z',fill:w?'#7799b1':'#60965d',opacity:.85});}
 for(const r of layout.roads||[])add('rect',{x:r.x-r.w/2,y:r.z-r.d/2,width:r.w,height:r.d,rx:.8,fill:w?'#eef4fa':'#eadbb4',opacity:.9});
 for(let i=1;i<3;i++){let v=-L+i*step;add('path',{d:'M '+v+' '+(-L)+' V '+L+' M '+(-L)+' '+v+' H '+L,stroke:w?'#7586a9':'#738e62','stroke-width':.65,'stroke-dasharray':'2.4 2.1',fill:'none',opacity:.8});}
 if(w){const rink=winterSpecs.districts?.find(p=>p.id==='rink');if(rink)add('rect',{x:rink.x-22,y:rink.z-17,width:44,height:34,rx:9,fill:'#a6d7ef',stroke:'#e9faff','stroke-width':1.3});}
 if(square)add('rect',{x:square.x-square.half,y:square.z-square.half,width:square.half*2,height:square.half*2,rx:4,fill:w?'#e3dce9':'#eadac0',stroke:w?'#a5a6c9':'#b5a985','stroke-width':.8});
 // High-contrast labels with deterministic collision avoidance and leader lines.
 const labels=[],font=6.2,hh=10.8;
 const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 for(const p of mapLandmarks(id,layout,square,winterSpecs)){
  const label=p.icon+' '+p.name,ww=Math.max(23,p.name.length*6.2+12),px=p.x+p.dx,pz=p.z+p.dz;
  let best=null,bestScore=Infinity;
  for(const dy of [0,-12,12,-24,24,-36,36,-48,48,-60,60])for(const dx of [0,-12,12,-24,24,-36,36,-48,48]){
   const x=clamp(px+dx,-L+ww/2+1,L-ww/2-1),z=clamp(pz+dy,-L+hh/2+1,L-hh/2-1),r={x:x-ww/2,y:z-hh/2,w:ww,h:hh};
   const score=labels.reduce((sum,q)=>sum+overlap(r,{x:q.x-1,y:q.y-1,w:q.w+2,h:q.h+2}),0)*1000+Math.hypot(x-px,z-pz);
   if(score<bestScore){best={x,z,r};bestScore=score;}
  }
  labels.push(best.r);
  add('circle',{cx:p.x,cy:p.z,r:2.2,fill:w?'#495d92':'#396740',stroke:'#fff','stroke-width':.7});
  if(Math.abs(best.x-p.x)+Math.abs(best.z-p.z)>4)add('path',{d:'M '+p.x+' '+p.z+' L '+best.x+' '+best.z,stroke:w?'#53638f':'#56764b','stroke-width':.8,fill:'none'});
  best.label=label;best.width=ww;best.height=hh;best.r.mark=best;
 }
 for(const r of labels){const p=r.mark;add('rect',{x:r.x,y:r.y,width:r.w,height:r.h,rx:2,fill:'#fffefa',stroke:w?'#697ba8':'#68874f','stroke-width':.8});add('text',{x:p.x,y:p.z+.25,'font-size':font,'font-weight':850,'text-anchor':'middle','dominant-baseline':'middle',fill:w?'#202d54':'#203e27'},p.label);}

 if(Array.isArray(data.waygates)){
  for(const p of data.waygates){
   const available=!!canTravel?.(),g=make('g',{transform:'translate('+p.x+' '+p.z+')',role:'button',tabindex:'0','aria-label':p.label+' \uD3EC\uD0C8','aria-disabled':String(!available),'data-waygate':p.id,style:'cursor:'+(available?'pointer':'not-allowed')});
   g.append(make('circle',{r:6.6,fill:'#172750',stroke:([4,13,14].includes(p.style)?'#77edff':p.style===15?'#ffb9ed':'#ffdc8a'),'stroke-width':1.1,opacity:.96}),make('circle',{r:4.6,fill:'none',stroke:'#e2b7ff','stroke-width':.65}),make('path',{d:'M0 -3.8 L1.1 -1.1 L3.8 0 L1.1 1.1 L0 3.8 L-1.1 1.1 L-3.8 0 L-1.1 -1.1 Z',fill:([4,13,14].includes(p.style)?'#97faff':p.style===15?'#ffc8ed':'#ffe6a4')}),make('title',{},p.label+(available?' \uD3EC\uD0C8\uB85C \uC21C\uAC04\uC774\uB3D9':' \u00B7 \uC21C\uAC04\uC774\uB3D9 \uC2A4\uD0AC \uD544\uC694')));
   const activate=e=>{e.preventDefault();e.stopPropagation();if(!canTravel?.()){note.textContent='\uC21C\uAC04\uC774\uB3D9 \uC2A4\uD0AC\uC744 \uC2B5\uB4DD\uD558\uACE0 \uC774\uB3D9 \uC911\uC774\uBA74 \uBA48\uCD98 \uB4A4 \uC0AC\uC6A9\uD574 \uC8FC\uC138\uC694.';return;}dialog.close();onWaygate?.(p.id,id);};
   g.addEventListener('click',activate);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')activate(e);});svg.append(g);
  }
 }
 if(id===activeMap){
  const p=indoors?indoorMapPosition(id,houseId,data):null;
  if(!indoors||p){pin=make('g',{'aria-label':indoors?'현재 위치 (실내)':'현재 위치'});const pulse=make('g',{class:'wm-player-pulse'});pulse.append(make('circle',{r:4.1,fill:'#fff',opacity:.9}),make('circle',{r:2.9,fill:'#ef5d75',stroke:'#fff','stroke-width':.75}));pin.append(pulse);svg.append(pin);
   if(p)pin.setAttribute('transform','translate('+p.x+' '+p.z+')');else updatePin();}
 }
 note.textContent=data.waygates?.length?'\u2727 \uD3EC\uD0C8 \uC120\uD0DD: \uC21C\uAC04\uC774\uB3D9 \uC2A4\uD0AC':id!==activeMap?'다른 월드 미리보기 · 북 ↑':indoors?'실내 · 현재 건물 위치 · 북 ↑':'북 ↑ · 점선: 구역 경계';}
 async function select(id){selected=id;const version=++revision;pin=null;tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.map===id)));board.textContent='지도를 불러오는 중';try{if(!cache.has(id))cache.set(id,await loadMap(id));if(version!==revision||!dialog.open)return;render(cache.get(id),id);}catch(error){if(version===revision){board.textContent='지도를 불러오지 못했습니다. 탭을 다시 눌러 주세요.';console.warn('WITH map',error);}}}
 function open(){if(dialog.open){dialog.close();return;}if(!canOpen()||document.querySelector('dialog[open]'))return;onOpen?.();dialog.showModal();movable?.fitWindow();toggle.setAttribute('aria-expanded','true');locationToggle?.setAttribute('aria-expanded','true');void select(activeMap);timer=window.setInterval(updatePin,150);}
 toggle.addEventListener('click',open);locationToggle?.addEventListener('click',open);mapLabel?.closest('#hud')?.addEventListener('click',e=>{if(e.target===mapLabel||e.target===e.currentTarget)open();});tabs.forEach(b=>b.addEventListener('click',()=>{closeQuests();void select(b.dataset.map);}));dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{closeQuests();revision++;pin=null;clearInterval(timer);toggle.setAttribute('aria-expanded','false');locationToggle?.setAttribute('aria-expanded','false');canvas.focus({preventScroll:true});});
 window.addEventListener('keydown',e=>{const m=e.code==='KeyM'||String(e.key).toLowerCase()==='m';if(dialog.open){if(m||e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){if(e.key==='Escape'&&!questPanel.hidden)closeQuests();else dialog.close();}}else if(!questPanel.hidden&&questPanel.contains(e.target)&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key)){e.stopImmediatePropagation();}else if(!['Tab','Enter',' '].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();}return;}if(m&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target?.isContentEditable&&!['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)&&canOpen()&&!document.querySelector('dialog[open]')){e.preventDefault();e.stopImmediatePropagation();open();}},true);
 dialog.addEventListener('keydown',e=>e.stopPropagation());dialog.addEventListener('keyup',e=>e.stopPropagation());
 window.withWorldBackAction=()=>{if(dialog.open){if(!questPanel.hidden)closeQuests();else dialog.close();return true;}return back?.()||false;};
 return {open,close:()=>dialog.close()};
}

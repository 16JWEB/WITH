import {mountLearningSummary} from './arcade-learning-summary.mjs?v=2-daily10';
import {mountAchievements} from './arcade-achievements.mjs?v=2-daily10';
import {dailyWindow,dailyProgress,DAILY_REWARD} from './daily-arcade-quest.mjs?v=2';
import {PLAY_BONUS_GAMES} from './game-play-bonus.js?v=2';
export function dailyHistory(results,{year,month,now=Date.now()}={}){
 const today=dailyWindow(now).date;
 year??=Number(today.slice(0,4));month??=Number(today.slice(5,7));
 if(!Number.isInteger(year)||year<1970||year>9998||!Number.isInteger(month)||month<1||month>12)throw Error('invalid month');
 const offset=9*3600000,start=Date.UTC(year,month-1,1)-offset,end=Date.UTC(year,month,1)-offset;
 const groups=new Map(),seen=new Set(),totals=Object.fromEntries(PLAY_BONUS_GAMES.map(g=>[g,0]));
 for(const r of results){
  if(r?.actor!=='player'||!PLAY_BONUS_GAMES.includes(r.game)||typeof r.id!=='string'||!r.id.startsWith('game-play-v1:'+r.game+':')||seen.has(r.id)||!Number.isSafeInteger(r.createdAt)||r.createdAt<0||r.createdAt>now)continue;
  seen.add(r.id);totals[r.game]++;
  if(r.createdAt>=start&&r.createdAt<end){const date=dailyWindow(r.createdAt).date;if(!groups.has(date))groups.set(date,[]);groups.get(date).push(r);}
 }
 const days=[];for(let t=start;t<end;t+=86400000){
  const date=dailyWindow(t+offset).date,p=dailyProgress(groups.get(date)||[],t+offset),completed=p.games.filter(g=>g.complete).length;
  days.push({date,completed,total:4,all:completed===4,future:date>today});
 }
 return {year,month,today,days,totals,completedDays:days.filter(d=>d.all).length};
}
export async function readDailyHistory(wallet,options={}){
 const r=await wallet.readGameResults();if(!r?.ok)throw Error('history unavailable');
 const history=dailyHistory(r.results,options);
 const counts=await Promise.all(PLAY_BONUS_GAMES.map(game=>wallet.readGamePlay(game)));
 if(counts.some(c=>!c?.ok))throw Error('completion totals unavailable');
 history.totals=Object.fromEntries(PLAY_BONUS_GAMES.map((game,i)=>[game,counts[i].count]));return history;
}
export function mountDailyHistory({host,wallet,profile,doc=host.ownerDocument,canAccess=()=>true}){
 const section=doc.createElement('section'),heading=doc.createElement('h3'),nav=doc.createElement('div'),prev=doc.createElement('button'),next=doc.createElement('button'),label=doc.createElement('strong'),grid=doc.createElement('div'),status=doc.createElement('p');
 heading.textContent='일일 퀘스트 달성 캘린더';prev.textContent='◀';next.textContent='▶';prev.type=next.type='button';prev.setAttribute('aria-label','이전 달');next.setAttribute('aria-label','다음 달');
 nav.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px';grid.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center';status.setAttribute('role','status');nav.append(prev,label,next);const rewards=doc.createElement('div'),rewardTitle=doc.createElement('strong'),rewardGrid=doc.createElement('div'),exp=doc.createElement('div'),coins=doc.createElement('div'),note=doc.createElement('small');rewardTitle.textContent='월간 총 획득 보상';rewards.style.cssText='margin-top:10px;padding:10px;border:1px solid #c8b8dd;border-radius:9px;background:#faf6ff;color:#382b50';rewardGrid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0';for(const el of [exp,coins])el.style.cssText='padding:8px;background:#e8def4;border-radius:7px;font-size:14px;font-weight:700;white-space:pre-line;text-align:center';rewardGrid.append(exp,coins);note.textContent='일일 퀘스트 지급 기록 기준 · EXP는 만렙 제한 적용 전 보상량';rewards.append(rewardTitle,rewardGrid,note);section.append(heading,nav,grid,rewards,status);host.append(section);
 let today=dailyWindow().date,year=Number(today.slice(0,4)),month=Number(today.slice(5,7)),revision=0;
 async function refresh(){const ticket=++revision;grid.replaceChildren();label.textContent=year+'년 '+month+'월';status.textContent='기록 확인 중…';exp.textContent='경험치\n확인 중…';coins.textContent='위드코인\n확인 중…';
 try{if(!canAccess())throw Error('denied');const h=await readDailyHistory(wallet,{year,month});if(ticket!==revision||!canAccess())return;
 for(const name of ['일','월','화','수','목','금','토']){const el=doc.createElement('small');el.textContent=name;grid.append(el);}
 for(let i=0;i<new Date(Date.UTC(year,month-1,1)).getUTCDay();i++)grid.append(doc.createElement('span'));
 for(const day of h.days){const el=doc.createElement('span');el.style.cssText='padding:5px 0;border-radius:5px;font-size:12px;border:1px solid #aaa5';el.textContent=Number(day.date.slice(-2))+(day.all?' ✓':day.completed?' ·'+day.completed:'');if(day.all){el.style.background='#dceacb';el.style.color='#375c35';}if(day.future)el.style.opacity='.4';el.title=day.date+' · '+day.completed+'/4';el.setAttribute('aria-label',el.title);grid.append(el);}
 const monthKey=String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0');
 try{const ids=profile?.read().eventIds;if(!Array.isArray(ids))throw Error('profile unavailable');const prefix='daily-arcade-v1:'+monthKey+'-';const count=new Set(ids.filter(id=>typeof id==='string'&&id.startsWith(prefix)&&/^\d{2}$/.test(id.slice(prefix.length).split(':')[0])&&PLAY_BONUS_GAMES.includes(id.slice(prefix.length).split(':')[1])&&id.slice(prefix.length).split(':').length===2)).size;exp.textContent='경험치\n'+(count*DAILY_REWARD).toLocaleString('ko-KR')+' EXP';}catch{exp.textContent='경험치\n확인 불가';}
 try{const c=await wallet.readDailyQuestCoins(monthKey);if(ticket!==revision||!canAccess())return;coins.textContent='위드코인\n'+(c.ok?c.coins.toLocaleString('ko-KR')+' 코인':'확인 불가');}catch{if(ticket!==revision||!canAccess())return;coins.textContent='위드코인\n확인 불가';}
 status.style.whiteSpace='pre-line';status.textContent='선택 월 전체 달성 '+h.completedDays+'일\n정상 완료 누적: '+Object.values(h.totals).reduce((a,b)=>a+b,0)+'회\n'+PLAY_BONUS_GAMES.map(g=>({'word-catch':'워드 캐치','word-alchemist':'워드 알케미스트','word-matching':'워드 매칭','drop-the-beat':'DROP THE BEAT'}[g])+': '+h.totals[g]+'회').join('\n');
 }catch{if(ticket===revision){status.textContent='학습 기록 확인 실패 · 다시 열어 주세요.';exp.textContent='경험치\n확인 불가';coins.textContent='위드코인\n확인 불가';}}}
 function shift(delta){const d=new Date(Date.UTC(year,month-1+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth()+1;void refresh();}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);return {refresh,dispose(){revision++;section.remove();}};
}

// Shared settings layout: preserve the existing form, save handlers and record modules.
function mountSettingsTabs(dialog,doc,entries){
 const oldStyle=dialog.getAttribute('style'),title=dialog.querySelector('#playerSettingsTitle'),level=dialog.querySelector('[data-profile-level]'),form=dialog.querySelector('form'),close=dialog.querySelector('[data-close]');
 if(!title||!level||!form||!close)throw Error('settings markup unavailable');
 const header=doc.createElement('header'),tabs=doc.createElement('div'),body=doc.createElement('div'),style=doc.createElement('style');
 header.className='ps-header';tabs.className='ps-tabs';body.className='ps-body';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','설정 메뉴');
 const closeStyle=close.getAttribute('style');close.textContent='×';close.setAttribute('aria-label','설정 닫기');close.classList.add('ps-close');
 header.append(title,close);
 dialog.style.cssText='width:min(460px,calc(100% - 24px));height:min(560px,calc(100% - 24px));max-width:calc(100% - 24px);max-height:calc(100% - 24px);margin:auto;overflow:hidden;padding:0;border:1px solid #aa96c7;border-radius:15px;background:#f3edf9;color:#382b50;box-sizing:border-box;touch-action:pan-y';
 style.textContent=`
 #playerSettings[open]{display:flex;flex-direction:column;min-height:0}
 #playerSettings .ps-header{position:static;display:flex;align-items:center;justify-content:space-between;flex:none;gap:8px;padding:8px 12px;background:#e8def4;border:0;border-bottom:1px solid #c8b8dd;color:#382b50}
 #playerSettings .ps-header h2{margin:0!important;font-size:19px;color:#382b50}
 #playerSettings .ps-close{width:38px!important;min-width:38px!important;height:36px!important;min-height:36px!important;padding:0!important;font-size:24px!important;line-height:1;background:#655487!important;color:white!important}
 #playerSettings .ps-tabs{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;flex:none;gap:4px;padding:6px 8px;background:#e8def4}
 #playerSettings .ps-tabs button{min-width:0;min-height:40px;padding:5px 2px;font-size:clamp(11px,3.5vw,14px);white-space:nowrap;border:1px solid #b5a2ce;border-radius:7px;background:#f6f0fb;color:#49385e;font-weight:700;touch-action:manipulation}
 #playerSettings .ps-tabs button[aria-selected=true]{background:#655487;color:#fff;border-color:#655487}
 #playerSettings .ps-body{flex:1 1 0;min-height:0;min-width:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:10px 12px 14px;color:#382b50}
 #playerSettings .ps-panel[hidden]{display:none!important}
 #playerSettings .ps-panel h3{margin:0 0 10px;font-size:16px;color:#382b50}
 #playerSettings .ps-panel p{margin:8px 0;line-height:1.5;color:#382b50}
 #playerSettings .ps-panel small{color:#5f5274}
 #playerSettings .ps-panel details{margin:6px 0;padding:9px;background:#faf6ff;border:1px solid #d5c8e5;border-radius:8px}
 #playerSettings .ps-panel summary{cursor:pointer;color:#382b50;font-weight:650;min-height:20px}
 #playerSettings .ps-panel button{min-height:36px;touch-action:manipulation}
 #playerSettings .ps-panel button[aria-pressed=true]{background:#655487;color:white}
 #playerSettings .ps-panel form{gap:10px!important}
 #playerSettings .ps-panel input[name=nickname]{background:white;color:#382b50;border:1px solid #aa96c7;border-radius:7px}
 #playerSettings .ps-panel [data-profile-level]{margin:0 0 12px;padding:10px;background:#e8def4;border-radius:8px;font-weight:700}
 #playerSettings button:focus-visible,#playerSettings summary:focus-visible{outline:2px solid #655487;outline-offset:2px}
 `;
 const all=[{key:'profile',label:'프로필'},...entries],panels=[],buttons=[];
 for(const [i,entry] of all.entries()){
  const panel=doc.createElement('div'),button=doc.createElement('button');
  panel.className='ps-panel';panel.id='ps-panel-'+entry.key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','ps-tab-'+entry.key);
  button.type='button';button.id='ps-tab-'+entry.key;button.textContent=entry.label;button.setAttribute('role','tab');button.setAttribute('aria-controls',panel.id);
  button.onclick=()=>select(i);button.addEventListener('keydown',e=>{const next=e.key==='ArrowRight'?(i+1)%all.length:e.key==='ArrowLeft'?(i+all.length-1)%all.length:e.key==='Home'?0:e.key==='End'?all.length-1:null;if(next!==null){e.preventDefault();select(next);buttons[next].focus();}});
  panels.push(panel);buttons.push(button);tabs.append(button);body.append(panel);
 }
 function select(i){for(let j=0;j<panels.length;j++){panels[j].hidden=j!==i;buttons[j].setAttribute('aria-selected',String(j===i));buttons[j].tabIndex=j===i?0:-1;}body.scrollTop=0;}
 panels[0].append(level,form);
 dialog.append(style,header,tabs,body);
 const views=entries.map((entry,i)=>entry.mount(panels[i+1]));
 select(0);
 return {reset:()=>select(0),refresh:()=>Promise.all(views.map(v=>v.refresh())),dispose(){views.forEach(v=>v.dispose());dialog.append(title,level,form);form.append(close);close.textContent='닫기';close.removeAttribute('aria-label');close.classList.remove('ps-close');if(closeStyle===null)close.removeAttribute('style');else close.setAttribute('style',closeStyle);if(oldStyle===null)dialog.removeAttribute('style');else dialog.setAttribute('style',oldStyle);style.remove();header.remove();tabs.remove();body.remove();}};
}

// Attach to the independently developed player settings dialog without replacing its form.
export function connectDailyHistorySettings({stage,wallet,profile,canAccess=()=>true}){
 const doc=stage.ownerDocument,win=doc.defaultView;
 let dialog=null,view=null,openObserver=null;
 function attach(){
  const next=stage.querySelector('#playerSettings');
  if(next===dialog)return;
  openObserver?.disconnect();view?.dispose();dialog=next;view=null;
  if(!dialog)return;
  const entries=[
   {key:'daily',label:'일일 퀘스트',mount:host=>mountDailyHistory({host,wallet,profile,doc,canAccess})},
   {key:'learning',label:'학습 기록',mount:host=>mountLearningSummary({host,wallet,doc,canAccess})}
  ];
  if(profile)entries.push({key:'achievements',label:'업적',mount:host=>mountAchievements({host,wallet,profile,doc,canAccess})});
  view=mountSettingsTabs(dialog,doc,entries);
  const onOpen=()=>{if(dialog?.open&&canAccess()){view.reset();void view.refresh();}};
  openObserver=new win.MutationObserver(onOpen);
  openObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
  onOpen();
 }
 const observer=new win.MutationObserver(attach);observer.observe(stage,{childList:true});attach();
 return {dispose(){observer.disconnect();openObserver?.disconnect();view?.dispose();}};
}

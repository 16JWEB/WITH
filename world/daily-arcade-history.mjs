import {mountLearningSummary} from './arcade-learning-summary.mjs';
import {mountAchievements} from './arcade-achievements.mjs';
import {dailyWindow,dailyProgress} from './daily-arcade-quest.mjs?v=1';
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
export function mountDailyHistory({host,wallet,doc=host.ownerDocument,canAccess=()=>true}){
 const section=doc.createElement('section'),heading=doc.createElement('h3'),nav=doc.createElement('div'),prev=doc.createElement('button'),next=doc.createElement('button'),label=doc.createElement('strong'),grid=doc.createElement('div'),status=doc.createElement('p');
 heading.textContent='일일 퀘스트 달성 캘린더';prev.textContent='◀';next.textContent='▶';prev.type=next.type='button';prev.setAttribute('aria-label','이전 달');next.setAttribute('aria-label','다음 달');
 nav.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px';grid.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center';status.setAttribute('role','status');nav.append(prev,label,next);section.append(heading,nav,grid,status);host.append(section);
 let today=dailyWindow().date,year=Number(today.slice(0,4)),month=Number(today.slice(5,7)),revision=0;
 async function refresh(){const ticket=++revision;grid.replaceChildren();label.textContent=year+'년 '+month+'월';status.textContent='기록 확인 중…';
 try{if(!canAccess())throw Error('denied');const h=await readDailyHistory(wallet,{year,month});if(ticket!==revision||!canAccess())return;
 for(const name of ['일','월','화','수','목','금','토']){const el=doc.createElement('small');el.textContent=name;grid.append(el);}
 for(let i=0;i<new Date(Date.UTC(year,month-1,1)).getUTCDay();i++)grid.append(doc.createElement('span'));
 for(const day of h.days){const el=doc.createElement('span');el.style.cssText='padding:5px 0;border-radius:5px;font-size:12px;border:1px solid #aaa5';el.textContent=Number(day.date.slice(-2))+(day.all?' ✓':day.completed?' ·'+day.completed:'');if(day.all){el.style.background='#dceacb';el.style.color='#375c35';}if(day.future)el.style.opacity='.4';el.title=day.date+' · '+day.completed+'/4';el.setAttribute('aria-label',el.title);grid.append(el);}
 status.style.whiteSpace='pre-line';status.textContent='이번 달 전체 달성 '+h.completedDays+'일\n정상 완료 누적: '+Object.values(h.totals).reduce((a,b)=>a+b,0)+'회\n'+PLAY_BONUS_GAMES.map(g=>({'word-catch':'워드 캐치','word-alchemist':'워드 알케미스트','word-matching':'워드 매칭','drop-the-beat':'DROP THE BEAT'}[g])+': '+h.totals[g]+'회').join('\n');
 }catch{if(ticket===revision)status.textContent='학습 기록 확인 실패 · 다시 열어 주세요.';}}
 function shift(delta){const d=new Date(Date.UTC(year,month-1+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth()+1;void refresh();}
 prev.onclick=()=>shift(-1);next.onclick=()=>shift(1);return {refresh,dispose(){revision++;section.remove();}};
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
   const views=[mountDailyHistory({host:dialog,wallet,doc,canAccess}),mountLearningSummary({host:dialog,wallet,doc,canAccess})];if(profile)views.push(mountAchievements({host:dialog,wallet,profile,doc,canAccess}));view={refresh:()=>Promise.all(views.map(v=>v.refresh())),dispose:()=>views.forEach(v=>v.dispose())};
   openObserver=new win.MutationObserver(()=>{if(dialog?.open&&canAccess())void view.refresh();});
   openObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
   if(dialog.open&&canAccess())void view.refresh();
  }
  const observer=new win.MutationObserver(attach);observer.observe(stage,{childList:true});attach();
  return {dispose(){observer.disconnect();openObserver?.disconnect();view?.dispose();}};
 }

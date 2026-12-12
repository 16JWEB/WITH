import {PLAY_BONUS_GAMES} from './game-play-bonus.js?v=2';
import {GROWTH_MODES,normalizeGamePerformance} from './arcade-growth-result.mjs?v=1';
import {dailyWindow} from './daily-arcade-quest.mjs?v=1';
const empty=()=>({sessions:0,correct:0,attempted:0,accuracy:null});
function add(row,p){row.sessions++;row.correct+=p.correct;row.attempted+=p.attempted;row.accuracy=Math.round(100*row.correct/row.attempted);}
export function learningSummary(results,{since=0,until=Number.MAX_SAFE_INTEGER}={}){
 const total=empty(),games=Object.fromEntries(PLAY_BONUS_GAMES.map(g=>[g,{...empty(),modes:Object.fromEntries(GROWTH_MODES.map(m=>[m,empty()]))}])),days=new Map(),seen=new Set();
 for(const r of results){
  if(r?.actor!=='player'||!PLAY_BONUS_GAMES.includes(r.game)||!GROWTH_MODES.includes(r.mode)||typeof r.id!=='string'||!r.id.startsWith('game-play-v1:'+r.game+':')||seen.has(r.id)||!Number.isSafeInteger(r.createdAt)||r.createdAt<since||r.createdAt>=until||r.createdAt<0)continue;
  const p=normalizeGamePerformance(r);if(!p)continue;seen.add(r.id);
  add(total,p);add(games[r.game],p);add(games[r.game].modes[r.mode],p);
  const date=dailyWindow(r.createdAt).date;if(!days.has(date))days.set(date,empty());add(days.get(date),p);
 }
 return {total,games,days:[...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,data])=>({date,...data}))};
}
export async function readLearningSummary(wallet,{period='all',now=Date.now()}={}){
 const today=dailyWindow(now);let since=0;
 if(period==='today')since=today.since;
 else if(period==='week')since=today.since-6*86400000;
 else if(period==='month')since=Date.UTC(Number(today.date.slice(0,4)),Number(today.date.slice(5,7))-1,1)-9*3600000;
 else if(period!=='all')throw Error('invalid period');
 const range={since:Math.max(0,since),until:now+1},r=await wallet.readGameResults(range);
 if(!r?.ok)throw Error('learning results unavailable');
 return learningSummary(r.results,range);
}
export function mountLearningSummary({host,wallet,canAccess=()=>true,doc=host.ownerDocument}){
 const section=doc.createElement('section'),title=doc.createElement('h3'),tabs=doc.createElement('div'),body=doc.createElement('div');title.textContent='통합 학습 기록';body.setAttribute('role','status');tabs.style.cssText='display:flex;flex-wrap:wrap;gap:4px';section.append(title,tabs,body);host.append(section);
 let period='all',revision=0;const buttons=[];
 const names={'word-catch':'워드 캐치','word-alchemist':'워드 알케미스트','word-matching':'워드 매칭','drop-the-beat':'DROP THE BEAT'};
 async function refresh(){const id=++revision;body.textContent='기록 확인 중…';for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===period));
  try{if(!canAccess())throw Error('denied');const s=await readLearningSummary(wallet,{period});if(id!==revision||!canAccess())return;body.replaceChildren();
   const row=(name,r)=>{const el=doc.createElement('p');el.style.cssText='white-space:pre-line;line-height:1.5;font-size:13px';el.textContent=name+' · '+r.sessions+'회\n정답 '+r.correct+'/'+r.attempted+' · 정확도 '+(r.accuracy===null?'—':r.accuracy+'%');return el;};
   body.append(row('전체',s.total));for(const game of PLAY_BONUS_GAMES){const details=doc.createElement('details'),summary=doc.createElement('summary');summary.textContent=names[game];details.append(summary,row('전체 난이도',s.games[game]));for(const mode of GROWTH_MODES)details.append(row(mode.toUpperCase(),s.games[game].modes[mode]));body.append(details);}
   const note=doc.createElement('small');note.textContent='정답·시도 횟수가 저장된 정상 완료 기록 기준';body.append(note);
  }catch{if(id===revision)body.textContent='학습 기록 확인 실패';}}
 for(const [key,label] of [['today','오늘'],['week','최근 7일'],['month','이번 달'],['all','전체']]){const b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{period=key;void refresh();};tabs.append(b);buttons.push([key,b]);}
 return {refresh,dispose(){revision++;section.remove();}};
}

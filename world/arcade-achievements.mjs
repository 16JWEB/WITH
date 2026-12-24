import {levelProgress} from './player-profile.mjs';
import {PLAY_BONUS_GAMES} from './game-play-bonus.js?v=2';
import {dailyWindow,dailyProgress} from './daily-arcade-quest.mjs?v=2';
import {learningSummary} from './arcade-learning-summary.mjs?v=2-daily10';
const names={'word-catch':'워드 캐치','word-alchemist':'워드 알케미스트','word-matching':'워드 매칭','drop-the-beat':'DROP THE BEAT'};
export function achievementProgress({profile,counts,results,now=Date.now()}){
 const level=levelProgress(profile.totalExp).level,summary=learningSummary(results,{until:now+1}),days=new Map();
 for(const r of results){if(!Number.isSafeInteger(r?.createdAt)||r.createdAt<0||r.createdAt>now)continue;const d=dailyWindow(r.createdAt);if(!days.has(d.date))days.set(d.date,{time:r.createdAt,results:[]});days.get(d.date).results.push(r);}
 const completedDays=[...days.values()].filter(d=>dailyProgress(d.results,d.time).games.every(g=>g.complete)).length;
 const rows=[];
 function add(group,prefix,title,value,targets){if(!Number.isSafeInteger(value)||value<0)throw Error('invalid achievement metric');for(const target of targets)rows.push({id:prefix+':'+target,group,title:title+' '+target,value,target,complete:value>=target});}
 add('성장','level','레벨',level,[5,10,20,30,50,75,99]);
 for(const game of PLAY_BONUS_GAMES)add('게임별 숙련',game,names[game]+' 완료',counts[game],[10,50,100,500]);
 add('꾸준한 학습','daily','일일 퀘스트 전체 달성일',completedDays,[1,7,30,100]);
 add('지식의 달인','correct','누적 정답',summary.total.correct,[100,1000,10000]);
 return rows;
}
export async function readAchievements({wallet,profile,now=Date.now()}){
 const [r,...counts]=await Promise.all([wallet.readGameResults({since:0,until:now+1}),...PLAY_BONUS_GAMES.map(g=>wallet.readGamePlay(g))]);
 if(!r?.ok||counts.some(c=>!c?.ok))throw Error('achievement records unavailable');
 return achievementProgress({profile:profile.read(),counts:Object.fromEntries(PLAY_BONUS_GAMES.map((g,i)=>[g,counts[i].count])),results:r.results,now});
}
export function mountAchievements({host,wallet,profile,canAccess=()=>true,doc=host.ownerDocument}){
 const section=doc.createElement('section'),title=doc.createElement('h3'),body=doc.createElement('div');title.textContent='업적';body.setAttribute('role','status');section.append(title,body);host.append(section);let revision=0;
 async function refresh(){const id=++revision;body.textContent='업적 확인 중…';try{if(!canAccess())throw Error('denied');const rows=await readAchievements({wallet,profile});if(id!==revision||!canAccess())return;body.replaceChildren();const count=doc.createElement('p');count.textContent='달성 '+rows.filter(r=>r.complete).length+'/'+rows.length;body.append(count);
 for(const group of new Set(rows.map(r=>r.group))){const details=doc.createElement('details'),heading=doc.createElement('summary'),items=rows.filter(r=>r.group===group);heading.textContent=group+' '+items.filter(r=>r.complete).length+'/'+items.length;details.append(heading);
 for(const r of items){const row=doc.createElement('p'),bar=doc.createElement('progress');row.style.cssText='font-size:13px;line-height:1.5';row.textContent=(r.complete?'✓ ':'')+r.title+' · '+Math.min(r.value,r.target)+'/'+r.target;bar.max=r.target;bar.value=Math.min(r.value,r.target);bar.style.cssText='display:block;width:100%;height:8px;accent-color:#9ab969';bar.setAttribute('aria-label',r.title);row.append(bar);details.append(row);}body.append(details);}
 }catch{if(id===revision)body.textContent='업적 기록 확인 실패';}}
 return {refresh,dispose(){revision++;section.remove();}};
}

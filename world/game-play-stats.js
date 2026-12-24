import {createDailyArcadeRewards,DAILY_TARGET} from './daily-arcade-quest.mjs?v=2';
import {createPlayerProfileStore} from './player-profile.mjs';
import {createArcadeExperience} from './arcade-experience.mjs?v=1';
import {playBonusAmount} from './game-play-bonus.js?v=2';
function bonusLabel(completed,game){const fmt=n=>n.toLocaleString('ko-KR');const received=Math.floor(completed/10),amount=playBonusAmount(game);return '10회 보너스 진행 '+(completed%10)+'/10 · 다음 보너스 +'+amount+' 위드코인 (정상 완료 '+fmt(completed)+'회)\n보너스 수령 '+fmt(received)+'회'+(game==='drop-the-beat'?'':' · 누적 보너스 '+fmt(received*amount)+'코인');}
/* Per-game foreground play statistics. Separate public and test data. */
export function createPlayStats({game,publicRelease=false,menu,wallet=null,anchor=null,doc=document,win=window,now=()=>performance.now(),getStorage=()=>win.localStorage}){
 const key='WITH.game-play.v1.'+(publicRelease?'world':'admin')+'.'+game;
 const panel=doc.createElement('p');panel.setAttribute('role','status');panel.style.cssText='margin:5px 0 8px;padding:7px 10px;border:1px solid currentColor;border-radius:9px;text-align:center;font-size:12px;line-height:1.4;font-weight:600;opacity:.9';
 if(anchor)anchor.after(panel);else menu.prepend(panel);
 let active=false,running=false,since=null,timer=null,unavailable=false,completed=null,lastExp=0,expError=false;
 const experience=createArcadeExperience({storage:getStorage,admin:!publicRelease,locks:win.navigator?.locks});
 const daily=createDailyArcadeRewards({wallet,profile:createPlayerProfileStore({storage:getStorage,admin:!publicRelease}),locks:win.navigator?.locks});
 const dailyPanel=doc.createElement('p');dailyPanel.setAttribute('role','status');dailyPanel.style.cssText='margin:4px 0;text-align:center;font-size:12px;white-space:pre-line';panel.after(dailyPanel);
 let dailyPending=null;
 async function refreshDaily(){if(dailyPending)return dailyPending;dailyPending=(async()=>{try{const result=await daily.settle();const entry=result.games.find(g=>g.game===game);if(entry)dailyPanel.textContent='일일 퀘스트 '+Math.min(entry.count,DAILY_TARGET)+'/'+DAILY_TARGET+' · '+(entry.complete?'완료 · 200 EXP / 200 코인 지급':'NORMAL 이상 · 정확도 '+result.minAccuracyPercent+'% 이상');}catch{dailyPanel.textContent='일일 퀘스트 저장 확인 필요 · 다시 시도합니다';}finally{dailyPending=null;}})();return dailyPending;}
 const bonus=doc.createElement('span');bonus.style.cssText='display:block;font-size:12px;margin:3px 0;text-align:center;font-weight:600;white-space:pre-line';bonus.textContent='정상 완료 10회마다 +'+playBonusAmount(game)+' 위드코인';panel.after(bonus);
 function paintBonus(){bonus.textContent=completed===null?'정상 완료 10회마다 +'+playBonusAmount(game)+' 위드코인':bonusLabel(completed,game);}
 async function refreshBonus(){try{const r=await wallet?.readGamePlay?.(game);if(r?.ok){completed=Math.max(completed??0,r.count);paintBonus();}}catch{}}
 async function complete(id,mode=null,performance=null){const r=await wallet?.settleGamePlay?.(game,id,mode,performance);if(!r?.ok)throw Error('play bonus storage');completed=Math.max(completed??0,r.count);paintBonus();lastExp=0;expError=false;try{if(r.growth)lastExp=await experience.award(r.growth);}catch{expError=true;throw Error('experience storage');}if(dailyPending)await dailyPending;await refreshDaily();return r.amount;}
 function read(){const raw=getStorage().getItem(key);if(raw===null)return {count:0,ms:0};const x=JSON.parse(raw);if(!Number.isSafeInteger(x.count)||x.count<0||!Number.isFinite(x.ms)||x.ms<0)throw Error('invalid play stats');return x;}
 function paint(){try{const x=read(),sec=Math.floor(x.ms/1000);panel.textContent='누적 플레이 '+x.count.toLocaleString('ko-KR')+'회 · '+Math.floor(sec/60).toLocaleString('ko-KR')+'분 '+String(sec%60).padStart(2,'0')+'초'+(unavailable?' · 일부 기록 저장 실패':'');}catch{panel.textContent='누적 플레이 기록을 불러올 수 없습니다.';}}
 function add(count,ms){try{const x=read();getStorage().setItem(key,JSON.stringify({count:x.count+count,ms:x.ms+ms}));}catch{unavailable=true;}paint();}
 function flush(){if(since===null)return;const t=now(),ms=Math.max(0,t-since);since=null;if(ms>0)add(0,ms);}
 function resume(){if(active&&running&&!doc.hidden&&since===null)since=now();}
 function setRunning(v){v=!!v;if(running===v)return;flush();running=v;resume();}
 function start(initial=true){if(active)return;active=true;running=!!initial;add(1,0);resume();timer=win.setInterval(()=>{flush();resume();},5000);}
 function stop(){flush();active=false;running=false;void refreshBonus();if(timer!==null){win.clearInterval(timer);timer=null;}paint();}
 doc.addEventListener('visibilitychange',()=>{flush();resume();if(!doc.hidden){void refreshBonus();void refreshDaily();}});
 win.addEventListener('pagehide',flush);
 win.addEventListener('pageshow',()=>{paint();resume();void refreshBonus();void refreshDaily();});
 win.addEventListener('storage',e=>{if(e.key===key||e.key===null)paint();});
 paint();void refreshBonus();void refreshDaily();return {start,stop,setRunning,complete,get lastExp(){return lastExp;},get expError(){return expError;},refresh(){paint();void refreshBonus();void refreshDaily();}};
}

import {PLAY_BONUS_GAMES} from './game-play-bonus.js?v=2';
import {GROWTH_MODES,normalizeGamePerformance,DAILY_MIN_ACCURACY_PERCENT,meetsDailyAccuracy} from './arcade-growth-result.mjs?v=2';
export const DAILY_TARGET=3, DAILY_REWARD=200;
export function dailyWindow(now=Date.now()){
 if(!Number.isSafeInteger(now)||now<0)throw Error('invalid date');
 const offset=9*3600000, day=86400000;
 const since=Math.floor((now+offset)/day)*day-offset;
 return {since,until:since+day,date:new Date(since+offset).toISOString().slice(0,10)};
}
export function dailyProgress(results,now=Date.now()){
 const window=dailyWindow(now),seen=new Set(),counts=Object.fromEntries(PLAY_BONUS_GAMES.map(g=>[g,0]));
 for(const r of results){
  if(r?.actor!=='player'||!PLAY_BONUS_GAMES.includes(r.game)||!GROWTH_MODES.includes(r.mode)||!Number.isSafeInteger(r.createdAt)||r.createdAt<window.since||r.createdAt>=window.until||typeof r.id!=='string'||!r.id.startsWith('game-play-v1:'+r.game+':')||seen.has(r.id))continue;
  const p=normalizeGamePerformance(r);if(!meetsDailyAccuracy(p))continue;
  seen.add(r.id);counts[r.game]++;
 }
 return {...window,minAccuracyPercent:DAILY_MIN_ACCURACY_PERCENT,games:PLAY_BONUS_GAMES.map(game=>({game,count:counts[game],complete:counts[game]>=DAILY_TARGET,rewardId:'daily-arcade-v1:'+window.date+':'+game}))};
}

 // The wallet and profile use independent idempotent receipts. Retry after a partial failure.
 export function createDailyArcadeRewards({wallet,profile,locks=globalThis.navigator?.locks,clock=Date.now}){
  async function settle(now=clock()){
   const window=dailyWindow(now);
   const response=await wallet.readGameResults({since:Math.max(0,window.since),until:window.until});
   if(!response?.ok)throw Error('daily result storage');
   const progress=dailyProgress(response.results,now),rewards=[];
   for(const game of progress.games.filter(g=>g.complete)){
    const coin=await wallet.earn({source:'quest',id:game.rewardId,amount:DAILY_REWARD});
    if(!coin?.ok)throw Error('daily coin storage');
    const apply=()=>profile.award({id:game.rewardId,amount:DAILY_REWARD,actor:'player'});
    const exp=await (locks?.request?locks.request(profile.key,apply):Promise.resolve().then(apply));
    rewards.push({game:game.game,coins:coin.duplicate?0:DAILY_REWARD,exp:exp.awarded});
   }
   return {...progress,rewards};
  }
  return {settle};
 }

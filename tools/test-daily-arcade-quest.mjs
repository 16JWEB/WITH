import assert from 'node:assert/strict';
import {dailyWindow,dailyProgress,createDailyArcadeRewards} from '../world/daily-arcade-quest.mjs';
import {learningSummary} from '../world/arcade-learning-summary.mjs';
import {achievementProgress} from '../world/arcade-achievements.mjs';
import {createPlayerProfileStore} from '../world/player-profile.mjs';
const now=Date.parse('2026-12-12T14:59:59Z'),game='word-catch';
const record=(i,correct=5,attempted=10,createdAt=now)=>({id:'game-play-v1:'+game+':'+i,game,mode:'normal',actor:'player',correct,attempted,createdAt});
const rows=[record(1,1,10),record(2),record(3),record(3),record(4,99,1000)];
const otherGames=['word-catch','word-alchemist','word-matching','drop-the-beat'];
for(const game of otherGames)for(const mode of ['normal','hard','hell']){
 const qualifying=(correct,attempted)=>({...record(1,correct,attempted),game,mode,id:'game-play-v1:'+game+':boundary'});
 for(const [correct,attempted,count] of [[9,100,0],[99,1000,0],[10,100,1],[1,10,1],[50,100,1]]){const p=dailyProgress([qualifying(correct,attempted)],now);assert.equal(p.minAccuracyPercent,10);assert.equal(p.games.find(x=>x.game===game).count,count);}
 const q=qualifying(1,10);assert.equal(dailyProgress([{...q,mode:'practice'},{...q,actor:'clone'},{...q,createdAt:now+1000}],now).games.find(x=>x.game===game).count,0);
}
assert.equal(dailyWindow(now).date,'2026-12-12');
assert.equal(dailyWindow(now+1000).date,'2026-12-13');
assert.equal(dailyProgress(rows,now).games.find(x=>x.game===game).count,3);
assert.equal(dailyProgress(rows,now+1000).games.find(x=>x.game===game).count,0);
const data=new Map(),coins=new Set();
const profile=createPlayerProfileStore({storage:()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)})});
const wallet={readGameResults:async()=>({ok:true,results:rows}),earn:async({id})=>{const duplicate=coins.has(id);coins.add(id);return {ok:true,duplicate};}};
const service=createDailyArcadeRewards({wallet,profile,clock:()=>now,locks:null});
const first=await service.settle(),second=await service.settle();
assert.equal(first.rewards[0].coins,200);assert.equal(first.rewards[0].exp,200);
assert.equal(second.rewards[0].coins,0);assert.equal(second.rewards[0].exp,0);
assert.equal(profile.read().totalExp,200);
const summary=learningSummary(rows);assert.equal(summary.total.sessions,4);assert.equal(summary.total.correct,110);
assert.equal(achievementProgress({profile:profile.read(),counts:{'word-catch':3,'word-alchemist':0,'word-matching':0,'drop-the-beat':0},results:rows,now}).length,30);
console.log('daily arcade regression passed');

// Pure continuous rhythm clock. Practice mode never uses this engine.
(function(root){
 'use strict';
 const speeds=Object.freeze({normal:1,hard:1.5,hell:2});
 function create({mode,letters,gaps,beatMs,lastBeats,lead=1200}){
  const rate=speeds[mode];if(!rate||letters.length!==gaps.length||!letters.length)throw new Error('Invalid rhythm chart');
  const times=Object.freeze(gaps.map(x=>x/rate)),windowMs=beatMs*.40/rate,perfectMs=windowMs*.45,finishAt=times.at(-1)+Math.max(windowMs,lastBeats*beatMs/rate);
  let state,base,anchor,marks,hits,misses,wrong,combo,best,feverHits,perfect,good,learning;
  function reset(){state='idle';base=-lead;anchor=0;marks=Array(letters.length).fill('pending');hits=misses=wrong=combo=best=feverHits=perfect=good=0;learning=Array.from(letters,key=>({key,kind:'pending',wrong:0}));}
  function elapsed(now){return state==='running'?base+Math.max(0,now-anchor):base;}
  function start(now){reset();anchor=now;state='running';}
  function advance(now){
   if(state!=='running')return;
   const t=elapsed(now);
   for(let i=0;i<marks.length;i++)if(marks[i]==='pending'&&t>times[i]+windowMs){marks[i]='miss';learning[i].kind='miss';misses++;combo=0;}
   if(t>=finishAt){base=finishAt;state='finished';}
  }
  function active(now){const t=elapsed(now);return marks.findIndex((m,i)=>m==='pending'&&Math.abs(t-times[i])<=windowMs);}
  function press(key,now){
   if(state!=='running')return {type:'ignored'};
   advance(now);if(state!=='running')return {type:'ignored'};
   const i=active(now);
   if(i<0||letters[i]!==key){wrong++;if(i>=0)learning[i].wrong++;combo=0;return {type:'wrong',index:i};}
   const errorMs=elapsed(now)-times[i],judgment=Math.abs(errorMs)<=perfectMs?'perfect':'good';if(judgment==='perfect')perfect++;else good++;learning[i].kind=judgment;learning[i].errorMs=errorMs;marks[i]='hit';hits++;combo++;best=Math.max(best,combo);if(combo>=5&&combo%5<3)feverHits++;return {type:'hit',index:i,judgment,errorMs};
  }
  function pause(now){advance(now);if(state!=='running')return false;base=elapsed(now);state='paused';return true;}
  function resume(now){if(state!=='paused')return false;anchor=now;state='running';return true;}
  function stats(){const resolved=hits+misses;return {hits,misses,wrong,combo,best,feverHits,perfect,good,resolved,accuracy:resolved+wrong?Math.round(100*hits/(resolved+wrong)):null};}
  function snapshot(now){return {state,time:elapsed(now),active:active(now),next:marks.indexOf('pending'),marks:marks.slice(),...stats()};}
  reset();return {rate,times,windowMs,perfectMs,finishAt,reset,start,advance,press,pause,resume,elapsed,snapshot,stats,learning:()=>learning.map(r=>({...r})),get state(){return state;}};
 }
 function achievement(s,count=26){if(!s||s.hits!==count||s.misses!==0||s.wrong!==0||s.best!==count)return null;return s.perfect===count?'all-perfect':'full-combo';}
 function feverNext(s,count=26){return s.state==='running'&&s.resolved<count&&s.combo+1>=5&&(s.combo+1)%5<3;}
 root.WithAbcRhythm=Object.freeze({create,speeds,achievement,feverNext});
})(typeof window!=='undefined'?window:this);

// Opt-in admin diagnostics. All timings are observed browser CPU/wall time, not GPU timings.
export function createFormationMeter({capacity=120,interval=500}={}){
 const samples=[];let last=null,lastReport=-Infinity;
 const quantile=(a,p)=>{const sorted=a.slice().sort((x,y)=>x-y);return sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]??0;};
 return {reset(){samples.length=0;last=null;lastReport=-Infinity;},record(now,cloneMs,renderMs){
 if(![now,cloneMs,renderMs].every(Number.isFinite)||cloneMs<0||renderMs<0)return;
 const dt=last===null?0:now-last;last=now;if(dt<=0||dt>1000){samples.length=0;return;}
 samples.push({dt,cloneMs,renderMs});if(samples.length>capacity)samples.shift();
 },report(now,force=false){if(!force&&now-lastReport<interval)return null;lastReport=now;if(!samples.length)return null;
 const avg=k=>samples.reduce((a,s)=>a+s[k],0)/samples.length;
 return {frames:samples.length,fps:1000/avg('dt'),frameP95:quantile(samples.map(s=>s.dt),.95),cloneMs:avg('cloneMs'),renderMs:avg('renderMs')};}
 };
}

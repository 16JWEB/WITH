// A08e2: authored cyclic semantic marker correspondence; no inferred contact.
export function createPhaseMap(duration,markers){
 if(!Number.isFinite(duration)||duration<=0||!Array.isArray(markers)||markers.length<2||markers[0]?.time!==0)throw Error("invalid cycle");
 const seen=new Set();let prev=-1;
 const a=markers.map(x=>{if(!x||typeof x.id!=="string"||!x.id.trim()||seen.has(x.id)||!Number.isFinite(x.time)||x.time<=prev||x.time>=duration)throw Error("invalid marker");seen.add(x.id);prev=x.time;return {...x};});
 const wrap=t=>{if(!Number.isFinite(t))throw Error("invalid clock");return ((t%duration)+duration)%duration;};
 function locate(t){const local=wrap(t);let i=a.length-1;while(a[i].time>local)i--;const end=a[i+1]?.time??duration;return {id:a[i].id,next:a[(i+1)%a.length].id,fraction:(local-a[i].time)/(end-a[i].time),local};}
 function resolve(p){const i=a.findIndex(x=>x.id===p.id);if(i<0||a[(i+1)%a.length].id!==p.next||!Number.isFinite(p.fraction)||p.fraction<0||p.fraction>=1)throw Error("incompatible phase");return a[i].time+p.fraction*((a[i+1]?.time??duration)-a[i].time);}
 return {duration,locate,resolve,ids:a.map(x=>x.id)};
}
export function synchronizePhase(source,target,time){
 if(source.ids.length!==target.ids.length||source.ids.some((id,i)=>id!==target.ids[i]))throw Error("incompatible marker order");
 const phase=source.locate(time);return {phase,targetTime:target.resolve(phase),sourceTime:phase.local,contactVerified:false,velocityVerified:false};
}

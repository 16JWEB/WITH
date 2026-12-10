// A08b: deterministic pose state graph and interruption from current sampled pose.
export function createMotionStateMachine({states,edges,initial,transition,startTime=0}={}){
 const validId=x=>typeof x==="string"&&x.trim().length>0;
 if(!Array.isArray(states)||!states.length||!Array.isArray(edges)||!Number.isFinite(startTime)||!transition||typeof transition.build!=="function")throw Error("invalid state machine");
 const map=new Map(),links=new Map();
 for(const s of states){
  if(!s||!validId(s.id)||map.has(s.id)||!s.endpoint)throw Error("invalid state");
  const endpoint=transition.build(s.endpoint,s.endpoint,{duration:1}).sample(0);
  map.set(s.id,{pose:endpoint.pose,root:endpoint.root});
 }
 if(!map.has(initial))throw Error("unknown initial state");
 for(const e of edges){
  if(!e||!map.has(e.from)||!map.has(e.to)||e.from===e.to||!Number.isFinite(e.duration)||e.duration<=0||e.interruptible!==undefined&&typeof e.interruptible!=="boolean"||!["linear","smooth","quintic"].includes(e.curve??"quintic"))throw Error("invalid state edge");
  if(!links.has(e.from))links.set(e.from,new Map());
  if(links.get(e.from).has(e.to))throw Error("duplicate edge");
  links.get(e.from).set(e.to,{duration:e.duration,curve:e.curve??"quintic",interruptible:e.interruptible??true});
 }
 let clock=startTime,settled=initial,active=null,revision=0;
 const clone=f=>({pose:Object.fromEntries(Object.entries(f.pose).map(([j,q])=>[j,[...q]])),root:[...f.root]});
 function checkTime(now){if(!Number.isFinite(now)||now<clock)throw Error("nonmonotonic state time");}
 function advance(now){
  checkTime(now);clock=now;
  if(active&&now>=active.end-8*Number.EPSILON*Math.max(Math.abs(now),Math.abs(active.end),active.duration)){
   settled=active.to;active=null;
  }
 }
 function snapshot(){
  const f=active?active.plan.sample(Math.max(0,Math.min(active.duration,clock-active.start))):map.get(settled);
  return {...clone(f),time:clock,state:active?active.to:settled,settledState:settled,phase:active?"transitioning":"settled",from:active?.from??null,to:active?.to??null,progress:active?Math.max(0,Math.min(1,(clock-active.start)/active.duration)):1,revision,contactVerified:false,angularVelocityContinuous:false};
 }
 function tick(now){advance(now);return snapshot();}
 function request(to,now){
  checkTime(now);if(!map.has(to))throw Error("unknown requested state");
  advance(now);const current=active?.to??settled;
  if(to===current)return {accepted:false,reason:"already-target",...snapshot()};
  if(active&&!active.interruptible)return {accepted:false,reason:"transition-locked",...snapshot()};
  const e=links.get(current)?.get(to);
  if(!e)return {accepted:false,reason:"edge-not-allowed",...snapshot()};
  const start=snapshot(),interrupted=!!active,end=now+e.duration;
  if(!Number.isFinite(end)||end<=now)throw Error("unrepresentable transition end");
  const plan=transition.build({pose:start.pose,root:start.root},map.get(to),{duration:e.duration,curve:e.curve});
  active={from:current,to,start:now,end,duration:e.duration,interruptible:e.interruptible,plan};revision++;
  return {accepted:true,reason:interrupted?"interrupted":"started",...snapshot()};
 }
 return {tick,request,state:snapshot};
}

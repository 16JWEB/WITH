// A08e3: phase-matched moving cyclic crossfade with accumulated translation and conservative evidence.
export function createCyclicCrossfade({source,target,sourcePhase,targetPhase,synchronize,interp,curve,regions=[],contactEvidence}){
 if(source.duration!==sourcePhase.duration||target.duration!==targetPhase.duration||!Array.isArray(regions)||new Set(regions).size!==regions.length)throw Error("invalid cyclic inputs");
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,t)=>a.map(x=>x*t);
 function read(s,time){
  const f=s.sample(time);
  if(!f.root||f.root.kind==="missing"||!Array.isArray(f.root.value)||f.root.value.length!==3||!f.root.value.every(Number.isFinite))throw Error("missing cyclic root");
  return f;
 }
 const displacement=s=>sub(read(s,s.duration).root.value,read(s,0).root.value);
 const sd=displacement(source),td=displacement(target);
 function sampleCycle(s,delta,time,local){
  const f=read(s,local),cycle=Math.floor(time/s.duration);
  return {frame:f,root:add(f.root.value,scale(delta,cycle))};
 }
 function build({startTime=0,duration=.25,sourceRate=1,missingPolicy="reject"}={}){
  if(!Number.isFinite(startTime)||!Number.isFinite(duration)||duration<=0||!Number.isFinite(sourceRate)||sourceRate<=0||!["reject","preserve-missing"].includes(missingPolicy))throw Error("invalid crossfade");
  function clocks(elapsed){
   const a=startTime+elapsed*sourceRate,phase=synchronize(sourcePhase,targetPhase,a),b=Math.floor(a/source.duration)*target.duration+phase.targetTime;
   return {a,b,sourceLocal:phase.sourceTime,targetLocal:phase.targetTime,phase:phase.phase};
  }
  const c0=clocks(0),a0=sampleCycle(source,sd,c0.a,c0.sourceLocal),b0=sampleCycle(target,td,c0.b,c0.targetLocal),offset=sub(a0.root,b0.root);
  function sample(elapsed){
   const eps=8*Number.EPSILON*duration;
   if(!Number.isFinite(elapsed)||elapsed< -eps||elapsed>duration+eps)throw Error("outside crossfade");
   elapsed=Math.max(0,Math.min(duration,elapsed));
   const t=elapsed/duration,w=curve(t),c=clocks(elapsed),a=sampleCycle(source,sd,c.a,c.sourceLocal),b=sampleCycle(target,td,c.b,c.targetLocal),pose=Object.create(null),missingJoints=[];
   const joints=new Set([...Object.keys(a.frame.joints),...Object.keys(b.frame.joints)]);
   for(const j of joints){
    const x=a.frame.joints[j],y=b.frame.joints[j],ok=v=>v&&v.kind!=="missing"&&Array.isArray(v.value)&&v.value.length===4;
    if(t===0&&ok(x))pose[j]=[...x.value];
    else if(t===1&&ok(y))pose[j]=[...y.value];
    else if(t>0&&t<1&&ok(x)&&ok(y))pose[j]=interp.slerp(x.value,y.value,w);
    else {missingJoints.push(j);if(missingPolicy==="reject")throw Error("missing cyclic joint "+j);}
   }
   const labels=f=>Object.fromEntries(regions.map(k=>[k,f.contacts?.[k]?.kind==="missing"?"missing":f.contacts?.[k]?.value??"missing"]));
   const contacts=contactEvidence(regions,t,labels(a.frame),labels(b.frame));
   return {pose,root:interp.lerp(a.root,add(b.root,offset),w),elapsed,weight:w,sourceTime:c.a,targetTime:c.b,sourceLocal:c.sourceLocal,targetLocal:c.targetLocal,phase:c.phase,contacts:contacts.contacts,evidence:contacts.evidence,missingJoints,complete:t===1,targetRootOffset:[...offset],contactVerified:false,velocityVerified:false,meshVerified:false};
  }
  return {sample,duration,targetRootOffset:[...offset]};
 }
 return {build};
}

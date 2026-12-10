// A06c: bounded missing-channel repair and time-aware diagnostics; never overwrite known samples.
export function continuityMath(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,k)=>a.map(v=>v*k),len=v=>Math.hypot(...v);
 const unit=q=>{if(!finite(q,4))throw Error("invalid rotation");const n=len(q);if(!Number.isFinite(n)||n<1e-12)throw Error("invalid norm");return scale(q,1/n);};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 function rotationVector(a,b){
  a=unit(a);b=unit(b);let q=unit(mul(b,[-a[0],-a[1],-a[2],a[3]]));
  const ambiguous=Math.abs(q[3])<1e-10;
  if(ambiguous){if(q.slice(0,3).find(x=>Math.abs(x)>1e-12)<0)q=scale(q,-1);}
  else if(q[3]<0)q=scale(q,-1);
  const xyz=q.slice(0,3),n=len(xyz),angle=2*Math.atan2(n,Math.max(0,q[3]));
  return {vector:n<1e-12?[0,0,0]:scale(xyz,angle/n),angle,ambiguous};
 }
 function velocity(a,b,dt,type){
  if(!Number.isFinite(dt)||dt<=0||!["root","rotation"].includes(type))throw Error("invalid interval");
  if(type==="root"){
   if(!finite(a,3)||!finite(b,3))throw Error("invalid root");
   const vector=scale(sub(b,a),1/dt);return {vector,speed:len(vector),ambiguous:false};
  }
  const r=rotationVector(a,b),vector=scale(r.vector,1/dt);return {vector,speed:len(vector),ambiguous:r.ambiguous};
 }
 return {rotationVector,velocity,sub,scale,len};
}
export function repairMotionTrack(times,samples,type,math,interp,{sourceId,maxSpan=.15,maxStep=.075,maxSpeed,requireSameSource=true,barriers=[]}={}){
 if(!Array.isArray(times)||!Array.isArray(samples)||!times.length||times.length!==samples.length||times.some((t,i)=>!Number.isFinite(t)||i&&t<=times[i-1])||!["root","rotation"].includes(type)||typeof sourceId!=="string"||!sourceId.trim()||![maxSpan,maxStep,maxSpeed].every(v=>Number.isFinite(v)&&v>0)||typeof requireSameSource!=="boolean"||!Array.isArray(barriers)||!barriers.every(Number.isFinite))throw Error("invalid repair track");
 const out=samples.map(s=>({...s,value:Array.isArray(s.value)?[...s.value]:s.value})),gaps=[];
 for(let i=0;i<samples.length;){
  if(samples[i].kind!=="missing"){i++;continue;}
  const first=i;while(i<samples.length&&samples[i].kind==="missing")i++;
  const left=first-1,right=i,end=i-1;let reason=null;
  if(left<0||right>=samples.length)reason="unbounded";
  else{
   const span=times[right]-times[left],a=samples[left],b=samples[right];
   if(span>maxSpan+1e-12)reason="span";
   else if(times.slice(left+1,right+1).some((t,k)=>t-times[left+k]>maxStep+1e-12))reason="sample-gap";
   else if(barriers.some(t=>t>times[left]&&t<=times[right]))reason="boundary";
   else if(requireSameSource&&a.sourceId!==b.sourceId)reason="source-change";
   else{
    const v=math.velocity(a.value,b.value,span,type);
    if(v.ambiguous)reason="half-turn";
    else if(v.speed>maxSpeed)reason="speed";
    else for(let k=first;k<=end;k++){
     const t=(times[k]-times[left])/span,value=type==="rotation"?interp.slerp(a.value,b.value,t):interp.lerp(a.value,b.value,t);
     out[k]={value,kind:"inferred",confidence:null,sourceId};
    }
   }
  }
  gaps.push({first,last:end,left:left>=0?left:null,right:right<samples.length?right:null,repaired:reason===null,reason});
 }
 return {samples:out,gaps,repairedCount:gaps.reduce((s,g)=>s+(g.repaired?g.last-g.first+1:0),0)};
}
export function createMotionContinuity(schema,math,interp){
 function process(input,{sourceId="with-continuity-v1",maxSpan=.15,maxStep=.075,maxRootSpeed=5,maxJointSpeedDeg=720,maxRootAcceleration=60,maxJointAccelerationDeg=12000,jointSpeedDeg={},barriers=[],requireSameSource=true,repair=true}={}){
  const {clip}=schema.normalizeClip(input),frames=clip.frames,times=frames.map(f=>f.time),ids=Object.keys(frames[0].joints),D=Math.PI/180;
  if(typeof sourceId!=="string"||!sourceId.trim()||clip.sources.some(s=>s.id===sourceId)||![maxSpan,maxStep,maxRootSpeed,maxJointSpeedDeg,maxRootAcceleration,maxJointAccelerationDeg].every(v=>Number.isFinite(v)&&v>0)||!jointSpeedDeg||typeof jointSpeedDeg!=="object"||Array.isArray(jointSpeedDeg)||Object.entries(jointSpeedDeg).some(([k,v])=>!ids.includes(k)||!Number.isFinite(v)||v<=0)||!Array.isArray(barriers)||!barriers.every(v=>Number.isFinite(v)&&v>=0&&v<=times.at(-1))||typeof requireSameSource!=="boolean"||typeof repair!=="boolean")throw Error("invalid continuity settings");
  const output=frames.map(f=>({...f,joints:{...f.joints}})),gaps=[],warnings=[];let repairedCount=0;
  const run=(id,type,samples,maxSpeed,maxAcceleration)=>{
   const boundary=(a,b)=>barriers.some(t=>t>a&&t<=b);
   const diagnose=(values,stage)=>{
    let prev=null;
    for(let i=1;i<values.length;i++){
     const dt=times[i]-times[i-1],a=values[i-1],b=values[i];
     if(a.kind==="missing"||b.kind==="missing"||dt>maxStep+1e-12||boundary(times[i-1],times[i])){prev=null;continue;}
     const v=math.velocity(a.value,b.value,dt,type),center=(times[i]+times[i-1])/2;
     if(v.speed>maxSpeed||v.ambiguous)warnings.push({stage,channel:id,index:i,time:times[i],kind:v.ambiguous?"half-turn":"speed",value:v.speed,unit:type==="root"?"m/s":"rad/s"});
     if(prev&&!v.ambiguous&&!prev.ambiguous){
      const acceleration=math.len(math.sub(v.vector,prev.vector))/(center-prev.center);
      if(acceleration>maxAcceleration)warnings.push({stage,channel:id,index:i,time:times[i],kind:"acceleration",value:acceleration,unit:type==="root"?"m/s²":"rad/s²"});
     }
     prev={...v,center};
    }
   };
   diagnose(samples,"before");
   const r=repairMotionTrack(times,samples,type,math,interp,{sourceId,maxSpan,maxStep,maxSpeed,requireSameSource,barriers});
   const values=repair?r.samples:samples;
   gaps.push(...r.gaps.map(g=>({channel:id,...g,repaired:repair&&g.repaired,reason:!repair&&g.repaired?"disabled":g.reason})));
   if(repair)repairedCount+=r.repairedCount;
   for(let i=0;i<values.length;i++){if(type==="root")output[i].root=values[i];else output[i].joints[id]=values[i];}
   diagnose(values,"after");
  };
  run("$root","root",frames.map(f=>f.root),maxRootSpeed,maxRootAcceleration);
  for(const id of ids)run(id,"rotation",frames.map(f=>f.joints[id]),(jointSpeedDeg[id]??maxJointSpeedDeg)*D,maxJointAccelerationDeg*D);
  const sources=repairedCount?[...clip.sources,{id:sourceId,kind:"derived",reference:clip.clipId,method:"bounded-missing-channel-repair-v1",license:"inherits-source-terms; not independently verified"}]:clip.sources;
  const normalized=schema.normalizeClip({...clip,sources,frames:output});
  return {...normalized,continuity:{repairedCount,gaps,warnings,observedOverwrites:0,contactRepair:false,captureAccuracyVerified:false,limitsCalibrated:false}};
 }
 return {process};
}

// A06b: pure timestamp sampling, shortest-arc interpolation, conservative provenance.
export function motionInterpolation(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const unit=q=>{if(!finite(q,4))throw Error("invalid quaternion");const n=Math.hypot(...q);if(n<1e-12||!Number.isFinite(n))throw Error("invalid norm");return q.map(v=>v/n);};
 const fraction=t=>{if(!Number.isFinite(t)||t<0||t>1)throw Error("invalid interpolation fraction");};
 function lerp(a,b,t){fraction(t);if(!finite(a,3)||!finite(b,3))throw Error("invalid translation");return a.map((v,i)=>(1-t)*v+t*b[i]);}
 function slerp(a,b,t){
  fraction(t);a=unit(a);b=unit(b);let d=dot(a,b);
  // Resolve exact half-turn tie by a deterministic sign of relative quaternion vector.
  if(Math.abs(d)<1e-12){
   const [x,y,z,w]=a, [u,v,r,s]=b;
   const relative=[w*u-x*s-y*r+z*v,w*v+x*r-y*s-z*u,w*r-x*v+y*u-z*s];
   if(relative.find(x=>Math.abs(x)>1e-12)<0){b=b.map(x=>-x);d=-d;}
  }else if(d<0){b=b.map(x=>-x);d=-d;}
  d=Math.max(-1,Math.min(1,d));
  if(d>0.999999)return unit(a.map((v,i)=>(1-t)*v+t*b[i]));
  const theta=Math.acos(d),s=Math.sin(theta);
  return unit(a.map((v,i)=>(Math.sin((1-t)*theta)*v+Math.sin(t*theta)*b[i])/s));
 }
 return {lerp,slerp};
}
export function createMotionSampler(schema,math,input,{sourceId="with-resample-v1",maxGapSeconds=.15}={}){
 const {clip}=schema.normalizeClip(input),frames=clip.frames,duration=frames.at(-1).time;
 if(typeof sourceId!=="string"||!sourceId.trim()||clip.sources.some(s=>s.id===sourceId)||!Number.isFinite(maxGapSeconds)||maxGapSeconds<=0)throw Error("invalid resampling settings");
 const derived={id:sourceId,kind:"derived",reference:clip.clipId,method:"linear-root/shortest-arc-slerp/conservative-contact-v1",license:"inherits-source-terms; not independently verified"};
 const missing=()=>({value:null,kind:"missing",confidence:null,sourceId:null});
 const clone=s=>({...s,value:Array.isArray(s.value)?[...s.value]:s.value});
 function cloneFrame(f){return {time:f.time,root:clone(f.root),joints:Object.fromEntries(Object.entries(f.joints).map(([k,v])=>[k,clone(v)])),contacts:Object.fromEntries(Object.entries(f.contacts).map(([k,v])=>[k,clone(v)]))};}
 function interpolate(a,b,t,type){
  if(a.kind==="missing"||b.kind==="missing")return missing();
  if(type==="contact"&&a.value!==b.value)return missing();
  const value=type==="contact"?a.value:type==="rotation"?math.slerp(a.value,b.value,t):math.lerp(a.value,b.value,t);
  return {value,kind:"inferred",confidence:null,sourceId};
 }
 function sample(time){
  if(!Number.isFinite(time)||time<0||time>duration)throw Error("sample outside clip");
  let lo=0,hi=frames.length-1;
  while(lo<hi){const mid=Math.floor((lo+hi)/2);if(frames[mid].time<time)lo=mid+1;else hi=mid;}
  if(Math.abs(frames[lo].time-time)<1e-10)return {...cloneFrame(frames[lo]),time};
  if(lo>0&&Math.abs(frames[lo-1].time-time)<1e-10)return {...cloneFrame(frames[lo-1]),time};
  const a=frames[lo-1],b=frames[lo],dt=b.time-a.time,t=(time-a.time)/dt,valid=dt<=maxGapSeconds+1e-12;
  const one=(x,y,k)=>valid?interpolate(x,y,t,k):missing();
  return {time,root:one(a.root,b.root,"root"),joints:Object.fromEntries(Object.keys(a.joints).map(k=>[k,one(a.joints[k],b.joints[k],"rotation")])),contacts:Object.fromEntries(Object.keys(a.contacts).map(k=>[k,one(a.contacts[k],b.contacts[k],"contact")]))};
 }
 function resample(fps,{maxFrames=100000,clipId=clip.clipId+"@"+fps}={}){
  if(!Number.isFinite(fps)||fps<=0||fps>240||!Number.isInteger(maxFrames)||maxFrames<1||typeof clipId!=="string"||!clipId.trim())throw Error("invalid resampling rate");
  if(Math.ceil(duration*fps)+1>maxFrames)throw Error("frame budget exceeded");
  const output=[];for(let i=0;i/fps<duration-1e-10;i++)output.push(sample(i/fps));
  output.push(sample(duration));
  return schema.normalizeClip({...clip,clipId,sources:[...clip.sources,derived],frames:output});
 }
 return {sample,resample,duration,source:derived,sourceTimingVerified:false};
}

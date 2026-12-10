// A08a: explicit pose-to-pose blending, bounded time and missing-channel policy.
export function transitionMath(){
 function weight(t,curve="quintic"){
  if(!Number.isFinite(t)||t<0||t>1||!["linear","smooth","quintic"].includes(curve))throw Error("invalid transition weight");
  const w=curve==="linear"?t:curve==="smooth"?t*t*(3-2*t):t*t*t*(10+t*(-15+6*t));
  return Math.max(0,Math.min(1,w));
 }
 function hermite(a,b,va,vb,t,duration){
  if(![a,b,va,vb].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))||!Number.isFinite(t)||t<0||t>1||!Number.isFinite(duration)||duration<=0)throw Error("invalid root spline");
  const t2=t*t,t3=t2*t;
  return a.map((v,i)=>(2*t3-3*t2+1)*v+(t3-2*t2+t)*duration*va[i]+(-2*t3+3*t2)*b[i]+(t3-t2)*duration*vb[i]);
 }
 return {weight,hermite};
}
export function createPoseTransition(skeleton,interp,math){
 const ids=new Set(skeleton.order);
 const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 function normalize(input){
  if(!input||typeof input!=="object"||!input.pose||typeof input.pose!=="object"||Array.isArray(input.pose)||!vec(input.root,3))throw Error("invalid transition endpoint");
  const pose=Object.create(null);
  for(const [j,q] of Object.entries(input.pose)){
   if(!ids.has(j)||!vec(q,4)||Math.hypot(...q)<1e-12||!Number.isFinite(Math.hypot(...q)))throw Error("invalid joint "+j);
   const n=Math.hypot(...q);pose[j]=q.map(x=>x/n);
  }
  const missing=[...ids].filter(j=>!Object.hasOwn(pose,j));
  return {pose,root:[...input.root],missing};
 }
 function build(from,to,{duration=.25,curve="quintic",missingPolicy="reject",rootMode="blend",fromVelocity=[0,0,0],toVelocity=[0,0,0]}={}){
  if(!Number.isFinite(duration)||duration<=0||!["reject","preserve-missing"].includes(missingPolicy)||!["blend","hermite"].includes(rootMode)||!vec(fromVelocity,3)||!vec(toVelocity,3))throw Error("invalid transition settings");
  math.weight(0,curve);
  const a=normalize(from),b=normalize(to),missing=[...ids].filter(j=>a.missing.includes(j)||b.missing.includes(j));
  if(missingPolicy==="reject"&&missing.length)throw Error("incomplete transition endpoints");
  function sample(elapsed){
   const epsilon=8*Number.EPSILON*duration;
   if(!Number.isFinite(elapsed)||elapsed< -epsilon||elapsed>duration+epsilon)throw Error("outside transition");
   elapsed=Math.max(0,Math.min(duration,elapsed));
   const t=elapsed/duration,w=math.weight(t,curve),pose=Object.create(null);
   for(const j of ids){
    if(t===0){if(Object.hasOwn(a.pose,j))pose[j]=[...a.pose[j]];}
    else if(t===1){if(Object.hasOwn(b.pose,j))pose[j]=[...b.pose[j]];}
    else if(Object.hasOwn(a.pose,j)&&Object.hasOwn(b.pose,j))pose[j]=interp.slerp(a.pose[j],b.pose[j],w);
   }
   const root=t===0?[...a.root]:t===1?[...b.root]:rootMode==="hermite"?math.hermite(a.root,b.root,fromVelocity,toVelocity,t,duration):interp.lerp(a.root,b.root,w);
   return {time:elapsed,weight:w,pose,root,missingJoints:[...ids].filter(j=>!Object.hasOwn(pose,j)),complete:t===1,contactVerified:false,meshVerified:false};
  }
  return {duration,sample,missingJoints:missing,rootMode,curve,velocityContinuityScope:rootMode==="hermite"?"authored-root-endpoint-velocity":curve==="linear"?"linear-no-endpoint-easing":"stationary-endpoint-easing"};
 }
 return {build};
}

// A10a: sparse semantic expression controls, independent of skeletal motion and mesh.
export function normalizeExpression(input,available){
 const names=["blinkL","blinkR","jawOpen","smileL","smileR","browRaiseL","browRaiseR"];
 if(!input||typeof input!=="object"||Array.isArray(input)||!Array.isArray(available)||new Set(available).size!==available.length||available.some(k=>!names.includes(k)))throw Error("invalid expression contract");
 const values={},unsupported=[],clamped=[];
 for(const [k,v] of Object.entries(input)){
  if(!names.includes(k)||!Number.isFinite(v))throw Error("invalid expression channel");
  if(!available.includes(k)){unsupported.push(k);continue;}
  values[k]=Math.max(0,Math.min(1,v));if(values[k]!==v)clamped.push(k);
 }
 return {values,unsupported,clamped,missing:available.filter(k=>!Object.hasOwn(values,k)),meshVerified:false};
}

// A10b: head-local +Z forward, +Y up; adapter must supply calibrated eye origins.
export function solveEyeGaze({target,origin=[0,0,0],yawLimitDeg=35,pitchLimitDeg=25}={}){
 const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!valid(target)||!valid(origin)||![yawLimitDeg,pitchLimitDeg].every(v=>Number.isFinite(v)&&v>=0&&v<=89))throw Error("invalid gaze input");
 const d=target.map((v,i)=>v-origin[i]),len=Math.hypot(...d);
 if(!Number.isFinite(len)||len<1e-9)throw Error("undefined gaze direction");
 const [x,y,z]=d.map(v=>v/len),rad=Math.PI/180;
 const yaw=Math.atan2(x,z),pitch=Math.atan2(y,Math.hypot(x,z));
 const clamp=(v,l)=>Math.max(-l*rad,Math.min(l*rad,v));
 const a=clamp(yaw,yawLimitDeg),b=clamp(pitch,pitchLimitDeg);
 const direction=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
 const rotation=[-Math.cos(a/2)*Math.sin(b/2),Math.sin(a/2)*Math.cos(b/2),Math.sin(a/2)*Math.sin(b/2),Math.cos(a/2)*Math.cos(b/2)];
 const cross=[y*direction[2]-z*direction[1],z*direction[0]-x*direction[2],x*direction[1]-y*direction[0]];
 const residualDeg=Math.atan2(Math.hypot(...cross),x*direction[0]+y*direction[1]+z*direction[2])/rad;
 return {rotation,direction,yawDeg:a/rad,pitchDeg:b/rad,residualDeg,clamped:Math.abs(a-yaw)>1e-12||Math.abs(b-pitch)>1e-12,meshVerified:false};
}

// A10c: bounded timestamp-based face channels; missing evidence remains missing.
export function boundedChannelStep(previous,target,rate,dt){
 if(![previous,target,rate,dt].every(Number.isFinite)||rate<0||dt<0)throw Error("invalid temporal channel");
 const delta=target-previous,limit=rate*dt;
 return previous+Math.sign(delta)*Math.min(Math.abs(delta),limit);
}
export function createFaceTemporalControl({available,expressionRate=8,yawRateDeg=180,pitchRateDeg=180,maxGapSeconds=.15,yawLimitDeg=35,pitchLimitDeg=25}={}){
 normalizeExpression({},available);
 if(![expressionRate,yawRateDeg,pitchRateDeg,maxGapSeconds].every(x=>Number.isFinite(x)&&x>0)||![yawLimitDeg,pitchLimitDeg].every(x=>Number.isFinite(x)&&x>=0&&x<=89))throw Error("invalid temporal face settings");
 const channels=[...available],rad=Math.PI/180;
 let last=null,previous={},previousEyes={};
 function reset(){last=null;previous={};previousEyes={};}
 function step({time,expression={},eyes={}}={}){
  if(!Number.isFinite(time)||time<0||(last!==null&&time<=last)||!eyes||typeof eyes!=="object"||Array.isArray(eyes)||Object.keys(eyes).some(s=>!["L","R"].includes(s)))throw Error("invalid face frame");
  const norm=normalizeExpression(expression,channels),dt=last===null?0:time-last,reseed=last===null||dt>maxGapSeconds+1e-12;
  const values={},reseeded=[],eyeValues={},eyeReseeded=[];
  for(const [k,v] of Object.entries(norm.values)){
   const fresh=reseed||!Object.hasOwn(previous,k);
   values[k]=fresh?v:boundedChannelStep(previous[k],v,expressionRate,dt);
   if(fresh)reseeded.push(k);
  }
  for(const [side,input] of Object.entries(eyes)){
   if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!["target","origin"].includes(k)))throw Error("invalid eye frame");
   const desired=solveEyeGaze({...input,yawLimitDeg,pitchLimitDeg}),fresh=reseed||!Object.hasOwn(previousEyes,side);
   const yaw=fresh?desired.yawDeg:boundedChannelStep(previousEyes[side].yawDeg,desired.yawDeg,yawRateDeg,dt);
   const pitch=fresh?desired.pitchDeg:boundedChannelStep(previousEyes[side].pitchDeg,desired.pitchDeg,pitchRateDeg,dt);
   const a=yaw*rad,b=pitch*rad,direction=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
   const solved=solveEyeGaze({target:direction,yawLimitDeg,pitchLimitDeg});
   eyeValues[side]={...solved,targetYawDeg:desired.yawDeg,targetPitchDeg:desired.pitchDeg,targetClamped:desired.clamped,targetResidualDeg:desired.residualDeg,temporalYawErrorDeg:Math.abs(yaw-desired.yawDeg),temporalPitchErrorDeg:Math.abs(pitch-desired.pitchDeg)};
   if(fresh)eyeReseeded.push(side);
  }
  // Commit only after all inputs validate; missing channels are not held or fabricated.
  last=time;previous={...values};previousEyes=Object.fromEntries(Object.entries(eyeValues).map(([s,v])=>[s,{yawDeg:v.yawDeg,pitchDeg:v.pitchDeg}]));
  return {time,values,eyes:eyeValues,missing:norm.missing,unsupported:norm.unsupported,clamped:norm.clamped,missingEyes:["L","R"].filter(s=>!Object.hasOwn(eyeValues,s)),reseeded,eyeReseeded,resetReason:reseed?(dt===0?"initial":"gap"):null,derived:true,meshVerified:false};
 }
 return {step,reset};
}

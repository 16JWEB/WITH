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

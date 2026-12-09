// R18 source-space positional constraints. No claim of depth reconstruction.
// Inputs are normalized, calibrated source landmarks, in world-plane units.
// Fix the end point if physically reachable; choose the intermediate joint
// closest to its projected target while preserving BOTH bone lengths.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const norm=v=>Math.hypot(...v);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const scale=(a,k)=>a.map(v=>v*k);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(v,fallback=[1,0,0])=>norm(v)>1e-9?scale(v,1/norm(v)):fallback.slice();
export function lockChain2D(joint,end,L,M,depthSign=1,referenceDirection=[1,0,0]){
 if(![...joint,...end,L,M].every(Number.isFinite)||L<=0||M<=0||joint.length!==2||end.length!==2)throw Error('invalid source lock');
 const desired=[...end,0],raw=norm(desired);
 const f=unit(desired,unit([referenceDirection[0],referenceDirection[1],0]));
 const r=clamp(raw,Math.abs(L-M)+1e-7,L+M-1e-7);
 const E=scale(f,r),a=(L*L-M*M+r*r)/(2*r),h=Math.sqrt(Math.max(0,L*L-a*a)),center=scale(f,a);
 const pole=unit([-f[1],f[0],0]),along=clamp(dot(sub([...joint,0],center),pole),-h,h);
 const depth=Math.sqrt(Math.max(0,h*h-along*along))*(depthSign<0?-1:1);
 const B=add(add(center,scale(pole,along)),[0,0,depth]);
 return {joint:B,end:E,upper:scale(B,1/L),lower:scale(sub(E,B),1/M),endError:Math.hypot(E[0]-end[0],E[1]-end[1]),jointError:Math.hypot(B[0]-joint[0],B[1]-joint[1]),depthAssumed:true,reachable:Math.abs(r-raw)<1e-6};
}
// Source shoulder-hip orientation in the image plane, including horizontal and
// inverted poses. A full 3D torso requires extra views or reliable depth data.
export function torsoRoll2D(hip,shoulder){const dx=shoulder[0]-hip[0],dy=hip[1]-shoulder[1];return Math.hypot(dx,dy)>1e-6?Math.atan2(-dx,dy):null;}
export function verifySourceLock(){
 let checks=0,maxLengthError=0,maxReachableError=0;
 const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
 for(let i=0;i<720;i++){
  const a=i*37*Math.PI/180,r=.015+(i%101)/100,L=.34,M=.29;
  const e=[Math.cos(a)*r,Math.sin(a)*r],j=[Math.cos(a+.7)*.3,Math.sin(a+.7)*.3];
  const v=lockChain2D(j,e,L,M,i%2?1:-1);
  const err=Math.max(Math.abs(norm(v.joint)-L),Math.abs(norm(sub(v.end,v.joint))-M));
  maxLengthError=Math.max(maxLengthError,err);check(err<1e-7,'fixed length');
  if(v.reachable){maxReachableError=Math.max(maxReachableError,v.endError);check(v.endError<1e-6,'reachable endpoint');}
 }
 check(Math.abs(torsoRoll2D([0,0],[1,0])+Math.PI/2)<1e-8,'sideways torso');
 check(Math.abs(Math.abs(torsoRoll2D([0,0],[0,1]))-Math.PI)<1e-8,'inverted torso');
 return {checks,maxLengthError,maxReachableError};
}

// Stable palm orientation track. Keep anatomical side and genuine turns;
// reject only isolated near-180 degree outliers surrounded by agreeing samples.
// Gaps are estimates and are never counted as detected observations.
export function stabilizePalmTrack(samples,maxGap=3){
 const qnorm=q=>{const n=norm(q);return n>1e-9?scale(q,1/n):null;};
 const qangle=(a,b)=>2*Math.acos(clamp(Math.abs(dot(a,b)),0,1));
 const mix=(a,b,t)=>{
  let c=b.slice(),d=dot(a,c);if(d<0){c=scale(c,-1);d=-d;}
  if(d>.9995)return qnorm(add(scale(a,1-t),scale(c,t)));
  const theta=Math.acos(clamp(d,-1,1)),sin=Math.sin(theta);
  return qnorm(add(scale(a,Math.sin((1-t)*theta)/sin),scale(c,Math.sin(t*theta)/sin)));
 };
 const raw=samples.map(v=>v&&v.q?.length===4&&v.q.every(Number.isFinite)?qnorm(v.q):null);
 const out=raw.map(q=>q?{q,observed:true,weight:1}:null);
 for(let i=1;i<raw.length-1;i++){
  const a=raw[i-1],q=raw[i],b=raw[i+1];
  if(!a||!q||!b||samples[i-1].segment!==samples[i].segment||samples[i+1].segment!==samples[i].segment)continue;
  if(qangle(a,b)<Math.PI/3&&qangle(a,q)>Math.PI*.65&&qangle(b,q)>Math.PI*.65)
   out[i]={q:mix(a,b,.5),observed:false,weight:.65,rejectedFlip:true};
 }
 const clean=out.slice();
 for(let i=0;i<out.length;i++){
  if(out[i])continue;let a=i-1,b=i+1;
  while(a>=0&&!clean[a]&&i-a<=maxGap)a--;
  while(b<out.length&&!clean[b]&&b-i<=maxGap)b++;
  const l=a>=0&&i-a<=maxGap&&clean[a]&&samples[a]?.segment===samples[i]?.segment?clean[a]:null;
  const h=b<out.length&&b-i<=maxGap&&clean[b]&&samples[b]?.segment===samples[i]?.segment?clean[b]:null;
  if(l&&h&&b-a<=maxGap+1)out[i]={q:mix(l.q,h.q,(i-a)/(b-a)),observed:false,weight:.55};
  else if(l&&(!h||i-a<=b-i))out[i]={q:l.q.slice(),observed:false,weight:.65*(1-(i-a)/(maxGap+1))};
  else if(h)out[i]={q:h.q.slice(),observed:false,weight:.65*(1-(b-i)/(maxGap+1))};
 }
 return out;
}
export function verifyPalmTrack(){
 const id=[0,0,0,1],flip=[0,1,0,0],s=q=>({q,segment:0}),m={q:null,segment:0};
 const x=stabilizePalmTrack([s(id),s(flip),s(id),m,s(id)]);
 if(!x[1].rejectedFlip||x[1].observed||x[3].observed)throw Error('isolated palm flip/gap');
 const y=stabilizePalmTrack([s(id),s(flip),s(flip),s(flip)]);
 if(!y[1].observed||!y[2].observed)throw Error('genuine sustained rotation removed');
 const z=stabilizePalmTrack([s(id),{q:null,segment:1}]);
 if(z[1])throw Error('palm crosses camera cut');
 return {isolatedFlipRejected:true,realTurnPreserved:true,gapMarkedEstimated:true,cutIsolation:true};
}

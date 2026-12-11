import {motionInterpolation} from './motion-sampler.mjs';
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

// A10d: bounded neck/head candidate search, independent binocular world-target gaze.
export function gazeCandidateBetter(candidate,best,epsilon=1e-8){
 const keys=["maxResidualDeg","sumResidualDeg","eyeEffortDeg","bodyEffortDeg"];
 if(![candidate,best].every(x=>keys.every(k=>Number.isFinite(x[k])&&x[k]>=0))||!Number.isFinite(epsilon)||epsilon<0)throw Error("invalid gaze ranking");
 // Never trade worse worst-eye accuracy for lower eye effort.
 if(candidate.maxResidualDeg>best.maxResidualDeg+epsilon)return false;
 for(const k of keys){if(candidate[k]<best[k]-epsilon)return true;if(candidate[k]>best[k]+epsilon)return false;}
 return false;
}
export function createCoordinatedGaze({def,skeleton,body,m}){
 const ids=["neck","head","eyeL","eyeR"],I=[0,0,0,1],defs=new Map(def.joints.map(j=>[j.id,j]));
 if(ids.some(id=>!defs.has(id))||defs.get("head").parent!=="neck"||["eyeL","eyeR"].some(id=>defs.get(id).parent!=="head"))throw Error("unsupported gaze hierarchy");
 const angle=(a,b)=>{a=m.unit(a);b=m.unit(b);return Math.atan2(m.len(m.cross(a,b)),m.dot(a,b))*180/Math.PI;};
 const qangle=(a,b)=>{a=m.qnorm(a);b=m.qnorm(b);return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,m.dot(a,b)<0?-1:1)))/2))*180/Math.PI;};
 function solve({target,pose={},root=[0,0,0],allowHead=true,yawLimitDeg=35,pitchLimitDeg=25}={}){
  if(!m.finite(target,3)||!m.finite(root,3)||typeof allowHead!=="boolean")throw Error("invalid coordinated gaze request");
  const initial=skeleton.forward(pose,root),base={...pose};
  function steer(q,id,fraction){
   const w=skeleton.forward(q,root),j=defs.get(id),local=m.rotate(m.inv(w[id].rotation),m.sub(target,w[id].position));
   const g=solveEyeGaze({target:local,yawLimitDeg:89,pitchLimitDeg:89}),a=g.yawDeg*fraction*Math.PI/180,b=g.pitchDeg*fraction*Math.PI/180;
   const delta=[-Math.cos(a/2)*Math.sin(b/2),Math.sin(a/2)*Math.cos(b/2),Math.sin(a/2)*Math.sin(b/2),Math.cos(a/2)*Math.cos(b/2)];
   q[id]=body.constrain(id,m.qnorm(m.mul(q[id]??I,delta))).q;
  }
  function evaluate(q){
   const w=skeleton.forward(q,root),eyes={};
   for(const id of ["eyeL","eyeR"]){
    const j=defs.get(id),basis=m.qnorm(m.mul(w.head.rotation,m.qnorm(j.rest??I)));
    const local=m.rotate(m.inv(basis),m.sub(target,w[id].position));
    const g=solveEyeGaze({target:local,yawLimitDeg,pitchLimitDeg});
    q[id]=g.rotation;eyes[id]={yawDeg:g.yawDeg,pitchDeg:g.pitchDeg,clamped:g.clamped};
   }
   const final=skeleton.forward(q,root);
   for(const id of ["eyeL","eyeR"])eyes[id].residualDeg=angle(m.rotate(final[id].rotation,[0,0,1]),m.sub(target,final[id].position));
   const rr=Object.values(eyes),metrics={maxResidualDeg:Math.max(...rr.map(x=>x.residualDeg)),sumResidualDeg:rr.reduce((s,x)=>s+x.residualDeg,0),eyeEffortDeg:rr.reduce((s,x)=>s+Math.hypot(x.yawDeg,x.pitchDeg),0),bodyEffortDeg:["neck","head"].reduce((s,id)=>s+qangle(q[id]??I,base[id]??I),0)};
   return {pose:q,eyes,metrics};
  }
  const before=evaluate({...base});let best=before;const candidates=[{neck:0,head:0,metrics:before.metrics}];
  if(allowHead)for(const [neck,head] of [[.2,.25],[.4,.35],[.6,.5],[.8,.65],[1,1]]){
   const q={...base};steer(q,"neck",neck);steer(q,"head",head);
   const c=evaluate(q);candidates.push({neck,head,metrics:c.metrics});
   if(gazeCandidateBetter(c.metrics,best.metrics))best=c;
  }
  return {...best,before:before.metrics,candidates,root:[...root],derived:true,meshVerified:false,temporalVerified:false};
 }
 return {solve};
}

// A10e: bounded local temporal coordination, not a calibrated motion or world angular-speed guarantee.
export function gazeStepFraction(angleDeg,rateDeg,dt){
 if(![angleDeg,rateDeg,dt].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid gaze angular step");
 return angleDeg===0?1:Math.min(1,rateDeg*dt/angleDeg);
}
export function createTemporalCoordinatedGaze({def,skeleton,body,m,neckRateDeg=90,headRateDeg=120,eyeRateDeg=240,maxGapSeconds=.15,yawLimitDeg=35,pitchLimitDeg=25}={}){
 if(![neckRateDeg,headRateDeg,eyeRateDeg,maxGapSeconds].every(v=>Number.isFinite(v)&&v>0)||![yawLimitDeg,pitchLimitDeg].every(v=>Number.isFinite(v)&&v>=0&&v<=89))throw Error("invalid gaze temporal settings");
 const staticEngine=createCoordinatedGaze({def,skeleton,body,m}),interp=motionInterpolation(),I=[0,0,0,1],ids=["neck","head","eyeL","eyeR"],rad=Math.PI/180;
 const qangle=(a,b)=>{a=m.qnorm(a);b=m.qnorm(b);return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,m.dot(a,b)<0?-1:1)))/2))/rad;};
 let last=null,previous=null;
 function reset(){last=null;previous=null;}
 function step({time,target=null,pose={},root=[0,0,0]}={}){
  if(!Number.isFinite(time)||time<0||(last!==null&&time<=last)||!m.finite(root,3)||(target!==null&&!m.finite(target,3)))throw Error("invalid temporal gaze frame");
  skeleton.forward(pose,root);
  if(target===null){last=time;previous=null;return {time,pose:{...pose},root:[...root],missing:true,derived:false,resetReason:"missing-target",meshVerified:false};}
  const dt=last===null?0:time-last,fresh=previous===null||dt>maxGapSeconds+1e-12,reason=fresh?(last===null?"initial":dt>maxGapSeconds+1e-12?"gap":"reappearance"):null;
  const desired=staticEngine.solve({target,pose,root,yawLimitDeg,pitchLimitDeg}),out={...pose},held=[];
  for(const id of ["neck","head"]){
   const goal=body.constrain(id,desired.pose[id]??I).q;
   if(fresh){out[id]=goal;continue;}
   const rate=id==="neck"?neckRateDeg:headRateDeg,prev=previous.pose[id],fraction=gazeStepFraction(qangle(prev,goal),rate,dt);
   const q=body.constrain(id,interp.slerp(prev,goal,fraction)).q;
   // Projection can move a candidate beyond the speed bound; retain the previous valid delta in that case.
   if(qangle(prev,q)>rate*dt+1e-8){out[id]=[...prev];held.push(id);}else out[id]=q;
  }
  const eyeGoal=staticEngine.solve({target,pose:out,root,allowHead:false,yawLimitDeg,pitchLimitDeg}),angles={};
  for(const id of ["eyeL","eyeR"]){
   const g=eyeGoal.eyes[id],yaw=fresh?g.yawDeg:boundedChannelStep(previous.angles[id].yawDeg,g.yawDeg,eyeRateDeg,dt),pitch=fresh?g.pitchDeg:boundedChannelStep(previous.angles[id].pitchDeg,g.pitchDeg,eyeRateDeg,dt),a=yaw*rad,b=pitch*rad;
   const e=solveEyeGaze({target:[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],yawLimitDeg,pitchLimitDeg});
   out[id]=e.rotation;angles[id]={yawDeg:e.yawDeg,pitchDeg:e.pitchDeg};
  }
  const w=skeleton.forward(out,root),eyes={};
  for(const id of ["eyeL","eyeR"]){const v=m.rotate(w[id].rotation,[0,0,1]),d=m.unit(m.sub(target,w[id].position));eyes[id]={...angles[id],residualDeg:Math.atan2(m.len(m.cross(v,d)),m.dot(v,d))/rad};}
  const angularStepsDeg=fresh?null:Object.fromEntries(ids.map(id=>[id,qangle(previous.pose[id],out[id])]));
  previous={pose:Object.fromEntries(ids.map(id=>[id,[...out[id]]])),angles:Object.fromEntries(Object.entries(angles).map(([id,v])=>[id,{...v}]))};last=time;
  return {time,pose:out,root:[...root],eyes,angularStepsDeg,held,missing:false,derived:true,resetReason:reason,eyeRateScope:"local-yaw-pitch-per-axis",bodyRateScope:"local-quaternion-angle",meshVerified:false};
 }
 return {step,reset};
}

// A10f: authored, seekable per-eye blink envelopes; no inferred blink timing or mesh binding.
export function createAuthoredBlinkTrack({available,events=[],maxEvents=4096}={}){
 const names=["blinkL","blinkR"];
 if(!Array.isArray(available)||available.some(k=>typeof k!=="string")||new Set(available).size!==available.length||!Number.isInteger(maxEvents)||maxEvents<0||maxEvents>4096||!Array.isArray(events)||events.length>maxEvents)throw Error("invalid blink track");
 normalizeExpression({},available);
 const capabilities=[...available],enabled=names.filter(k=>capabilities.includes(k)),tracks={blinkL:[],blinkR:[]};
 for(const e of events){
  if(!e||typeof e!=="object"||!Array.isArray(e.sides)||!e.sides.length||new Set(e.sides).size!==e.sides.length||e.sides.some(k=>!enabled.includes(k))||![e.start,e.close,e.hold,e.open,e.peak].every(Number.isFinite)||e.start<0||e.close<=0||e.hold<0||e.open<=0||e.peak<=0||e.peak>1)throw Error("invalid authored blink event");
  const closed=e.start+e.close,opening=closed+e.hold,end=opening+e.open;
  if(!Number.isFinite(end)||closed<=e.start||opening<closed||end<=opening||(e.hold>0&&opening===closed))throw Error("unrepresentable blink interval");
  for(const side of e.sides)tracks[side].push({start:e.start,closed,opening,end,peak:e.peak});
 }
 for(const side of enabled){
  const t=tracks[side];t.sort((a,b)=>a.start-b.start);
  for(let i=1;i<t.length;i++)if(t[i].start<t[i-1].end)throw Error("overlapping blink events on same eye");
 }
 const smooth=u=>u*u*(3-2*u);
 function sample({time,base={}}={}){
  if(!Number.isFinite(time)||time<0||!base||typeof base!=="object"||Array.isArray(base))throw Error("invalid blink sample");
  for(const [key,v] of Object.entries(base))if(!capabilities.includes(key)||!Number.isFinite(v)||v<0||v>1)throw Error("invalid base expression");
  const values={...base},authored=[],missing=[];
  for(const side of enabled){
   const t=tracks[side];let lo=0,hi=t.length;
   while(lo<hi){const mid=(lo+hi)>>>1;if(t[mid].start<=time)lo=mid+1;else hi=mid;}
   const e=t[lo-1];
   if(e&&time<=e.end){
    const v=time<=e.closed?e.peak*smooth((time-e.start)/(e.closed-e.start)):time<=e.opening?e.peak:e.peak*smooth((e.end-time)/(e.end-e.opening));
    values[side]=Math.max(base[side]??0,Math.min(1,Math.max(0,v)));
    authored.push(side);
   }else if(!Object.hasOwn(base,side))missing.push(side);
  }
  return {time,values,authored,missing,derived:authored.length>0,meshVerified:false};
 }
 return {sample};
}

// A10g: authored timed mouth shapes; independent of audio extraction and mesh binding.
export function createLipCueTrack({available,cues=[],maxTransition=.08,maxCues=4096}={}){
 const supported=["jawOpen","lipClose","lipRound","lipWide"];
 if(!Array.isArray(available)||new Set(available).size!==available.length||available.some(k=>!supported.includes(k))||!Array.isArray(cues)||!Number.isInteger(maxCues)||maxCues<0||maxCues>4096||cues.length>maxCues||!Number.isFinite(maxTransition)||maxTransition<0||maxTransition>.5)throw Error("invalid lip track");
 const keys=[...available],rows=[];
 for(const c of cues){
  if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||!c.values||typeof c.values!=="object"||Array.isArray(c.values)||!Object.keys(c.values).length)throw Error("invalid lip cue");
  for(const [k,v] of Object.entries(c.values))if(!keys.includes(k)||!Number.isFinite(v)||v<0||v>1)throw Error("invalid lip value");
  if(rows.length&&c.start<rows.at(-1).end)throw Error("overlapping or unordered lip cues");
  rows.push({start:c.start,end:c.end,values:{...c.values}});
 }
 function sample(time){
  if(!Number.isFinite(time)||time<0)throw Error("invalid lip time");
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(rows[mid].start<=time)lo=mid+1;else hi=mid;}
  const i=lo-1,c=rows[i];
  if(!c||time>=c.end)return {time,values:{},missing:[...keys],provenance:"missing",meshVerified:false};
  const p=rows[i-1],next=rows[i+1],values={...c.values};
  // Center a smooth transition on each shared boundary, limited to half of each cue.
  const neighbors=[[p,p&&p.end===c.start,c.start,true],[next,next&&c.end===next.start,c.end,false]];
  for(const [other,touch,boundary,left] of neighbors){
   if(!touch)continue;
   const width=Math.min(maxTransition/2,(c.end-c.start)/2,(other.end-other.start)/2);
   if(width<=0||Math.abs(time-boundary)>width)continue;
   const u=Math.max(0,Math.min(1,(time-boundary+width)/(2*width))),w=u*u*(3-2*u);
   for(const k of Object.keys(c.values)){
    if(!Object.hasOwn(other.values,k))continue;
    const a=left?other.values[k]:c.values[k],b=left?c.values[k]:other.values[k];
    values[k]=a+(b-a)*w;
   }
  }
  return {time,values,missing:keys.filter(k=>!Object.hasOwn(values,k)),provenance:"authored-derived",meshVerified:false};
 }
 return {sample};
}

// A10h: explicit sparse face layer ownership, optional authored smile conflict proxy.
export function mixFaceChannels({available,base={},blink={},lip={},smileConflictWeight=0}={}){
 const channels=["blinkL","blinkR","jawOpen","smileL","smileR","browRaiseL","browRaiseR","lipClose","lipRound","lipWide"],eyes=["blinkL","blinkR"],mouth=["jawOpen","lipClose","lipRound","lipWide"];
 if(!Array.isArray(available)||new Set(available).size!==available.length||available.some(k=>!channels.includes(k))||!Number.isFinite(smileConflictWeight)||smileConflictWeight<0||smileConflictWeight>1)throw Error("invalid face mixer settings");
 const unsupported=[],values={},sources={},attenuated=[];
 for(const [name,frame,allowed] of [["base",base,channels],["blink",blink,eyes],["lip",lip,mouth]]){
  if(!frame||typeof frame!=="object"||Array.isArray(frame))throw Error("invalid face layer");
  for(const [k,v] of Object.entries(frame)){
   if(!allowed.includes(k)||!Number.isFinite(v)||v<0||v>1)throw Error("invalid face layer channel");
   if(!available.includes(k)){unsupported.push({layer:name,channel:k});continue;}
   if(name==="blink"&&Object.hasOwn(values,k)&&values[k]>=v)continue;
   values[k]=v;sources[k]=name;
  }
 }
 // An optional authored proxy, not a mesh collision or anatomical constraint.
 const conflict=Math.max(Object.hasOwn(values,"lipClose")?values.lipClose:0,Object.hasOwn(values,"lipRound")?values.lipRound:0);
 for(const k of ["smileL","smileR"])if(Object.hasOwn(values,k)){
  const before=values[k],after=before*(1-smileConflictWeight*conflict);
  if(after<before){values[k]=after;attenuated.push({channel:k,before,after});}
 }
 return {values,sources,unsupported,attenuated,missing:available.filter(k=>!Object.hasOwn(values,k)),derived:true,meshVerified:false};
}
export function createCompositeFaceTrack({available,blinkEvents=[],lipCues=[],maxTransition=.08,smileConflictWeight=0}={}){
 mixFaceChannels({available,smileConflictWeight});
 const channels=[...available],eyeNames=["blinkL","blinkR"],mouthNames=["jawOpen","lipClose","lipRound","lipWide"];
 const blink=createAuthoredBlinkTrack({available:channels.filter(k=>eyeNames.includes(k)),events:blinkEvents});
 const lip=createLipCueTrack({available:channels.filter(k=>mouthNames.includes(k)),cues:lipCues,maxTransition});
 function sample({time,base={}}={}){
  const eyeFrame=blink.sample({time}),lipFrame=lip.sample(time);
  return {time,...mixFaceChannels({available:channels,base,blink:eyeFrame.values,lip:lipFrame.values,smileConflictWeight}),blinkAuthored:eyeFrame.authored,lipProvenance:lipFrame.provenance};
 }
 return {sample};
}

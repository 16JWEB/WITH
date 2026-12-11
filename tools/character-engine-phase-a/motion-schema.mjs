// A06a: versioned sparse 3D motion input, explicit missing data and provenance; no capture accuracy claim.
export function createMotionSchema(skeleton){
 const ids=new Set(skeleton.order),finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),contactIds=new Set(["footL","footR","palmL","palmR","kneeL","kneeR","elbowL","elbowR","seat","back","head"]);
 const kinds=new Set(["observed","inferred","authored","missing"]);
 const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const allowed=(v,keys)=>object(v)&&Object.keys(v).every(k=>keys.includes(k));
 const nonempty=v=>typeof v==="string"&&v.trim().length>0;
 if(!ids.size||ids.size!==skeleton.order.length)throw Error("invalid skeleton order");
 function normalizeClip(clip){
  if(!allowed(clip,["schema","units","axes","rotation","timeUnit","skeletonId","clipId","category","sources","frames"])||clip.schema!=="WITH_MOTION_V1"||clip.units!=="m"||clip.axes!=="RH_Y_UP_Z_FORWARD"||clip.rotation!=="LOCAL_REST_DELTA_XYZW"||clip.timeUnit!=="s"||!nonempty(clip.skeletonId)||!nonempty(clip.clipId)||!nonempty(clip.category)||!Array.isArray(clip.sources)||!Array.isArray(clip.frames)||!clip.frames.length)throw Error("invalid clip header");
  const sources=Object.create(null);
  for(const s of clip.sources){
   if(!allowed(s,["id","kind","reference","method","license"])||!nonempty(s.id)||Object.hasOwn(sources,s.id)||!["video","mocap","manual","synthetic","derived"].includes(s.kind)||!nonempty(s.reference)||!nonempty(s.method)||!nonempty(s.license))throw Error("invalid source record");
   sources[s.id]={...s};
  }
  function sample(s,type){
   if(!allowed(s,["value","kind","confidence","sourceId"])||!kinds.has(s.kind)||!(s.confidence===null||Number.isFinite(s.confidence)&&s.confidence>=0&&s.confidence<=1))throw Error("invalid sample metadata");
   if(s.kind==="missing"){
    if(s.value!==null||s.confidence!==null||s.sourceId!==null)throw Error("missing sample must be null");
    return {value:null,kind:"missing",confidence:null,sourceId:null};
   }
   if(!nonempty(s.sourceId)||!Object.hasOwn(sources,s.sourceId))throw Error("unknown sample source");
   if(s.kind==="observed"&&["manual","synthetic","derived"].includes(sources[s.sourceId].kind))throw Error("observed sample requires capture source");
   if(type==="contact"){
    if(!["planted","released","unknown"].includes(s.value))throw Error("invalid contact state");
    if(s.value==="unknown")throw Error("unknown contact must be missing");
    return {...s};
   }
   const n=type==="rotation"?4:3;
   if(!finite(s.value,n))throw Error("invalid sample vector");
   let value=[...s.value];
   if(type==="rotation"){const l=Math.hypot(...value);if(!Number.isFinite(l)||l<1e-12)throw Error("invalid rotation norm");value=value.map(x=>x/l);}
   return {value,kind:s.kind,confidence:s.confidence,sourceId:s.sourceId};
  }
  let last=-1;const counts={observed:0,inferred:0,authored:0,missing:0},frames=[];
  for(const f of clip.frames){
   if(!allowed(f,["time","root","joints","contacts"])||!Number.isFinite(f.time)||f.time<0||f.time<=last||frames.length===0&&f.time!==0||!object(f.joints)||!object(f.contacts)||Object.keys(f.joints).some(k=>!ids.has(k))||Object.keys(f.contacts).some(k=>!contactIds.has(k)))throw Error("invalid motion frame");
   last=f.time;
   const root=sample(f.root,"root"),joints=Object.create(null),contacts=Object.create(null);
   for(const id of skeleton.order){joints[id]=Object.hasOwn(f.joints,id)?sample(f.joints[id],"rotation"):{value:null,kind:"missing",confidence:null,sourceId:null};counts[joints[id].kind]++;}
   for(const id of contactIds)contacts[id]=Object.hasOwn(f.contacts,id)?sample(f.contacts[id],"contact"):{value:null,kind:"missing",confidence:null,sourceId:null};
   frames.push({time:f.time,root,joints,contacts});
  }
  return {clip:{schema:clip.schema,units:clip.units,axes:clip.axes,rotation:clip.rotation,timeUnit:clip.timeUnit,skeletonId:clip.skeletonId,clipId:clip.clipId,category:clip.category,sources:Object.values(sources),frames},diagnostics:{durationSeconds:last,frameCount:frames.length,jointSamples:counts,observedCoverage:counts.observed/(frames.length*ids.size),confidenceCalibrated:false,captureAccuracyVerified:false}};
 }
 function framePose(frame,{missingPolicy="reject"}={}){
  if(!["reject","rest"].includes(missingPolicy)||!frame||!frame.root||!object(frame.joints))throw Error("invalid playback request");
  const missing=[],pose=Object.create(null);
  for(const id of skeleton.order){const s=frame.joints[id];if(!s||s.kind==="missing"){missing.push(id);continue;}if(!finite(s.value,4))throw Error("invalid joint quaternion");pose[id]=[...s.value];}
  const rootMissing=frame.root.kind==="missing";
  if(!rootMissing&&!finite(frame.root.value,3))throw Error("invalid root");
  if(missingPolicy==="reject"&&(missing.length||rootMissing))throw Error("incomplete frame");
  return {pose,root:rootMissing?[0,0,0]:[...frame.root.value],missingJoints:missing,rootMissing,restFallbackUsed:missing.length>0||rootMissing};
 }
 return {normalizeClip,framePose};
}

// A11a: normalize declared metric point axes and evidence, without world registration or IK.
export function createLandmarkAdapter({manifest,mapping}={}){
 const validId=v=>typeof v==="string"&&/^[A-Za-z0-9_.-]{1,128}$/.test(v);
 if(!manifest||!validId(manifest.modelId)||!validId(manifest.version)||typeof manifest.license!=="string"||!manifest.license.trim()||typeof manifest.artifactRef!=="string"||!manifest.artifactRef.trim()||!["m","cm","mm"].includes(manifest.units)||!["camera","world","person"].includes(manifest.space)||!Array.isArray(manifest.axes)||manifest.axes.length!==3||manifest.axes.some(x=>!Number.isInteger(x)||Math.abs(x)<1||Math.abs(x)>3)||new Set(manifest.axes.map(Math.abs)).size!==3||!["RH","LH"].includes(manifest.handedness))throw Error("invalid adapter manifest");
 const axes=[...manifest.axes],a=axes.map(x=>Math.abs(x)-1),inversions=Number(a[0]>a[1])+Number(a[0]>a[2])+Number(a[1]>a[2]),det=(inversions%2?-1:1)*axes.reduce((p,x)=>p*Math.sign(x),1);
 if(det!==(manifest.handedness==="RH"?1:-1))throw Error("inconsistent handedness");
 if(!Array.isArray(mapping)||!mapping.length||mapping.length>512)throw Error("invalid landmark mapping");
 const keys=new Set(),dest=new Set(),pairs=[];
 for(const p of mapping){if(!p||!validId(p.source)||!validId(p.target)||keys.has(p.source)||dest.has(p.target))throw Error("invalid landmark mapping");keys.add(p.source);dest.add(p.target);pairs.push({source:p.source,target:p.target});}
 const scale={m:1,cm:.01,mm:.001}[manifest.units],meta={modelId:manifest.modelId,version:manifest.version,license:manifest.license,artifactRef:manifest.artifactRef,units:manifest.units,space:manifest.space,handedness:manifest.handedness};
 function normalize({time,subjectId,landmarks}={}){
  if(!Number.isFinite(time)||time<0||!validId(subjectId)||!landmarks||typeof landmarks!=="object"||Array.isArray(landmarks)||Object.keys(landmarks).some(k=>!keys.has(k)))throw Error("invalid landmark frame");
  const result=Object.create(null),counts={observed:0,inferred:0,missing:0};
  for(const {source,target} of pairs){
   const s=Object.hasOwn(landmarks,source)?landmarks[source]:null;
   if(s===null||s?.kind==="missing"){
    if(s!==null&&(s.value!==null||s.confidence!==null||s.visibility!=="unknown"))throw Error("invalid missing evidence");
    result[target]={value:null,kind:"missing",confidence:null,visibility:"unknown"};counts.missing++;continue;
   }
   if(!s||!["observed","inferred"].includes(s.kind)||!["visible","occluded","unknown"].includes(s.visibility)||!Array.isArray(s.value)||s.value.length!==3||!s.value.every(Number.isFinite)||!(s.confidence===null||Number.isFinite(s.confidence)&&s.confidence>=0&&s.confidence<=1)||s.kind==="observed"&&s.visibility!=="visible")throw Error("invalid landmark evidence");
   const value=axes.map(x=>Math.sign(x)*s.value[Math.abs(x)-1]*scale);
   if(!value.every(Number.isFinite))throw Error("invalid converted coordinates");
   result[target]={value,kind:s.kind,confidence:s.kind==="inferred"?null:s.confidence,visibility:s.visibility};counts[s.kind]++;
  }
  return {time,subjectId,landmarks:result,counts,axes:"RH_Y_UP_Z_FORWARD",units:"m",space:meta.space,model:{...meta,axes:[...axes]},confidenceCalibrated:false,captureAccuracyVerified:false,worldRegistrationVerified:false};
 }
 return {normalize};
}

// A11b: reference-dependent direction fit; no twist observation, world calibration or joint limits.
export function createLandmarkDirectionSolver({def,skeleton,m,edges,minLength=1e-6}={}){
 if(!def||!Array.isArray(def.joints)||!skeleton||!Array.isArray(skeleton.order)||!m||!Array.isArray(edges)||!edges.length||!Number.isFinite(minLength)||minLength<=0)throw Error("invalid direction adapter");
 const defs=new Map(def.joints.map(j=>[j.id,j])),order=new Map(skeleton.order.map((id,i)=>[id,i])),seen=new Set(),I=[0,0,0,1],plans=[];
 for(const e of edges){
  if(!e||!order.has(e.joint)||!order.has(e.child)||defs.get(e.child)?.parent!==e.joint||seen.has(e.joint)||!m.finite(defs.get(e.child).offset,3)||!m.finite(defs.get(e.joint).rest??I,4))throw Error("invalid direction edge");
  seen.add(e.joint);plans.push({joint:e.joint,child:e.child,parent:defs.get(e.joint).parent,offset:[...defs.get(e.child).offset],rest:m.qnorm(defs.get(e.joint).rest??I)});
 }
 plans.sort((a,b)=>order.get(a.joint)-order.get(b.joint));
 function solve({frame,referencePose,root,assumeWorldAligned=false}={}){
  if(assumeWorldAligned!==true||!frame||frame.space!=="world"||frame.units!=="m"||frame.axes!=="RH_Y_UP_Z_FORWARD"||!Number.isFinite(frame.time)||frame.time<0||!frame.landmarks||typeof frame.landmarks!=="object"||Array.isArray(frame.landmarks)||!referencePose||typeof referencePose!=="object"||Array.isArray(referencePose)||!m.finite(root,3))throw Error("invalid direction frame or alignment");
  let state=skeleton.forward(referencePose,root);const pose={...referencePose},joints=Object.create(null),diagnostics=Object.create(null);
  const point=id=>{
   const s=Object.hasOwn(frame.landmarks,id)?frame.landmarks[id]:null;
   if(s===null)return null;
   if(s.kind==="missing"){if(s.value!==null||s.confidence!==null)throw Error("invalid missing landmark");return null;}
   if(!["observed","inferred"].includes(s.kind)||!m.finite(s.value,3)||!["visible","occluded","unknown"].includes(s.visibility)||(s.kind==="observed"&&s.visibility!=="visible"))throw Error("invalid direction evidence");
   return s;
  };
  for(const p of plans){
   const a=point(p.joint),b=point(p.child);
   let reason=null,dir,sourceLength,boneLength=m.len(p.offset);
   if(!a||!b)reason="missing-endpoint";
   else{dir=m.sub(b.value,a.value);sourceLength=m.len(dir);if(!Number.isFinite(sourceLength)||!Number.isFinite(boneLength)||sourceLength<minLength||boneLength<minLength)reason="degenerate";}
   if(!reason){
    const current=m.unit(m.rotate(state[p.joint].rotation,p.offset)),target=m.unit(dir);
    if(m.dot(current,target)<-1+1e-10)reason="ambiguous-half-turn";
    else{
     const world=m.qnorm(m.mul(m.aim(current,target),state[p.joint].rotation)),parent=p.parent===null?I:state[p.parent].rotation,basis=m.qnorm(m.mul(parent,p.rest));
     const delta=m.qnorm(m.mul(m.inv(basis),world));pose[p.joint]=delta;state=skeleton.forward(pose,root);
     const actual=m.unit(m.sub(state[p.child].position,state[p.joint].position)),residualDeg=Math.atan2(m.len(m.cross(actual,target)),m.dot(actual,target))*180/Math.PI;
     joints[p.joint]={value:[...delta],kind:"inferred",confidence:null};
     diagnostics[p.joint]={reason:null,residualDeg,sourceLength,boneLength,endpointKinds:[a.kind,b.kind],twistObserved:false,referenceDependent:true};
    }
   }
   if(reason){joints[p.joint]={value:null,kind:"missing",confidence:null};diagnostics[p.joint]={reason,twistObserved:false,referenceDependent:true};}
  }
  return {time:frame.time,subjectId:frame.subjectId,pose,joints,diagnostics,root:[...root],rootInferred:false,limitsApplied:false,worldRegistrationVerified:false,captureAccuracyVerified:false,meshVerified:false};
 }
 return {solve};
}

// A11c: explicit ordered geometric basis, inferred orientation only.
export function fitLandmarkOrientation({localPrimary,localSecondary,worldPrimary,worldSecondary,parentRotation=[0,0,0,1],restRotation=[0,0,0,1],minLength=1e-6,minSin=.05}={},m){
 if(![localPrimary,localSecondary,worldPrimary,worldSecondary].every(v=>m.finite(v,3))||![parentRotation,restRotation].every(v=>m.finite(v,4))||!Number.isFinite(minLength)||minLength<=0||!Number.isFinite(minSin)||minSin<=0||minSin>=1)throw Error("invalid orientation fit");
 const missing=reason=>({delta:null,kind:"missing",confidence:null,reason,orientationVerified:false});
 function basis(a,b){
  const la=m.len(a),lb=m.len(b);
  if(!Number.isFinite(la)||!Number.isFinite(lb)||la<minLength||lb<minLength)return null;
  const x=m.unit(a),raw=m.unit(b),cross=m.cross(x,raw),sin=m.len(cross);
  if(sin<minSin)return null;
  const z=m.unit(cross),y=m.unit(m.cross(z,x));
  return {x,y,z,sin};
 }
 const l=basis(localPrimary,localSecondary),w=basis(worldPrimary,worldSecondary);
 if(!l||!w)return missing(!l?"degenerate-local-basis":"degenerate-landmark-basis");
 // Primary axis alignment followed by a signed rotation about that axis; the second vector resolves the antipode.
 const swing=m.aim(l.x,w.x,l.y),rotY=m.rotate(swing,l.y);
 const angle=Math.atan2(m.dot(w.x,m.cross(rotY,w.y)),m.dot(rotY,w.y));
 const twist=[...m.scale(w.x,Math.sin(angle/2)),Math.cos(angle/2)],world=m.qnorm(m.mul(twist,swing));
 const delta=m.qnorm(m.mul(m.inv(m.qnorm(m.mul(m.qnorm(parentRotation),m.qnorm(restRotation)))),world));
 const residual=(a,b)=>Math.atan2(m.len(m.cross(a,b)),m.dot(a,b))*180/Math.PI;
 return {delta,world,kind:"inferred",confidence:null,reason:null,primaryResidualDeg:residual(m.rotate(world,l.x),w.x),planeResidualDeg:residual(m.rotate(world,l.y),w.y),localCondition:l.sin,landmarkCondition:w.sin,orientationVerified:false};
}

// A11d: bounded geometric consensus; no model independence or capture accuracy claim.
export function compareLandmarkEvidence({frames,landmarkIds,maxDistanceM=.03,maxTimeSkew=.005,assumeCommonWorld=false}={}){
 if(assumeCommonWorld!==true||!Array.isArray(frames)||frames.length<2||frames.length>8||!Array.isArray(landmarkIds)||!landmarkIds.length||landmarkIds.length>512||new Set(landmarkIds).size!==landmarkIds.length||landmarkIds.some(k=>typeof k!=="string"||!k)||!Number.isFinite(maxDistanceM)||maxDistanceM<=0||!Number.isFinite(maxTimeSkew)||maxTimeSkew<0)throw Error("invalid comparison settings");
 const ids=new Set(),subject=frames[0]?.subjectId;
 for(const f of frames){
  if(!f||typeof f.subjectId!=="string"||!f.subjectId||f.subjectId!==subject||!Number.isFinite(f.time)||f.time<0||f.space!=="world"||f.units!=="m"||f.axes!=="RH_Y_UP_Z_FORWARD"||typeof f.model?.modelId!=="string"||!f.model.modelId||ids.has(f.model.modelId)||!f.landmarks||typeof f.landmarks!=="object"||Array.isArray(f.landmarks))throw Error("invalid comparison frame");
  ids.add(f.model.modelId);
 }
 const sorted=[...frames].sort((a,b)=>a.model.modelId<b.model.modelId?-1:a.model.modelId>b.model.modelId?1:0),times=sorted.map(f=>f.time),time=Math.min(...times),skew=Math.max(...times)-time;
 if(skew>maxTimeSkew+1e-12)throw Error("time mismatch");
 const landmarks=Object.create(null),diagnostics=Object.create(null),distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(const id of landmarkIds){
  const observed=[],inferred=[],missing=[];
  for(const f of sorted){
   const s=Object.hasOwn(f.landmarks,id)?f.landmarks[id]:null,modelId=f.model.modelId;
   if(s===null||s?.kind==="missing"){
    if(s!==null&&(s.value!==null||s.confidence!==null||s.visibility!=="unknown"))throw Error("invalid missing evidence");
    missing.push(modelId);continue;
   }
   if(!s||!["observed","inferred"].includes(s.kind)||!["visible","occluded","unknown"].includes(s.visibility)||s.kind==="observed"&&s.visibility!=="visible"||!Array.isArray(s.value)||s.value.length!==3||!s.value.every(Number.isFinite)||!(s.confidence===null||Number.isFinite(s.confidence)&&s.confidence>=0&&s.confidence<=1))throw Error("invalid comparison evidence");
   (s.kind==="observed"?observed:inferred).push({modelId,value:[...s.value]});
  }
  const pairs=[],matrix=observed.map(()=>Array(observed.length).fill(0));
  for(let i=0;i<observed.length;i++)for(let j=i+1;j<observed.length;j++){
   const d=distance(observed[i].value,observed[j].value);
   if(!Number.isFinite(d))throw Error("comparison distance overflow");
   matrix[i][j]=matrix[j][i]=d;
   pairs.push({models:[observed[i].modelId,observed[j].modelId],distanceM:d});
  }
  // A12b: count complete agreement groups using compact masks, without per-subset arrays.
  const count=observed.length,full=(1<<count)-1,adj=new Uint8Array(count);
  for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(i!==j&&matrix[i][j]<=maxDistanceM)adj[i]|=1<<j;
  let bestMask=0,size=0,ties=0;
  if(count>=2&&adj.every((v,i)=>v===(full^(1<<i)))){bestMask=full;size=count;ties=1;}
  else if(count>=2){
   const cliqueSize=new Uint8Array(full+1);
   for(let mask=1;mask<=full;mask++){
    const low=mask&-mask,rest=mask^low,i=31-Math.clz32(low);
    if(rest&&(!cliqueSize[rest]||(rest&adj[i])!==rest))continue;
    const n=cliqueSize[rest]+1;cliqueSize[mask]=n;
    if(n<2||n<size)continue;
    if(n>size){size=n;bestMask=mask;ties=1;}else ties++;
   }
  }
  const winner=observed.map((_,i)=>i).filter(i=>bestMask&(1<<i));
  const accepted=ties===1&&size>observed.length/2;
  const reason=accepted?"agreement":observed.length<2?"insufficient-observed":ties>1?"ambiguous-consensus":"no-majority";
  const group=accepted?winner.map(i=>observed[i]):[];
  let value=null;
  if(accepted){
   value=[0,1,2].map(i=>group.reduce((sum,p)=>sum+p.value[i]/group.length,0));
   if(!value.every(Number.isFinite))throw Error("fused coordinate overflow");
  }
  landmarks[id]=accepted?{value,kind:"inferred",confidence:null,visibility:"unknown"}:{value:null,kind:"missing",confidence:null,visibility:"unknown"};
  diagnostics[id]={reason,acceptedModels:group.map(p=>p.modelId),rejectedObserved:observed.filter(p=>!group.includes(p)).map(p=>p.modelId),inferredModels:inferred.map(p=>p.modelId),missingModels:missing,pairs,consensusSize:size};
 }
 return {time,subjectId:subject,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",landmarks,diagnostics,sourceTimes:sorted.map(f=>({modelId:f.model.modelId,time:f.time})),timeSkewSeconds:skew,confidenceCalibrated:false,worldRegistrationVerified:false,captureAccuracyVerified:false,modelIndependenceVerified:false};
}

// A11e: temporal evidence rejection; no identity tracking or repair claim.
export function createLandmarkContinuityGate({landmarkIds,maxSpeedMps=6,perLandmarkSpeed={},maxGapSeconds=.15}={}){
 if(!Array.isArray(landmarkIds)||!landmarkIds.length||landmarkIds.length>512||new Set(landmarkIds).size!==landmarkIds.length||landmarkIds.some(k=>typeof k!=="string"||!k)||!Number.isFinite(maxSpeedMps)||maxSpeedMps<=0||!Number.isFinite(maxGapSeconds)||maxGapSeconds<=0||!perLandmarkSpeed||typeof perLandmarkSpeed!=="object"||Array.isArray(perLandmarkSpeed)||Object.entries(perLandmarkSpeed).some(([k,v])=>!landmarkIds.includes(k)||!Number.isFinite(v)||v<=0))throw Error("invalid continuity settings");
 const ids=[...landmarkIds],limits=new Map(ids.map(k=>[k,Object.hasOwn(perLandmarkSpeed,k)?perLandmarkSpeed[k]:maxSpeedMps]));
 let lastTime=null,subject=null,history=new Map();
 const missing=()=>({value:null,kind:"missing",confidence:null,visibility:"unknown"});
 function reset(){lastTime=null;subject=null;history=new Map();}
 function step(frame){
  if(!frame||typeof frame.subjectId!=="string"||!frame.subjectId||!Number.isFinite(frame.time)||frame.time<0||lastTime!==null&&frame.time<=lastTime||frame.space!=="world"||frame.units!=="m"||frame.axes!=="RH_Y_UP_Z_FORWARD"||!frame.landmarks||typeof frame.landmarks!=="object"||Array.isArray(frame.landmarks))throw Error("invalid continuity frame");
  if(subject!==null&&frame.subjectId!==subject)throw Error("subject changed; explicit reset required");
  const landmarks=Object.create(null),diagnostics=Object.create(null),counts={observed:0,inferred:0,missing:0},next=new Map(history);
  const globalGap=lastTime!==null&&frame.time-lastTime>maxGapSeconds+1e-12;
  if(globalGap)next.clear();
  for(const id of ids){
   const s=Object.hasOwn(frame.landmarks,id)?frame.landmarks[id]:null,prev=next.get(id),limit=limits.get(id);
   if(prev&&frame.time-prev.time>maxGapSeconds+1e-12)next.delete(id);
   if(s===null||s?.kind==="missing"){
    if(s!==null&&(s.value!==null||s.confidence!==null||s.visibility!=="unknown"))throw Error("invalid missing evidence");
    landmarks[id]=missing();counts.missing++;diagnostics[id]={status:"missing",speedMps:null,limitMps:limit};continue;
   }
   if(!s||!["observed","inferred"].includes(s.kind)||!["visible","occluded","unknown"].includes(s.visibility)||s.kind==="observed"&&s.visibility!=="visible"||!Array.isArray(s.value)||s.value.length!==3||!s.value.every(Number.isFinite)||!(s.confidence===null||Number.isFinite(s.confidence)&&s.confidence>=0&&s.confidence<=1))throw Error("invalid landmark evidence");
   const prior=next.get(id);
   let speed=null;
   if(prior){
    speed=Math.hypot(...s.value.map((v,i)=>v-prior.value[i]))/(frame.time-prior.time);
    if(!Number.isFinite(speed))throw Error("landmark speed overflow");
   }
   if(speed!==null&&speed>limit+1e-9){
    landmarks[id]=missing();counts.missing++;diagnostics[id]={status:"speed-rejected",speedMps:speed,limitMps:limit,inputKind:s.kind};continue;
   }
   const value=[...s.value];
   landmarks[id]={value,kind:s.kind,confidence:s.kind==="inferred"?null:s.confidence,visibility:s.visibility};
   counts[s.kind]++;
   diagnostics[id]={status:prior?"accepted":lastTime===null?"initial":globalGap?"frame-gap-reseed":"landmark-reseed",speedMps:speed,limitMps:limit,inputKind:s.kind};
   next.set(id,{time:frame.time,value:[...value]});
  }
  // Atomic commit after all requested evidence is validated. Rejected points never become the reference.
  history=next;lastTime=frame.time;subject=frame.subjectId;
  return {frame:{time:frame.time,subjectId:frame.subjectId,space:frame.space,units:frame.units,axes:frame.axes,landmarks,counts,model:frame.model?{...frame.model}:undefined,worldRegistrationVerified:false,captureAccuracyVerified:false},diagnostics,frameGap:globalGap,identityVerified:false,confidenceCalibrated:false};
 }
 return {step,reset};
}

// A11f: batch integration, explicit world-alignment assumption, sparse inferred rotations.
export function createLandmarkPipeline({def,skeleton,m,models,landmarkIds,edges=[],orientations=[],consensus={},continuity={},assumeCommonWorld=false,maxFrames=10000}={}){
 if(assumeCommonWorld!==true||!Array.isArray(models)||models.length<2||models.length>8||!Array.isArray(landmarkIds)||!landmarkIds.length||!Number.isInteger(maxFrames)||maxFrames<1||maxFrames>20000||!Array.isArray(edges)||!Array.isArray(orientations)||edges.some(e=>!landmarkIds.includes(e?.joint)||!landmarkIds.includes(e?.child))||orientations.some(e=>!landmarkIds.includes(e?.joint)||!landmarkIds.includes(e?.primary)||!landmarkIds.includes(e?.secondary)))throw Error("invalid pipeline config");
 const ids=[...landmarkIds],adapters=new Map(),sources=[];
 for(const model of models){
  const id=model?.manifest?.modelId;
  if(adapters.has(id)||model?.manifest?.space!=="world")throw Error("invalid pipeline model");
  const adapter=createLandmarkAdapter(model);
  if(model.mapping.some(p=>!ids.includes(p.target)))throw Error("mapping outside pipeline");
  adapters.set(id,adapter);
  sources.push({modelId:id,version:model.manifest.version,license:model.manifest.license,artifactRef:model.manifest.artifactRef});
 }
 sources.sort((a,b)=>a.modelId<b.modelId?-1:a.modelId>b.modelId?1:0);
 const limits={maxDistanceM:consensus.maxDistanceM??.03,maxTimeSkew:consensus.maxTimeSkew??.005};
 if(!Number.isFinite(limits.maxDistanceM)||limits.maxDistanceM<=0||!Number.isFinite(limits.maxTimeSkew)||limits.maxTimeSkew<0)throw Error("invalid consensus settings");
 const gateConfig={landmarkIds:ids,maxSpeedMps:continuity.maxSpeedMps??6,maxGapSeconds:continuity.maxGapSeconds??.15,perLandmarkSpeed:{...continuity.perLandmarkSpeed}};
 createLandmarkContinuityGate(gateConfig);
 const orientationEnabled=orientations.length>0;
 const solver=orientationEnabled?createLandmarkPoseSolver({def,skeleton,m,edges,orientations}):createLandmarkDirectionSolver({def,skeleton,m,edges});
 function run({groups,referencePose,root}={}){
  if(!Array.isArray(groups)||!groups.length||groups.length>maxFrames||groups.length*ids.length*adapters.size>1000000||!referencePose||typeof referencePose!=="object"||Array.isArray(referencePose)||!m.finite(root,3))throw Error("invalid pipeline batch");
  skeleton.forward(referencePose,root);
  const gate=createLandmarkContinuityGate(gateConfig),frames=[],audit=[],counts={accepted:0,rejected:0,missing:0};
  for(const group of groups){
   if(!Array.isArray(group)||group.length!==adapters.size||new Set(group.map(x=>x?.modelId)).size!==adapters.size||group.some(x=>!adapters.has(x?.modelId)))throw Error("invalid model group");
   const normalized=group.map(x=>adapters.get(x.modelId).normalize(x.frame));
   const fused=compareLandmarkEvidence({frames:normalized,landmarkIds:ids,...limits,assumeCommonWorld:true});
   const checked=gate.step(fused),fit=solver.solve({frame:checked.frame,referencePose,root,assumeWorldAligned:true});
   frames.push({time:fit.time,subjectId:fit.subjectId,joints:fit.joints});
   audit.push({time:fit.time,sourceTimes:fused.sourceTimes,consensus:fused.diagnostics,continuity:checked.diagnostics,direction:fit.diagnostics});
   for(const d of Object.values(checked.diagnostics)){if(d.status==="speed-rejected")counts.rejected++;else if(d.status==="missing")counts.missing++;else counts.accepted++;}
  }
  return {frames,audit,counts,sources:sources.map(s=>({...s})),rootInferred:false,orientationFitIntegrated:orientationEnabled,identityVerified:false,captureAccuracyVerified:false,meshVerified:false};
 }
 return {run};
}

// A11g: topological mixed single-direction and two-vector fit, explicit sparse motion export.
export function createLandmarkPoseSolver({def,skeleton,m,edges=[],orientations=[]}={}){
 if(!Array.isArray(edges)||!Array.isArray(orientations)||!edges.length&&!orientations.length)throw Error("invalid pose plan");
 const defs=new Map(def.joints.map(j=>[j.id,j])),order=new Map(skeleton.order.map((id,i)=>[id,i])),plans=new Map(),I=[0,0,0,1];
 for(const e of edges){
  if(!e||plans.has(e.joint))throw Error("duplicate pose owner");
  plans.set(e.joint,{direction:createLandmarkDirectionSolver({def,skeleton,m,edges:[e]})});
 }
 for(const e of orientations){
  if(!e||plans.has(e.joint)||!order.has(e.joint)||!order.has(e.primary)||!order.has(e.secondary)||e.primary===e.secondary||defs.get(e.primary)?.parent!==e.joint||defs.get(e.secondary)?.parent!==e.joint)throw Error("invalid orientation plan");
  const j=defs.get(e.joint),a=[...defs.get(e.primary).offset],b=[...defs.get(e.secondary).offset];
  if(!m.finite(a,3)||!m.finite(b,3))throw Error("invalid orientation offsets");
  plans.set(e.joint,{primary:e.primary,secondary:e.secondary,parent:j.parent,rest:m.qnorm(j.rest??I),a,b});
 }
 const sorted=[...plans].sort((a,b)=>order.get(a[0])-order.get(b[0]));
 function solve({frame,referencePose,root,assumeWorldAligned=false}={}){
  if(assumeWorldAligned!==true||frame?.space!=="world"||frame.units!=="m"||frame.axes!=="RH_Y_UP_Z_FORWARD"||!Number.isFinite(frame.time)||frame.time<0||!frame.landmarks||typeof frame.landmarks!=="object"||Array.isArray(frame.landmarks)||!referencePose||typeof referencePose!=="object"||Array.isArray(referencePose)||!m.finite(root,3))throw Error("invalid pose frame");
  let pose={...referencePose};skeleton.forward(pose,root);
  const joints=Object.create(null),diagnostics=Object.create(null);
  const point=id=>{
   const s=Object.hasOwn(frame.landmarks,id)?frame.landmarks[id]:null;
   if(s===null)return null;
   if(s.kind==="missing"){if(s.value!==null||s.confidence!==null)throw Error("invalid missing point");return null;}
   if(!["observed","inferred"].includes(s.kind)||!m.finite(s.value,3)||!["visible","occluded","unknown"].includes(s.visibility)||s.kind==="observed"&&s.visibility!=="visible")throw Error("invalid orientation evidence");
   return s;
  };
  for(const [id,p] of sorted){
   if(p.direction){
    const r=p.direction.solve({frame,referencePose:pose,root,assumeWorldAligned:true});
    pose=r.pose;joints[id]=r.joints[id];diagnostics[id]={...r.diagnostics[id],method:"direction"};continue;
   }
   const a=point(id),b=point(p.primary),c=point(p.secondary);
   let fit=null;
   if(a&&b&&c){
    const state=skeleton.forward(pose,root);
    fit=fitLandmarkOrientation({localPrimary:p.a,localSecondary:p.b,worldPrimary:m.sub(b.value,a.value),worldSecondary:m.sub(c.value,a.value),parentRotation:p.parent===null?I:state[p.parent].rotation,restRotation:p.rest},m);
   }
   if(fit?.delta){pose[id]=[...fit.delta];joints[id]={value:[...fit.delta],kind:"inferred",confidence:null};}
   else joints[id]={value:null,kind:"missing",confidence:null};
   diagnostics[id]={method:"two-vector",reason:fit?fit.reason:"missing-endpoint",primaryResidualDeg:fit?.primaryResidualDeg??null,planeResidualDeg:fit?.planeResidualDeg??null,endpointKinds:[a?.kind??"missing",b?.kind??"missing",c?.kind??"missing"],orientationVerified:false,referenceDependent:true};
  }
  return {time:frame.time,subjectId:frame.subjectId,pose,joints,diagnostics,root:[...root],rootInferred:false,limitsApplied:false,worldRegistrationVerified:false,captureAccuracyVerified:false,meshVerified:false};
 }
 return {solve};
}
export function exportLandmarkMotionClip({result,skeleton,skeletonId,clipId,category,derivedSource}={}){
 if(!result||!Array.isArray(result.frames)||!result.frames.length||!Array.isArray(result.sources)||!derivedSource||typeof derivedSource.reference!=="string"||!derivedSource.reference.trim()||typeof derivedSource.license!=="string"||!derivedSource.license.trim())throw Error("invalid landmark export");
 const missing=()=>({value:null,kind:"missing",confidence:null,sourceId:null}),timeOrigin=result.frames[0].time,subject=result.frames[0].subjectId;
 const frames=result.frames.map(f=>{
  if(f.subjectId!==subject||!Number.isFinite(f.time)||f.time<timeOrigin||!f.joints||typeof f.joints!=="object"||Array.isArray(f.joints))throw Error("invalid export frame");
  const joints=Object.create(null);
  for(const [id,s] of Object.entries(f.joints)){
   if(s?.kind==="missing"&&s.value===null&&s.confidence===null)joints[id]=missing();
   else if(s?.kind==="inferred"&&s.confidence===null)joints[id]={value:s.value,kind:"inferred",confidence:null,sourceId:"landmark-fit"};
   else throw Error("invalid exported evidence");
  }
  return {time:f.time-timeOrigin,root:missing(),joints,contacts:{}};
 });
 const normalized=createMotionSchema(skeleton).normalizeClip({schema:"WITH_MOTION_V1",units:"m",axes:"RH_Y_UP_Z_FORWARD",rotation:"LOCAL_REST_DELTA_XYZW",timeUnit:"s",skeletonId,clipId,category,sources:[{id:"landmark-fit",kind:"derived",reference:derivedSource.reference,method:"A11 landmark pipeline",license:derivedSource.license}],frames});
 return {...normalized,timeOrigin,subjectId:subject,sourceManifests:result.sources.map(s=>({...s})),rootExported:false,captureAccuracyVerified:false};
}

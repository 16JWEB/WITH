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

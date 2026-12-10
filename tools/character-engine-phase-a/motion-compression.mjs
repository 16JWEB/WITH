// A06e: bounded inferred-only key reduction and lossless contact/missing runs.
export function compressionMath(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 function error(a,b,type){
  if(type==="root"){if(!finite(a,3)||!finite(b,3))throw Error("invalid translation");return Math.hypot(...a.map((x,i)=>x-b[i]));}
  if(type!=="rotation"||!finite(a,4)||!finite(b,4))throw Error("invalid rotation");
  const l=Math.hypot(...a),r=Math.hypot(...b);if(l<1e-12||r<1e-12||!Number.isFinite(l)||!Number.isFinite(r))throw Error("invalid norm");
  a=a.map(v=>v/l);b=b.map(v=>v/r);
  const sign=a.reduce((s,v,i)=>s+v*b[i],0)<0?-1:1;
  return 4*Math.asin(Math.min(1,Math.hypot(...a.map((v,i)=>v-sign*b[i]))/2));
 }
 function simplify(times,values,type,interp,tolerance,maxSpan){
  if(!Array.isArray(times)||!Array.isArray(values)||!times.length||times.length!==values.length||times.some((v,i)=>!Number.isFinite(v)||i>0&&v<=times[i-1])||!["root","rotation"].includes(type)||!Number.isFinite(tolerance)||tolerance<0||!Number.isFinite(maxSpan)||maxSpan<=0)throw Error("invalid simplification");
  const fn=type==="root"?interp.lerp:interp.slerp;
  const keep=new Set([0,times.length-1]),stack=[[0,times.length-1]];
  while(stack.length){
   const [a,b]=stack.pop();if(b-a<2)continue;
   const span=times[b]-times[a];let worst=-1,split=-1;
   if(span>maxSpan){split=Math.floor((a+b)/2);}
   else for(let i=a+1;i<b;i++){
    const v=fn(values[a],values[b],(times[i]-times[a])/span),e=error(values[i],v,type);
    if(e>worst){worst=e;split=i;}
   }
   if(span>maxSpan||worst>tolerance){keep.add(split);stack.push([a,split],[split,b]);}
  }
  const indices=[...keep].sort((a,b)=>a-b);let maxError=0;
  for(let k=1;k<indices.length;k++){
   const a=indices[k-1],b=indices[k];for(let i=a+1;i<b;i++)maxError=Math.max(maxError,error(values[i],fn(values[a],values[b],(times[i]-times[a])/(times[b]-times[a])),type));
  }
  return {indices,maxError};
 }
 return {error,simplify};
}
export function createMotionCompression(schema,math,interp){
 const clone=s=>({...s,value:Array.isArray(s.value)?[...s.value]:s.value});
 const same=(a,b)=>a.kind===b.kind&&a.sourceId===b.sourceId&&a.confidence===b.confidence;
 const eligible=s=>s.kind==="inferred"&&s.confidence===null;
 function encode(input,{rootTolerance=.0005,jointToleranceDeg=.25,fingerToleranceDeg=.10,maxSpan=.25,protectedTimes=[]}={}){
  const {clip}=schema.normalizeClip(input),{frames,...header}=clip,times=frames.map(f=>f.time);
  if(![rootTolerance,jointToleranceDeg,fingerToleranceDeg].every(x=>Number.isFinite(x)&&x>=0)||!Number.isFinite(maxSpan)||maxSpan<=0||!Array.isArray(protectedTimes)||!protectedTimes.every(t=>Number.isFinite(t)&&t>=0&&t<=times.at(-1)))throw Error("invalid compression settings");
  const joints=Object.keys(frames[0].joints),contacts=Object.keys(frames[0].contacts),protectedIndices=new Set([0,times.length-1]);
  for(const t of protectedTimes){let i=times.findIndex(x=>x>=t);if(i<0)i=times.length-1;protectedIndices.add(i);if(i>0)protectedIndices.add(i-1);}
  for(let i=1;i<frames.length;i++)if(contacts.some(k=>!same(frames[i-1].contacts[k],frames[i].contacts[k])||frames[i-1].contacts[k].value!==frames[i].contacts[k].value)){protectedIndices.add(i-1);protectedIndices.add(i);}
  let maxRootError=0,maxJointError=0,maxFingerError=0,retained=0,removed=0,missingSamples=0;
  const tracks=Object.create(null);
  function track(name,type,samples,tolerance){
   const runs=[];
   for(let i=0;i<samples.length;){
    const start=i,s=samples[i];i++;
    if(s.kind==="missing"){
     while(i<samples.length&&samples[i].kind==="missing")i++;
     runs.push({start,end:i-1,mode:"missing"});missingSamples+=i-start;continue;
    }
    if(eligible(s)){
     while(i<samples.length&&eligible(samples[i])&&same(s,samples[i])&&!protectedIndices.has(i)&&!protectedIndices.has(i-1))i++;
     const r=math.simplify(times.slice(start,i),samples.slice(start,i).map(v=>v.value),type,interp,tolerance,maxSpan);
     runs.push({start,end:i-1,mode:"inferred",sourceId:s.sourceId,keys:r.indices.map(k=>({index:start+k,value:[...samples[start+k].value]}))});
     retained+=r.indices.length;removed+=i-start-r.indices.length;
     if(type==="root")maxRootError=Math.max(maxRootError,r.maxError);
     else if(/^(thumb|index|middle|ring|pinky)[123][LR]$/.test(name))maxFingerError=Math.max(maxFingerError,r.maxError);
     else maxJointError=Math.max(maxJointError,r.maxError);
    }else{runs.push({start,end:start,mode:"exact",sample:clone(s)});retained++;}
   }
   tracks[name]=runs;
  }
  track("$root","root",frames.map(f=>f.root),rootTolerance);
  for(const j of joints)track(j,"rotation",frames.map(f=>f.joints[j]),(/^(thumb|index|middle|ring|pinky)[123][LR]$/.test(j)?fingerToleranceDeg:jointToleranceDeg)*Math.PI/180);
  const contactTracks=Object.fromEntries(contacts.map(k=>{
   const runs=[];for(let i=0;i<frames.length;){const start=i,s=frames[i++].contacts[k];while(i<frames.length&&same(s,frames[i].contacts[k])&&s.value===frames[i].contacts[k].value)i++;runs.push({start,end:i-1,sample:clone(s)});}return [k,runs];
  }));
  const packed={schema:"WITH_MOTION_PACK_V1",header,times,tracks,contactTracks};
  return {packed,diagnostics:{retained,removed,missingSamples,keyReduction:retained+removed?removed/(retained+removed):0,maxRootErrorM:maxRootError,maxJointErrorDeg:maxJointError*180/Math.PI,maxFingerErrorDeg:maxFingerError*180/Math.PI,protectedFrames:protectedIndices.size,referenceOnly:true}};
 }
 function decode(packed,{sourceId="with-motion-unpack-v1"}={}){
  if(!packed||packed.schema!=="WITH_MOTION_PACK_V1"||!packed.header||!Array.isArray(packed.times)||!packed.times.length||packed.times.some((t,i)=>!Number.isFinite(t)||i===0&&t!==0||i>0&&t<=packed.times[i-1])||!packed.tracks||!packed.contactTracks||typeof sourceId!=="string"||!sourceId.trim()||packed.header.sources.some(s=>s.id===sourceId))throw Error("invalid packed motion");
  const times=packed.times,frames=times.map(time=>({time,root:null,joints:Object.create(null),contacts:Object.create(null)})),missing=()=>({value:null,kind:"missing",sourceId:null,confidence:null});
  let derived=false;
  function expand(runs,assign,type){
   if(!Array.isArray(runs))throw Error("invalid runs");let next=0;
   for(const r of runs){
    if(!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start!==next||r.end<r.start||r.end>=times.length)throw Error("invalid run bounds");next=r.end+1;
    if(type==="contact"){for(let i=r.start;i<=r.end;i++)assign(i,clone(r.sample));continue;}
    if(r.mode==="missing"){for(let i=r.start;i<=r.end;i++)assign(i,missing());}
    else if(r.mode==="exact"){if(r.start!==r.end)throw Error("invalid exact run");assign(r.start,clone(r.sample));}
    else if(r.mode==="inferred"){
     const keys=r.keys;if(!Array.isArray(keys)||!keys.length||keys[0].index!==r.start||keys.at(-1).index!==r.end||keys.some((k,i)=>!Number.isInteger(k.index)||i>0&&k.index<=keys[i-1].index))throw Error("invalid keys");
     const sample=(value,id)=>({value:[...value],kind:"inferred",confidence:null,sourceId:id});
     for(let j=0;j<keys.length;j++){
      const a=keys[j];assign(a.index,sample(a.value,r.sourceId));
      if(j+1<keys.length){const b=keys[j+1],fn=type==="root"?interp.lerp:interp.slerp;
       for(let i=a.index+1;i<b.index;i++){assign(i,sample(fn(a.value,b.value,(times[i]-times[a.index])/(times[b.index]-times[a.index])),sourceId));derived=true;}
      }
     }
    }else throw Error("unknown run mode");
   }
   if(next!==times.length)throw Error("incomplete runs");
  }
  if(!Object.hasOwn(packed.tracks,"$root"))throw Error("missing root track");
  for(const [name,runs] of Object.entries(packed.tracks))expand(runs,(i,s)=>{if(name==="$root")frames[i].root=s;else frames[i].joints[name]=s;},name==="$root"?"root":"rotation");
  for(const [name,runs] of Object.entries(packed.contactTracks))expand(runs,(i,s)=>{frames[i].contacts[name]=s;},"contact");
  const sources=derived?[...packed.header.sources,{id:sourceId,kind:"derived",reference:packed.header.clipId,method:"bounded-key-reconstruction-v1",license:"inherits-source-terms; not independently verified"}]:packed.header.sources;
  return schema.normalizeClip({...packed.header,sources,frames});
 }
 return {encode,decode};
}

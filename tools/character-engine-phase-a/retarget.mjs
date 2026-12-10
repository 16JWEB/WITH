// A07a: explicit semantic mapping, rest-basis conjugation, derived provenance; no mesh or contact guarantee.
export function retargetMath(){
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const unit=q=>{if(!finite(q,4))throw Error("invalid rotation");const n=Math.hypot(...q);if(!Number.isFinite(n)||n<1e-12)throw Error("invalid norm");return q.map(v=>v/n);};
 const inv=q=>[-q[0],-q[1],-q[2],q[3]];
 function basis(sourceRest,targetRest){return unit(mul(inv(unit(targetRest)),unit(sourceRest)));}
 function convert(delta,b){b=unit(b);return unit(mul(mul(b,unit(delta)),inv(b)));}
 const rotate=(q,p)=>{if(!finite(p,3))throw Error("invalid vector");q=unit(q);return mul(mul(q,[...p,0]),inv(q)).slice(0,3);};
 return {finite,mul,unit,inv,basis,convert,rotate};
}
export function createRetargeter(sourceDef,targetDef,sourceSkeleton,targetSkeleton,math,{mapping,rootScale=[1,1,1]}={}){
 if(!Array.isArray(mapping)||!mapping.length||!math.finite(rootScale,3)||rootScale.some(v=>v<=0||v>100))throw Error("explicit mapping and valid root scale required");
 const src=new Map(sourceDef.joints.map(j=>[j.id,j])),dst=new Map(targetDef.joints.map(j=>[j.id,j])),S=sourceSkeleton.forward(),T=targetSkeleton.forward();
 const map=new Map(),reverse=new Map(),entries=[];
 for(const item of mapping){
  if(!item||!src.has(item.source)||!dst.has(item.target)||map.has(item.source)||reverse.has(item.target))throw Error("invalid or duplicate mapping");
  map.set(item.source,item.target);reverse.set(item.target,item.source);
  entries.push({source:item.source,target:item.target,basis:math.basis(S[item.source].rotation,T[item.target].rotation)});
 }
 for(const e of entries){
  const a=src.get(e.source).parent,b=dst.get(e.target).parent;
  if(a===null?b!==null:!map.has(a)||map.get(a)!==b)throw Error("mapped parent hierarchy mismatch: "+e.source);
 }
 const unmappedSource=[...src.keys()].filter(k=>!map.has(k)),unmappedTarget=[...dst.keys()].filter(k=>!reverse.has(k));
 const scale=[...rootScale];
 function pose(input={},root=[0,0,0]){
  if(!input||typeof input!=="object"||Array.isArray(input)||!math.finite(root,3))throw Error("invalid retarget pose");
  for(const [j,q] of Object.entries(input)){if(!src.has(j))throw Error("unknown source joint");math.unit(q);}
  const output=Object.create(null);
  for(const e of entries)if(Object.hasOwn(input,e.source))output[e.target]=math.convert(input[e.source],e.basis);
  return {pose:output,root:root.map((v,i)=>v*scale[i]),unmappedSource:[...unmappedSource],unmappedTarget:[...unmappedTarget],unmappedInput:Object.keys(input).filter(k=>!map.has(k)),missingMapped:entries.filter(e=>!Object.hasOwn(input,e.source)).map(e=>e.target),contactVerified:false,meshVerified:false};
 }
 function clip(input,sourceSchema,targetSchema,{targetSkeletonId,sourceId="with-retarget-v1",clipId=null}={}){
  const normalized=sourceSchema.normalizeClip(input).clip;
  if(typeof targetSkeletonId!=="string"||!targetSkeletonId.trim()||typeof sourceId!=="string"||!sourceId.trim()||normalized.sources.some(s=>s.id===sourceId)||clipId!==null&&(typeof clipId!=="string"||!clipId.trim()))throw Error("invalid target clip identifiers");
  const missing=()=>({kind:"missing",value:null,confidence:null,sourceId:null});
  const derived=value=>({kind:"inferred",value,confidence:null,sourceId});
  const frames=normalized.frames.map(f=>{
   const joints=Object.create(null);
   for(const e of entries){const s=f.joints[e.source];joints[e.target]=s.kind==="missing"?missing():derived(math.convert(s.value,e.basis));}
   return {time:f.time,root:f.root.kind==="missing"?missing():derived(f.root.value.map((v,i)=>v*scale[i])),joints,contacts:{}};
  });
  const out=targetSchema.normalizeClip({...normalized,clipId:clipId??normalized.clipId+"@"+targetSkeletonId,skeletonId:targetSkeletonId,sources:[...normalized.sources,{id:sourceId,kind:"derived",reference:normalized.clipId,method:"explicit-local-rest-basis-retarget-v1",license:"inherits-source-terms; not independently verified"}],frames});
  return {...out,retarget:{unmappedSource:[...unmappedSource],unmappedTarget:[...unmappedTarget],contactTransfer:"withheld-until-target-validation",anatomicalMappingVerified:false,meshVerified:false}};
 }
 return {pose,clip,mapping:entries.map(e=>({source:e.source,target:e.target,basis:[...e.basis]})),rootScale:[...scale],unmappedSource:[...unmappedSource],unmappedTarget:[...unmappedTarget]};
}

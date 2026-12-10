// A07b: segment-wise proportional targets, parent-frame transport, existing constrained IK.
export function proportionTargets(m,{source,target,sourceLengths,targetLengths}){
 if(![sourceLengths,targetLengths].every(v=>m.finite(v,2)&&v.every(x=>x>1e-8))||![source.origin,source.mid,source.end,target.origin].every(v=>m.finite(v,3)))throw Error("invalid limb geometry");
 const q=m.qnorm(m.mul(m.qnorm(target.parentRotation),m.inv(m.qnorm(source.parentRotation))));
 const a=m.sub(source.mid,source.origin),b=m.sub(source.end,source.mid);
 if(Math.abs(m.len(a)-sourceLengths[0])>1e-7||Math.abs(m.len(b)-sourceLengths[1])>1e-7)throw Error("source length mismatch");
 const mid=m.add(target.origin,m.scale(m.rotate(q,a),targetLengths[0]/sourceLengths[0]));
 const end=m.add(mid,m.scale(m.rotate(q,b),targetLengths[1]/sourceLengths[1]));
 return {mid,end,orientation:m.qnorm(m.mul(q,m.qnorm(source.endRotation))),reach:m.len(m.sub(end,target.origin)),segmentLengths:[...targetLengths]};
}
export function createProportionRetargeter(sourceDef,targetDef,sourceSkeleton,targetSkeleton,retarget,ik,m){
 const src=new Map(sourceDef.joints.map(j=>[j.id,j])),dst=new Map(targetDef.joints.map(j=>[j.id,j])),mapping=new Map(retarget.mapping.map(e=>[e.source,e.target]));
 function solve({pose={},root=[0,0,0],limbs=["armL","armR","legL","legR"],iterations=24}={}){
  if(!Array.isArray(limbs)||new Set(limbs).size!==limbs.length||limbs.some(k=>!["armL","armR","legL","legR"].includes(k)))throw Error("invalid limb selection");
  const seed=retarget.pose(pose,root),S=sourceSkeleton.forward(pose,root);let out=seed.pose;const diagnostics=[];
  for(const key of limbs){
   const side=key.at(-1),limb=key.slice(0,-1),[a,b,c]=(limb==="arm"?["upperArm","forearm","hand"]:["thigh","shin","foot"]).map(n=>n+side);
   if([a,b,c].some(n=>mapping.get(n)!==n||!src.has(n)||!dst.has(n)))throw Error("canonical limb mapping required");
   const T=targetSkeleton.forward(out,seed.root),sp=src.get(a).parent,tp=dst.get(a).parent;
   if(mapping.get(sp)!==tp)throw Error("parent mapping mismatch");
   const plan=proportionTargets(m,{source:{origin:S[a].position,mid:S[b].position,end:S[c].position,parentRotation:S[sp].rotation,endRotation:S[c].rotation},target:{origin:T[a].position,parentRotation:T[tp].rotation},sourceLengths:[m.len(src.get(b).offset),m.len(src.get(c).offset)],targetLengths:[m.len(dst.get(b).offset),m.len(dst.get(c).offset)]});
   // Target orientation is rest-relative, supplied by the existing retarget seed.
   const desired=T[c].rotation;
   const result=ik.solve({side,limb,target:plan.end,pole:plan.mid,pose:out,root:seed.root,endRotation:desired,iterations});
   out=result.pose;
   diagnostics.push({limb:key,target:plan.end,pole:plan.mid,residual:result.targetResidual,orientationResidualDeg:result.orientationResidualDeg,reached:result.targetReached,limitsApplied:result.limitsApplied});
  }
  return {...seed,pose:out,limbs:diagnostics,contactVerified:false,meshVerified:false};
 }
 return {solve};
}

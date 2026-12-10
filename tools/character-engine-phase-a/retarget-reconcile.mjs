// A07g: contact-priority goal reconciliation without hiding original world-space errors.
export function reconcileGoals(m,{limbTargets,digitTargets,locks,rootBefore,rootAfter,policy="world"}){
 if(!["world","root-relative"].includes(policy)||!m.finite(rootBefore,3)||!m.finite(rootAfter,3))throw Error("invalid goal policy");
 const shift=m.sub(rootAfter,rootBefore),free={},locked=[],digits={};
 const held=(side,limb)=>limb==="arm"?["palm"+side,"elbow"+side].some(k=>Object.hasOwn(locks,k)):["foot"+side,"knee"+side].some(k=>Object.hasOwn(locks,k));
 for(const [k,v] of Object.entries(limbTargets)){
  if(!["armL","armR","legL","legR"].includes(k)||!m.finite(v,3))throw Error("invalid limb goal");
  if(held(k.at(-1),k.slice(0,-1)))locked.push(k);
  else free[k]=policy==="world"?[...v]:m.add(v,shift);
 }
 for(const [side,targets] of Object.entries(digitTargets)){
  if(!["L","R"].includes(side))throw Error("invalid hand");
  if(held(side,"arm"))continue;
  digits[side]=Object.fromEntries(Object.entries(targets).map(([k,v])=>{if(!m.finite(v,3))throw Error("invalid digit goal");return [k,policy==="world"?[...v]:m.add(v,shift)];}));
 }
 return {free,locked,digits,shift,policy};
}
export function createGoalReconciler({skeleton,geometry,contact,ik,m}){
 function solve({pose={},root,rootBefore,limbTargets={},digitTargets={},locks={},floorY=0,policy="world",iterations=24,contactTolerance=.005,penetrationTolerance=.002,orientationToleranceDeg=2}={}){
  if(!Number.isInteger(iterations)||iterations<1||iterations>60||![contactTolerance,penetrationTolerance,orientationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid correction bounds");
  const goals=reconcileGoals(m,{limbTargets,digitTargets,locks,rootBefore,rootAfter:root,policy});
  const ref=skeleton.forward(pose,root),angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(m.dot(m.qnorm(a),m.qnorm(b)))))*180/Math.PI;
  function measure(p){
   const w=skeleton.forward(p,root),c=contact.sample({pose:p,root,floorY}),errors={},tipErrors={},anchorErrors={};
   for(const [k,v] of Object.entries(goals.free))errors[k]=m.len(m.sub(w[(k.startsWith("arm")?"hand":"foot")+k.at(-1)].position,v));
   for(const [side,targets] of Object.entries(goals.digits)){const g=geometry.geometry(side,p,root);for(const [f,v] of Object.entries(targets))tipErrors[f+side]=m.len(m.sub(g.tips[f],v));}
   for(const [k,a] of Object.entries(locks))anchorErrors[k]=Math.max(...a.map((v,i)=>m.len(m.sub(c[k].points[i],v))));
   return {errors,tipErrors,anchorErrors,penetration:Math.max(...Object.values(c).map(x=>x.penetration)),cost:[...Object.values(errors),...Object.values(tipErrors)].reduce((n,v)=>n+v*v,0)};
  }
  const before=measure(pose);let out={...pose},best=before;const reports=[];
  for(const [key,target] of Object.entries(goals.free)){
   const side=key.at(-1),limb=key.slice(0,-1),end=(limb==="arm"?"hand":"foot")+side,mid=(limb==="arm"?"forearm":"shin")+side,w=skeleton.forward(out,root);
   if(best.errors[key]<1e-8){reports.push({limb:key,accepted:false,reason:"already-aligned"});continue;}
   const r=ik.solve({side,limb,target,pole:w[mid].position,pose:out,root,endRotation:ref[end].rotation,iterations,poleWeight:.02});
   const v=measure(r.pose),afterWorld=skeleton.forward(r.pose,root);
   const allowed=Object.keys(before.anchorErrors).every(k=>v.anchorErrors[k]<=Math.max(before.anchorErrors[k],contactTolerance)+1e-9)&&v.penetration<=Math.max(before.penetration,penetrationTolerance)+1e-9&&angle(afterWorld[end].rotation,ref[end].rotation)<=orientationToleranceDeg+1e-8&&Object.keys(best.errors).every(k=>v.errors[k]<=best.errors[k]+1e-9)&&Object.keys(best.tipErrors).every(k=>v.tipErrors[k]<=best.tipErrors[k]+1e-9);
   const accepted=allowed&&v.cost<best.cost-1e-13;
   reports.push({limb:key,accepted,reason:accepted?"improved":"guard-or-no-improvement",beforeM:best.errors[key],candidateM:v.errors[key]});
   if(accepted){out=r.pose;best=v;}
  }
  return {pose:out,root:[...root],goals,before,after:best,reports,meshVerified:false,contactForceVerified:false};
 }
 return {solve};
}

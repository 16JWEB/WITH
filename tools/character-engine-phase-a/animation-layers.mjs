// A08d: deterministic priority layering, reference-relative additive local rotations, explicit root ownership.
export function createAnimationLayers(skeleton,m,interp){
 const ids=new Set(skeleton.order),validWeight=w=>Number.isFinite(w)&&w>=0&&w<=1;
 const validateFrame=f=>{
  if(!f||!m.finite(f.root,3)||!f.pose||typeof f.pose!=="object"||Array.isArray(f.pose))throw Error("invalid layer frame");
  for(const [j,q] of Object.entries(f.pose)){if(!ids.has(j))throw Error("unknown layer joint");m.qnorm(q);}
 };
 function compose(base,{layers=[],protectedJoints=[],missingPolicy="reject"}={}){
  validateFrame(base);
  if(!Array.isArray(layers)||layers.length>32||!Array.isArray(protectedJoints)||protectedJoints.some(j=>!ids.has(j))||new Set(protectedJoints).size!==protectedJoints.length||!["reject","preserve-base"].includes(missingPolicy))throw Error("invalid layer options");
  const seen=new Set(),protectedSet=new Set(protectedJoints);
  const sorted=layers.map(l=>{
   if(!l||typeof l.id!=="string"||!l.id.trim()||seen.has(l.id)||!Number.isInteger(l.priority)||Math.abs(l.priority)>10000||!["override","additive"].includes(l.mode)||!validWeight(l.weight)||!validWeight(l.rootWeight??0)||!l.mask||typeof l.mask!=="object"||Array.isArray(l.mask)||Object.entries(l.mask).some(([j,w])=>!ids.has(j)||!validWeight(w)))throw Error("invalid layer");
   seen.add(l.id);validateFrame(l.frame);
   if(l.mode==="additive")validateFrame(l.reference);
   if(l.mode==="additive"&&(l.rootWeight??0)>0)throw Error("additive root not supported");
   return l;
  }).sort((a,b)=>a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
  const roots=sorted.filter(l=>l.weight*(l.rootWeight??0)>0);
  if(roots.length>1)throw Error("explicit single root owner required");
  const pose=Object.fromEntries(Object.entries(base.pose).map(([j,q])=>[j,m.qnorm(q)])),owners=Object.create(null),reports=[];
  let root=[...base.root];const I=[0,0,0,1];
  for(const l of sorted){
   const applied=[],missing=[],blocked=[];
   for(const j of ids){
    const w=(Object.hasOwn(l.mask,j)?l.mask[j]:0)*l.weight;
    if(!w)continue;
    if(protectedSet.has(j)){blocked.push(j);continue;}
    if(!Object.hasOwn(pose,j)||!Object.hasOwn(l.frame.pose,j)||l.mode==="additive"&&!Object.hasOwn(l.reference.pose,j)){
     missing.push(j);if(missingPolicy==="reject")throw Error("missing layer channel "+l.id+"/"+j);continue;
    }
    const target=m.qnorm(l.frame.pose[j]);
    if(l.mode==="override")pose[j]=interp.slerp(pose[j],target,w);
    else{
     const delta=m.qnorm(m.mul(m.inv(m.qnorm(l.reference.pose[j])),target));
     pose[j]=m.qnorm(m.mul(pose[j],interp.slerp(I,delta,w)));
    }
    (owners[j]??=[]).push({id:l.id,weight:w,mode:l.mode});applied.push(j);
   }
   if(l.weight*(l.rootWeight??0)>0)root=interp.lerp(root,l.frame.root,l.weight*l.rootWeight);
   reports.push({id:l.id,priority:l.priority,mode:l.mode,applied,missing,blocked});
  }
  return {pose,root,owners,reports,rootOwner:roots[0]?.id??null,contactVerified:false,meshVerified:false,jointLimitsVerified:false};
 }
 return {compose};
}

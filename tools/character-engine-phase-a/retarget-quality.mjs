// A07f: end-to-end synthetic retarget pipeline and final-state quality audit.
export function retargetQualityMath(){
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 function errors(pairs){
  if(!Array.isArray(pairs)||pairs.some(p=>!Array.isArray(p)||p.length!==2||!p.every(finite)))throw Error("invalid point pairs");
  const values=pairs.map(([a,b])=>Math.hypot(...a.map((x,i)=>x-b[i])));
  return {count:values.length,maxM:values.length?Math.max(...values):null,rmsM:values.length?Math.hypot(...values)/Math.sqrt(values.length):null};
 }
 function assess(metrics,limits){
  const failures=[],unmeasured=[];
  for(const [key,limit] of Object.entries(limits)){
   if(!Number.isFinite(limit)||limit<0)throw Error("invalid audit limit");
   const value=metrics[key];
   if(value===null||value===undefined){unmeasured.push(key);continue;}
   if(!Number.isFinite(value)||value<0)throw Error("invalid audit metric");
   if(value>limit+1e-10)failures.push({metric:key,value,limit});
  }
  return {status:failures.length?"out-of-tolerance":unmeasured.length?"incomplete":"within-tolerance",failures,unmeasured};
 }
 return {errors,assess};
}
export function createRetargetQuality({targetDef,targetSkeleton,targetGeometry,bodyContact,math,m}){
 const limbs={armL:"handL",armR:"handR",legL:"footL",legR:"footR"};
 function audit({pose={},root=[0,0,0],limbTargets={},digitTargets={},locks={},floorY=0,limits={boneM:1e-7,limbM:.01,digitM:.005,contactM:.005,penetrationM:.005}}={}){
  if(!m.finite(root,3)||!Number.isFinite(floorY)||Object.keys(limbTargets).some(k=>!Object.hasOwn(limbs,k))||Object.keys(digitTargets).some(k=>!["L","R"].includes(k))||Object.keys(locks).some(k=>!bodyContact.ids.includes(k)))throw Error("invalid audit request");
  const w=targetSkeleton.forward(pose,root),contact=bodyContact.sample({pose,root,floorY});
  const bone=targetDef.joints.filter(j=>j.parent!==null).map(j=>Math.abs(m.len(m.sub(w[j.id].position,w[j.parent].position))-m.len(j.offset)));
  const limbPairs=Object.entries(limbTargets).map(([k,v])=>[w[limbs[k]].position,v]),digitPairs=[],contactPairs=[];
  for(const [side,targets] of Object.entries(digitTargets)){
   const g=targetGeometry.geometry(side,pose,root);
   for(const [f,v] of Object.entries(targets)){if(!Object.hasOwn(g.tips,f))throw Error("unknown digit");digitPairs.push([g.tips[f],v]);}
  }
  for(const [k,points] of Object.entries(locks)){
   if(!Array.isArray(points)||points.length!==2)throw Error("invalid lock");
   for(let i=0;i<2;i++)contactPairs.push([contact[k].points[i],points[i]]);
  }
  const residuals={boneM:bone.length?Math.max(...bone):null,limbM:math.errors(limbPairs).maxM,digitM:math.errors(digitPairs).maxM,contactM:math.errors(contactPairs).maxM,penetrationM:Math.max(...Object.values(contact).map(c=>c.penetration))};
  const supported=new Set(Object.keys(residuals));if(Object.keys(limits).some(k=>!supported.has(k)))throw Error("unknown quality limit");
  return {residuals,limb:math.errors(limbPairs),digit:math.errors(digitPairs),contact:math.errors(contactPairs),...math.assess(residuals,limits),meshVerified:false,dynamicBalanceVerified:false,captureAccuracyVerified:false};
 }
 return {audit};
}
export function createRetargetPipeline({proportions,fingers,contact,adaptation,quality,reconciler=null}){
 function step({time,sourcePose={},sourceRoot=[0,0,0],limbs=["armL","armR","legL","legR"],activeDigits={},contacts={},floorY=0,cut=false,adaptationRequests=[],limbIterations=12,digitIterations=6,contactIterations=4,maxRootShift=.12,limits,goalPolicy="world",worldAnchored=[]}={}){
  if(!Number.isFinite(time)||!activeDigits||typeof activeDigits!=="object"||Array.isArray(activeDigits)||Object.keys(activeDigits).some(k=>!["L","R"].includes(k)))throw Error("invalid pipeline request");
  const p=proportions.solve({pose:sourcePose,root:sourceRoot,limbs,iterations:limbIterations});
  let pose=p.pose;const digitTargets={},fingerStages={};
  for(const side of ["L","R"]){
   if(!Object.hasOwn(activeDigits,side))continue;
   const r=fingers.solve({side,sourcePose,sourceRoot,targetPose:pose,targetRoot:p.root,active:activeDigits[side],iterations:digitIterations});
   pose=r.pose;digitTargets[side]=r.targets;fingerStages[side]={initialCost:r.initialCost,cost:r.cost,proxyPenetrationM:r.after.maxPenetration};
  }
  const limbTargets=Object.fromEntries(p.limbs.map(v=>[v.limb,v.target]));
  const pre=quality.audit({pose,root:p.root,limbTargets,digitTargets,floorY,limits});
  const c=contact.step({time,pose,root:p.root,contacts,floorY,cut,maxRootShift,iterations:contactIterations});
  const correction=reconciler?.solve({pose:c.pose,root:c.root,rootBefore:p.root,limbTargets,digitTargets,locks:c.locks,floorY,policy:goalPolicy,worldAnchored});
  const a=adaptation.apply({pose:correction?.pose??c.pose,root:c.root,requests:adaptationRequests,protectedContacts:Object.keys(c.locks),floorY,mode:"faithful"});
  const goalAudit=correction?quality.audit({pose:a.pose,root:a.root,limbTargets:correction.goals.free,digitTargets:correction.goals.digits,locks:c.locks,floorY,limits}):null;
  const final=quality.audit({pose:a.pose,root:a.root,limbTargets,digitTargets,locks:c.locks,floorY,limits});
  return {pose:a.pose,root:a.root,preContactAudit:pre,finalAudit:final,goalAudit,reconciliation:correction?{goals:correction.goals,before:correction.before,after:correction.after,reports:correction.reports,reachBoundsM:correction.reachBoundsM}:null,stages:{limbs:p.limbs,fingers:fingerStages,contact:{phases:c.phases,locks:c.locks,rootShiftM:c.rootShiftM,allContactsReached:c.allContactsReached},adaptation:a.reports},unmappedTarget:p.unmappedTarget,missingMapped:p.missingMapped,meshVerified:false,sourceAccuracyVerified:false};
 }
 return {step,reset:()=>contact.reset()};
}

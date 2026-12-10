// A07e: explicit bounded profile adaptation, faithful core by default and cumulative endpoint guards.
export function adaptationMath(m,interp){
 const D=Math.PI/180;
 function angle(a,b){
  a=m.qnorm(a);b=m.qnorm(b);const sign=m.dot(a,b)<0?-1:1;
  return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,sign)))/2))/D;
 }
 function bounded(a,b,strength,maxDeg){
  if(!Number.isFinite(strength)||strength<0||strength>1||!Number.isFinite(maxDeg)||maxDeg<0||maxDeg>180)throw Error("invalid adaptation bounds");
  const d=angle(a,b),t=d<1e-10?0:Math.min(strength,maxDeg/d);
  const q=interp.slerp(a,b,t);
  return {q,deltaDeg:angle(a,q),requestedDeg:d,limited:t<strength&&d>1e-10};
 }
 function gate(before,after,{positionTolerance,rotationTolerance,penetrationTolerance}){
  return Object.keys(before.joints).every(k=>after.joints[k]&&after.joints[k].positionM<=positionTolerance+1e-9&&after.joints[k].rotationDeg<=rotationTolerance+1e-9)&&after.penetration<=Math.max(before.penetration,penetrationTolerance)+1e-9;
 }
 return {angle,bounded,gate};
}
export function createCharacterAdaptation(def,skeleton,body,math,m,contact=null){
 const I=[0,0,0,1],ids=new Set(skeleton.order),extensions=new Set(skeleton.order.filter(j=>/^(ear[123][LR]|tail[12])$/.test(j)));
 const allowed=new Set([...Object.keys(body.rules),...extensions]);
 const defaults=["head","handL","handR","footL","footR",...skeleton.order.filter(j=>/^(thumb|index|middle|ring|pinky)3[LR]$/.test(j))];
 function apply({pose={},root=[0,0,0],mode="faithful",requests=[],protectedJoints=defaults,protectedContacts=[],floorY=0,positionTolerance=.003,rotationTolerance=1,penetrationTolerance=.002}={}){
  if(!["faithful","expressive"].includes(mode)||!m.finite(root,3)||!Array.isArray(requests)||!Array.isArray(protectedJoints)||new Set(protectedJoints).size!==protectedJoints.length||protectedJoints.some(j=>!ids.has(j))||!Array.isArray(protectedContacts)||new Set(protectedContacts).size!==protectedContacts.length||protectedContacts.some(j=>!contact?.ids.includes(j))||!Number.isFinite(floorY)||![positionTolerance,rotationTolerance,penetrationTolerance].every(v=>Number.isFinite(v)&&v>=0))throw Error("invalid adaptation request");
  const seen=new Set();
  for(const r of requests){
   if(!r||!allowed.has(r.joint)||seen.has(r.joint)||!m.finite(r.rotation,4)||!Number.isFinite(r.strength??1)||(r.strength??1)<0||(r.strength??1)>1||!Number.isFinite(r.maxDeg??5)||(r.maxDeg??5)<0||(r.maxDeg??5)>45)throw Error("invalid adaptation channel");
   m.qnorm(r.rotation);seen.add(r.joint);
  }
  const reference=skeleton.forward(pose,root),baseContact=contact?.sample({pose,root,floorY}),result={...pose},reports=[];
  function measure(p){
   const w=skeleton.forward(p,root),joints=Object.fromEntries(protectedJoints.map(j=>[j,{positionM:m.len(m.sub(w[j].position,reference[j].position)),rotationDeg:math.angle(w[j].rotation,reference[j].rotation)}]));
   const c=contact?.sample({pose:p,root,floorY}),contactErrors=Object.fromEntries(protectedContacts.map(j=>[j,Math.max(...c[j].points.map((v,i)=>m.len(m.sub(v,baseContact[j].points[i]))))]));
   return {joints,contactErrors,penetration:c?Math.max(...Object.values(c).map(v=>v.penetration)):0};
  }
  const before=measure(pose);
  for(const r of requests){
   const j=r.joint;
   if(mode==="faithful"&&!extensions.has(j)){reports.push({joint:j,accepted:false,reason:"faithful-core-protected"});continue;}
   if(protectedJoints.includes(j)){reports.push({joint:j,accepted:false,reason:"explicitly-protected"});continue;}
   const prior=pose[j]??I,requested=m.qnorm(r.rotation),cap=r.maxDeg??5;
   let accepted=false;
   for(const factor of [1,.5,.25,.125]){
    const b=math.bounded(prior,requested,(r.strength??1)*factor,cap),q=extensions.has(j)?b.q:body.constrain(j,b.q).q,delta=math.angle(prior,q);
    if(delta>cap+1e-7||delta<1e-8)continue;
    const candidate={...result,[j]:q},after=measure(candidate);
    if(math.gate(before,after,{positionTolerance,rotationTolerance,penetrationTolerance})&&Object.values(after.contactErrors).every(x=>x<=positionTolerance+1e-9)){
     result[j]=q;reports.push({joint:j,accepted:true,deltaDeg:delta,factor});accepted=true;break;
    }
   }
   if(!accepted)reports.push({joint:j,accepted:false,reason:"guard-or-no-change"});
  }
  return {pose:result,root:[...root],mode,reports,diagnostics:measure(result),profile:def.profile,contactProxyChecked:!!contact,meshVerified:false,styleQualityVerified:false};
 }
 return {apply,extensions:[...extensions]};
}

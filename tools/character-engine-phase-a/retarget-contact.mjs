// A07d: explicit target-native contact anchors and guarded static balance.
export function contactTransferMath(){
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 function anchor(points,floorY){
  if(!Array.isArray(points)||points.length!==2||!points.every(finite)||!Number.isFinite(floorY))throw Error("invalid markers");
  const dy=floorY-Math.min(...points.map(p=>p[1]));
  return {points:points.map(p=>[p[0],p[1]+dy,p[2]]),dy};
 }
 function transition(previous,state,points,floorY,{reset=false}={}){
  if(!["planted","released","missing"].includes(state))throw Error("invalid evidence");
  if(state!=="planted")return {lock:null,phase:state==="missing"?"unknown":"released"};
  if(previous&&!reset)return {lock:previous.map(p=>[...p]),phase:"held"};
  return {lock:anchor(points,floorY).points,phase:"acquired"};
 }
 function gate(before,after,{tolerance,rootShift,maxRootShift,penetrationBefore,penetrationAfter}){
  return Number.isFinite(rootShift)&&rootShift<=maxRootShift+1e-9&&Number.isFinite(penetrationAfter)&&penetrationAfter<=Math.max(tolerance,penetrationBefore)+1e-9&&Object.keys(before).every(k=>Number.isFinite(after[k])&&after[k]<=Math.max(tolerance,before[k])+1e-9);
 }
 return {anchor,transition,gate};
}
export function createContactRetargeter({targetSkeleton,bodyContact,weightShift,m,transfer=contactTransferMath()}){
 let last=null,lastFloor=null,locks={},feet={};
 const copy=x=>JSON.parse(JSON.stringify(x));
 function reset(){last=null;lastFloor=null;locks={};feet={};}
 function step({time,pose={},root=[0,0,0],contacts={},floorY=0,cut=false,maxGap=.25,maxRootShift=.12,tolerance=.005,iterations=8,balance=true}={}){
  if(!Number.isFinite(time)||last!==null&&time<=last||!m.finite(root,3)||!Number.isFinite(floorY)||typeof cut!=="boolean"||typeof balance!=="boolean"||![maxGap,maxRootShift,tolerance].every(v=>Number.isFinite(v)&&v>=0)||maxGap===0||maxRootShift>2||!Number.isInteger(iterations)||iterations<1||iterations>20||!contacts||typeof contacts!=="object"||Array.isArray(contacts)||Object.entries(contacts).some(([k,v])=>!bodyContact.ids.includes(k)||!["planted","released","missing"].includes(v)))throw Error("invalid transfer frame");
  const discontinuity=cut||last!==null&&(time-last>maxGap||floorY!==lastFloor);
  const seed=bodyContact.sample({pose,root,floorY}),world=targetSkeleton.forward(pose,root),next={},nextFeet={},phases={};
  for(const id of bodyContact.ids){
   const previous=discontinuity?null:locks[id],v=transfer.transition(previous,contacts[id]??"missing",seed[id].points,floorY);
   phases[id]=v.phase;if(!v.lock)continue;next[id]=v.lock;
   if(id.startsWith("foot")){
    const side=id.at(-1);
    if(previous&&feet[side])nextFeet[side]=copy(feet[side]);
    else{const a=transfer.anchor(seed[id].points,floorY),f=world[id];nextFeet[side]={ankle:m.add(f.position,[0,a.dy,0]),rotation:[...f.rotation],sole:copy(v.lock)};}
   }
  }
  const measure=(p,r)=>{
   const samples=bodyContact.sample({pose:p,root:r,floorY}),errors=Object.fromEntries(Object.entries(next).map(([k,a])=>[k,Math.max(...a.map((v,i)=>m.len(m.sub(samples[k].points[i],v))))]));
   return {errors,penetration:Math.max(...Object.values(samples).map(s=>s.penetration))};
  };
  const before=measure(pose,root),keys=Object.keys(next);let out={pose,root:[...root]},stage="no-confirmed-contact",balanceResult=null;
  if(keys.length){
   out=bodyContact.solve({pose,root,floorY,locks:next,maxRootShift,iterations,tolerance,footTolerance:tolerance});stage="contact-solved";
   if(balance&&weightShift&&keys.every(k=>k.startsWith("foot"))){
    const prior=measure(out.pose,out.root),remaining=Math.max(0,maxRootShift-m.len(m.sub(out.root,root)));
    const b=weightShift.solve({pose:out.pose,root:out.root,locks:nextFeet,floorY,maxRootShift:remaining,lockTolerance:tolerance,iterations:Math.min(iterations,8),limbIterations:8});
    const after=measure(b.pose,b.root),accepted=transfer.gate(prior.errors,after.errors,{tolerance,rootShift:m.len(m.sub(b.root,root)),maxRootShift,penetrationBefore:prior.penetration,penetrationAfter:after.penetration});
    balanceResult={accepted,status:b.status,staticMarginM:b.after?.support?.signedMarginM??null};
    if(accepted){out=b;stage="contact-and-static-balance";}
   }
  }
  const after=measure(out.pose,out.root);last=time;lastFloor=floorY;locks=next;feet=nextFeet;
  return {pose:out.pose,root:[...out.root],phases,locks:copy(next),before:before.errors,after:after.errors,penetrationBeforeM:before.penetration,penetrationAfterM:after.penetration,rootShiftM:m.len(m.sub(out.root,root)),allContactsReached:keys.length>0&&keys.every(k=>after.errors[k]<=tolerance),stage,balanceResult,discontinuity,dynamicBalanceVerified:false,meshVerified:false,sourceContactAccuracyVerified:false};
 }
 return {step,reset};
}

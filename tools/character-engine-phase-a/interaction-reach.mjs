// A09b: guarded constrained reach with explicit stance and bounded root correction.
export function createInteractionReach({skeleton,frames,fullIK,bodyContact,m}){
 function solve({pose={},root=[0,0,0],requests,stance=[],floorY=0,maxRootShift=.12,contactTolerance=.005,positionTolerance=.005,rotationToleranceDeg=3,iterations=5,limbIterations=12}={}){
  if(!m.finite(root,3)||!Number.isFinite(floorY)||!Array.isArray(requests)||requests.length<1||requests.length>2||new Set(requests.map(r=>r?.side)).size!==requests.length||requests.some(r=>!r||!["L","R"].includes(r.side)||!["contact","approach"].includes(r.stage??"contact"))||!Array.isArray(stance)||new Set(stance).size!==stance.length||stance.some(s=>!["L","R"].includes(s))||![maxRootShift,contactTolerance,positionTolerance,rotationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0)||maxRootShift>2||!Number.isInteger(iterations)||iterations<1||iterations>20||!Number.isInteger(limbIterations)||limbIterations<1||limbIterations>60)throw Error("invalid reach request");
  const w=skeleton.forward(pose,root),initialContact=bodyContact.sample({pose,root,floorY});
  const goals=requests.map(r=>{const f=frames.resolve(r);return {side:r.side,stage:r.stage??"contact",goal:r.stage==="approach"?f.approach:f.goal,contact:f.contact,offset:r.effectorOffset??{position:[0,0,0],rotation:[0,0,0,1]},pole:r.pole??m.add(w["forearm"+r.side].position,[0,0,.1])};});
  const targets=goals.map(g=>({side:g.side,limb:"arm",target:g.goal.position,endRotation:g.goal.rotation,pole:g.pole}));
  for(const side of stance){const f=w["foot"+side];targets.push({side,limb:"leg",target:f.position,endRotation:f.rotation,pole:m.add(w["shin"+side].position,[0,0,.1]),weight:8});}
  const angle=(a,b)=>{a=m.qnorm(a);b=m.qnorm(b);return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,m.dot(a,b)<0?-1:1)))/2))*180/Math.PI;};
  function measure(p,r){
   const world=skeleton.forward(p,r),samples=bodyContact.sample({pose:p,root:r,floorY}),hands={},feet={};
   for(const g of goals){const f=world["hand"+g.side];hands[g.side]={positionM:m.len(m.sub(f.position,g.goal.position)),rotationDeg:angle(f.rotation,g.goal.rotation),contactResidual:frames.measure(f,g.offset,g.contact)};}
   for(const side of stance){const k="foot"+side;feet[side]=Math.max(...samples[k].points.map((v,i)=>m.len(m.sub(v,initialContact[k].points[i]))));}
   const penetrationM=Math.max(...Object.values(samples).map(s=>s.penetration)),shift=m.len(m.sub(r,root));
   const cost=Object.values(hands).reduce((a,v)=>a+v.positionM**2+(.001*v.rotationDeg)**2,0);
   return {hands,feet,penetrationM,rootShiftM:shift,cost};
  }
  const before=measure(pose,root);let best={pose,root:[...root],metrics:before};const reports=[];
  const shared=["pelvis","spine","spine2","chest","upperChest",...goals.flatMap(g=>["clavicle"+g.side,"scapula"+g.side])];
  for(const config of [{name:"limbs",shared:[],maxRootShift:0},{name:"torso",shared,maxRootShift:0},{name:"bounded-root",shared,maxRootShift}]){
   if(config.name==="bounded-root"&&!maxRootShift)continue;
   const r=fullIK.solve({targets,pose,root,shared:config.shared,maxRootShift:config.maxRootShift,iterations,limbIterations});
   const v=measure(r.pose,r.root),safe=v.rootShiftM<=maxRootShift+1e-9&&v.penetrationM<=Math.max(before.penetrationM,contactTolerance)+1e-9&&Object.values(v.feet).every(x=>x<=contactTolerance+1e-9);
   const accepted=safe&&v.cost<best.metrics.cost-1e-12&&Object.keys(v.hands).every(k=>v.hands[k].positionM<=best.metrics.hands[k].positionM+1e-9);
   reports.push({stage:config.name,accepted,safe,metrics:v});
   if(accepted)best={pose:r.pose,root:[...r.root],metrics:v};
  }
  const reached=Object.values(best.metrics.hands).every(v=>v.positionM<=positionTolerance&&v.rotationDeg<=rotationToleranceDeg);
  return {...best,before,reports,goals,allTargetsReached:reached,stanceWithinTolerance:Object.values(best.metrics.feet).every(v=>v<=contactTolerance),repositionRequired:!reached,meshVerified:false,collisionVerified:false,dynamicBalanceVerified:false};
 }
 return {solve};
}

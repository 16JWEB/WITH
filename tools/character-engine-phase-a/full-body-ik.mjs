// A03c: bounded multi-chain coordination with shared pelvis/torso and world root; geometric only.
export function createFullBodyIK(def,skeleton,limbIK,body,math,projectHand){
 const I=[0,0,0,1],D=Math.PI/180,defs=new Map(def.joints.map(j=>[j.id,j])),sharedAllowed=["pelvis","spine","spine2","chest","upperChest","clavicleL","clavicleR","scapulaL","scapulaR"];
 const {finite,add,sub,scale,len,dot,mul,qnorm}=math;
 const aa=(axis,degrees)=>[...axis.map(v=>v*Math.sin(degrees*D/2)),Math.cos(degrees*D/2)];
 const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(dot(qnorm(a),qnorm(b)))));
 const chain=(side,limb)=>(limb==="arm"?["upperArm","forearm","hand"]:["thigh","shin","foot"]).map(n=>n+side);
 function solve({targets,pose={},root=[0,0,0],shared=["pelvis","spine","chest"],maxRootShift=0,iterations=6,limbIterations=12,positionWeight=1,orientationWeight=.05,postureWeight=.001}={}){
  if(!Array.isArray(targets)||!targets.length||targets.length>4||!finite(root,3)||!Array.isArray(shared)||new Set(shared).size!==shared.length||shared.some(n=>!sharedAllowed.includes(n)||!defs.has(n))||!Number.isInteger(iterations)||iterations<1||iterations>20||!Number.isInteger(limbIterations)||limbIterations<1||limbIterations>60||![maxRootShift,positionWeight,orientationWeight,postureWeight].every(x=>Number.isFinite(x)&&x>=0)||positionWeight===0||maxRootShift>10)throw Error("invalid full body IK settings");
  const seen=new Set(),tasks=targets.map(t=>{
   if(!t||!["L","R"].includes(t.side)||!["arm","leg"].includes(t.limb)||!finite(t.target,3)||!finite(t.pole,3)||!Number.isFinite(t.weight??1)||(t.weight??1)<=0)throw Error("invalid target");
   const key=t.limb+t.side;if(seen.has(key))throw Error("duplicate limb target");seen.add(key);
   const ids=chain(t.side,t.limb),length=len(defs.get(ids[1]).offset)+len(defs.get(ids[2]).offset);
   return {key,side:t.side,limb:t.limb,target:[...t.target],pole:[...t.pole],endRotation:t.endRotation==null?null:qnorm(t.endRotation),weight:t.weight??1,ids,length};
  });
  const owned=new Set([...shared,...tasks.flatMap(t=>t.ids)]),prior={...pose};
  const project=(n,q)=>{
   const t=tasks.find(t=>t.limb==="arm"&&(t.ids[1]===n||t.ids[2]===n));
   return t?projectHand(t.side,n.startsWith("forearm")?"forearm":"hand",q):body.constrain(n,q).q;
  };
  for(const n of owned)prior[n]=project(n,pose[n]??I);
  const origin=[...root],scaleRef=tasks.reduce((s,t)=>s+t.length,0)/tasks.length;
  const boundedRoot=r=>{const v=sub(r,origin),l=len(v);return l>maxRootShift?add(origin,scale(v,maxRootShift/l)):[...r];};
  function evaluate(p,r){
   const w=skeleton.forward(p,r),residuals=Object.create(null);let taskCost=0,regularization=0;
   for(const t of tasks){
    const end=w[t.ids[2]],error=len(sub(end.position,t.target)),orientation=t.endRotation===null?null:angle(end.rotation,t.endRotation);
    const reached=error<=t.length*.005;
    residuals[t.key]={positionM:error,orientationDeg:orientation===null?null:orientation/D,positionReached:reached,orientationReached:orientation===null?null:orientation<=D};
    taskCost+=t.weight*(positionWeight*(error/t.length)**2+orientationWeight*(orientation??0)**2);
   }
   for(const n of owned)regularization+=(angle(prior[n],p[n])/Math.PI)**2;
   regularization+=(len(sub(r,origin))/scaleRef)**2;
   return {pose:p,root:r,w,residuals,taskCost,cost:taskCost+postureWeight*regularization};
  }
  const initial=evaluate(prior,origin);let best=initial;
  const trace=[best.cost];
  const accept=v=>{if(v.cost<best.cost-1e-13){best=v;return true;}return false;};
  function refineLimbs(state){
   let p=state.pose;
   // Limb chains are disjoint; shared torso/root is held fixed during this sweep.
   for(const t of tasks){
    const r=limbIK.solve({side:t.side,limb:t.limb,target:t.target,pole:t.pole,pose:p,root:state.root,endRotation:t.endRotation,iterations:limbIterations});
    p=r.pose;
   }
   return evaluate(p,state.root);
  }
  // Try a shared translation before bending individual limbs; avoids consuming limb freedom for a common offset.
  if(maxRootShift>0){
   let move=[0,0,0],weight=0;
   for(const t of tasks){const w=t.weight/(t.length*t.length);move=add(move,scale(sub(t.target,initial.w[t.ids[2]].position),w));weight+=w;}
   accept(evaluate(initial.pose,boundedRoot(add(origin,scale(move,1/weight)))));
  }
  accept(refineLimbs(best));
  for(let pass=0;pass<iterations;pass++){
   if(maxRootShift>0){
    let move=[0,0,0],weight=0;
    for(const t of tasks){const v=sub(t.target,best.w[t.ids[2]].position),w=t.weight/(t.length*t.length);move=add(move,scale(v,w));weight+=w;}
    const proposal=evaluate(best.pose,boundedRoot(add(best.root,scale(move,1/weight))));
    accept(proposal);accept(refineLimbs(proposal));
    const step=maxRootShift*.5*Math.pow(.6,pass);
    for(const axis of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1])accept(evaluate(best.pose,boundedRoot(add(best.root,scale(axis,sign*step)))));
   }
   const step=12*Math.pow(.65,pass);
   for(const n of shared)for(const axis of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1]){
    const q=project(n,mul(best.pose[n],aa(axis,sign*step)));
    accept(evaluate({...best.pose,[n]:q},best.root));
   }
   accept(refineLimbs(best));trace.push(best.cost);
  }
  return {pose:best.pose,root:best.root,residuals:best.residuals,initialCost:initial.cost,cost:best.cost,taskCost:best.taskCost,costTrace:trace,rootShift:len(sub(best.root,origin)),allTargetsReached:Object.values(best.residuals).every(r=>r.positionReached&&r.orientationReached!==false),limitScope:[...owned],balanceVerified:false,collisionVerified:false,meshVerified:false};
 }
 return {solve};
}

// A04c: kinematic COM correction with bounded root and hard per-foot residual gates. Not dynamics.
export function balancePriority(candidate,best,epsilon=1e-10){
 // Hard non-regression on each planted foot, then static support, then posture cost.
 if(!candidate||!best||!Array.isArray(candidate.locks)||!Array.isArray(best.locks)||candidate.locks.length!==best.locks.length)return false;
 if(candidate.locks.some((v,i)=>v>best.caps[i]+epsilon))return false;
 if(candidate.penetration>best.penetrationCap+epsilon)return false;
 if(candidate.supportValid!==true)return false;
 return candidate.cost<best.cost-epsilon;
}
export function createWeightShift(def,skeleton,fullIK,body,estimator,m,priority=balancePriority){
 const I=[0,0,0,1],D=Math.PI/180,p=def.proportions,allowed=["pelvis","spine","spine2","chest","upperChest"];
 const {add,sub,scale,len,dot,mul,qnorm,rotate,finite}=m;
 const aa=(a,d)=>[...a.map(v=>v*Math.sin(d*D/2)),Math.cos(d*D/2)],angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(dot(qnorm(a),qnorm(b)))));
 function solve({pose={},root=[0,0,0],locks={},floorY=0,maxRootShift=.12,lockTolerance=.005,maxAngleChange=25,marginGoal=.008,iterations=8,limbIterations=12,shared=["pelvis","spine","chest"],massWeights={},postureWeight=.0001}={}){
  if(!finite(root,3)||!Number.isFinite(floorY)||![maxRootShift,lockTolerance,maxAngleChange,marginGoal,postureWeight].every(x=>Number.isFinite(x)&&x>=0)||maxRootShift>2||maxAngleChange>90||!Number.isInteger(iterations)||iterations<1||iterations>20||!Number.isInteger(limbIterations)||limbIterations<1||limbIterations>60||!Array.isArray(shared)||new Set(shared).size!==shared.length||shared.some(n=>!allowed.includes(n))||!locks||typeof locks!=="object"||Array.isArray(locks)||Object.keys(locks).some(s=>!["L","R"].includes(s)))throw Error("invalid balance settings");
  const origin=[...root],prior={...pose},w=skeleton.forward(prior,root),tasks=[];
  for(const side of ["L","R"]){
   if(!Object.hasOwn(locks,side))continue;
   const l=locks[side];
   if(!l||!finite(l.ankle,3)||!finite(l.rotation,4)||!Array.isArray(l.sole)||l.sole.length!==2||!l.sole.every(v=>finite(v,3)))throw Error("invalid foot lock");
   const rotation=qnorm(l.rotation),markers=[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>add(l.ankle,rotate(rotation,v)));
   if(markers.some((v,i)=>len(sub(v,l.sole[i]))>1e-6))throw Error("inconsistent lock geometry");
   tasks.push({side,limb:"leg",target:[...l.ankle],endRotation:rotation,pole:add(w["shin"+side].position,[0,0,p.foot]),weight:1,markers});
  }
  const contacts=Object.fromEntries(tasks.map(t=>[t.side,true]));
  const reference=Math.max(.05,p.thigh+p.shin),bounds=r=>{const d=sub(r,origin),l=len(d);return l>maxRootShift?add(origin,scale(d,maxRootShift/l)):[...r];};
  function evaluate(q,r){
   const b=estimator.evaluate({pose:q,root:r,contacts,floorY,massWeights}),f=skeleton.forward(q,r);
   const locks=tasks.map(t=>{
    const foot=f["foot"+t.side],markers=[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>add(foot.position,rotate(foot.rotation,v)));
    return Math.max(len(sub(foot.position,t.target)),...markers.map((v,i)=>len(sub(v,t.markers[i]))),p.foot*angle(foot.rotation,t.endRotation));
   });
   const penetration=Math.max(b.feet.L.penetrationM,b.feet.R.penetrationM),margin=b.support.signedMarginM;
   const supportValid=b.support.status==="inside"||b.support.status==="boundary"||b.support.status==="outside";
   const deficit=supportValid?Math.max(0,marginGoal-margin):Infinity;
   let regularization=(len(sub(r,origin))/reference)**2;
   for(const n of shared)regularization+=(angle(prior[n]??I,q[n]??I)/Math.PI)**2;
   return {pose:q,root:r,b,locks,penetration,supportValid,cost:(deficit/reference)**2+postureWeight*regularization,deficit};
  }
  const initial=evaluate(prior,origin);
  if(!tasks.length)return {pose:prior,root:origin,before:initial.b,after:initial.b,status:"unsupported",lockResiduals:{},rootShift:0,dynamicBalanceVerified:false};
  const caps=initial.locks.map(v=>Math.max(v,lockTolerance)),penetrationCap=Math.max(initial.penetration,lockTolerance);
  let best={...initial,caps,penetrationCap},trace=[best.cost];
  function tryCandidate(q,r){
   if(len(sub(r,origin))>maxRootShift+1e-9||shared.some(n=>angle(prior[n]??I,q[n]??I)>maxAngleChange*D+1e-9))return;
   const v=evaluate(q,r);
   if(priority(v,best))best={...v,caps,penetrationCap};
  }
  function refit(q,r){
   const solved=fullIK.solve({targets:tasks.map(({markers,...t})=>t),pose:q,root:r,shared:[],maxRootShift:0,iterations:1,limbIterations,orientationWeight:.4,postureWeight:0});
   tryCandidate(solved.pose,solved.root);
  }
  for(let pass=0;pass<iterations;pass++){
   const b=best.b,point=b.support.nearest;
   if(point&&maxRootShift>0){
    const c=b.centerOfMass,h=b.support.hull,center=h.reduce((a,v)=>[a[0]+v[0]/h.length,a[1]+v[1]/h.length],[0,0]);
    const goal=point.map((x,i)=>x*.75+center[i]*.25),delta=[goal[0]-c[0],0,goal[1]-c[2]];
    for(const k of [1,.5,.25])refit(best.pose,bounds(add(best.root,scale(delta,k))));
    const step=maxRootShift*.35*Math.pow(.65,pass);
    for(const axis of [[1,0,0],[0,0,1],[0,-1,0]])for(const sign of (axis[1]?[1]:[-1,1]))refit(best.pose,bounds(add(best.root,scale(axis,step*sign))));
   }
   const step=Math.max(.5,10*Math.pow(.68,pass));
   for(const n of shared)for(const axis of [[1,0,0],[0,0,1]])for(const sign of [-1,1]){
    const q=body.constrain(n,mul(best.pose[n]??I,aa(axis,sign*step))).q;
    const candidate={...best.pose,[n]:q};
    // Upper torso does not affect feet, pelvis does: re-fit only when needed.
    if(n==="pelvis")refit(candidate,best.root);else tryCandidate(candidate,best.root);
   }
   trace.push(best.cost);
  }
  const residuals=Object.fromEntries(tasks.map((t,i)=>[t.side,best.locks[i]]));
  return {pose:best.pose,root:best.root,before:initial.b,after:best.b,status:best.b.staticWithinSupport?"inside-support":best.supportValid?"outside-support":"insufficient-support",lockResiduals:residuals,lockWithinTolerance:best.locks.every(v=>v<=lockTolerance+1e-10),rootShift:len(sub(best.root,origin)),costTrace:trace,initialCost:initial.cost,cost:best.cost,penetrationM:best.penetration,dynamicBalanceVerified:false,meshVerified:false};
 }
 return {solve};
}

// A03b: projected two-link IK on canonical 3D profiles. Constraints are authored, not calibrated.
export function projectHandDelta(side,joint,q,m,hand){
 const d=side==="L"?1:side==="R"?-1:0;
 if(!d||!["forearm","hand"].includes(joint))throw Error("invalid hand projection");
 q=m.qnorm(q);
 const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),aa=(axis,deg)=>[...axis.map(v=>v*Math.sin(deg*D/2)),Math.cos(deg*D/2)];
 const x=m.rotate(q,[1,0,0]);
 const twist=(base)=>{const t=m.qnorm(m.mul(m.inv(base),q));let a=2*Math.atan2(t[0],t[3])/D;a=((a+180)%360+360)%360-180;return a;};
 let result;
 if(joint==="forearm"){
  let flex=Math.atan2(d*x[2],x[0])/D;
  if(Math.abs(Math.abs(flex)-180)<1e-8)flex=180;
  flex=clamp(flex,-5,150);
  const base=aa([0,-d,0],flex);
  result=hand.pose(side,{forearm:[flex,twist(base)]});
 }else{
  const flex=clamp(-d*Math.asin(clamp(x[1],-1,1))/D,-75,80);
  const spread=clamp(d*Math.atan2(x[2],x[0])/D,-25,40);
  const base=m.mul(aa([0,-d,0],spread),aa([0,0,-d],flex));
  result=hand.pose(side,{wrist:[flex,spread,twist(base)]});
 }
 return result.joints[joint+side];
}
export function createConstrainedIK(def,skeleton,analytic,body,hand,m){
 const I=[0,0,0,1],D=Math.PI/180,defs=new Map(def.joints.map(j=>[j.id,j]));
 const aa=(a,d)=>[...a.map(v=>v*Math.sin(d*D/2)),Math.cos(d*D/2)];
 const qerror=(a,b)=>2*Math.acos(Math.min(1,Math.abs(m.dot(m.qnorm(a),m.qnorm(b)))))/D;
 function solve({side,limb,target,pole,pose={},root=[0,0,0],endRotation=null,iterations=24,poleWeight=.12}){
  if(!["L","R"].includes(side)||!["arm","leg"].includes(limb)||!Number.isInteger(iterations)||iterations<1||iterations>60||!Number.isFinite(poleWeight)||poleWeight<0||poleWeight>1)throw Error("invalid constrained IK settings");
  const plan=analytic.solve({side,limb,target,pole,pose,root,endRotation}),[a,b,c]=plan.chain;
  const project=(n,q)=>limb==="arm"&&n===b?projectHandDelta(side,"forearm",q,m,hand):limb==="arm"&&n===c?projectHandDelta(side,"hand",q,m,hand):body.constrain(n,q).q;
  const length=m.len(defs.get(b).offset)+m.len(defs.get(c).offset),tol=length*.005;
  const evaluate=(p)=>{
   const w=skeleton.forward(p,root),end=m.len(m.sub(w[c].position,target)),mid=m.len(m.sub(w[b].position,plan.mid));
   return {pose:p,w,end,mid,cost:(end*end+poleWeight*mid*mid)/(length*length)};
  };
  const prior={...pose,[a]:project(a,pose[a]??I),[b]:project(b,pose[b]??I),[c]:project(c,pose[c]??I)};
  const seed={...prior,[a]:project(a,plan.pose[a]),[b]:project(b,plan.pose[b])};
  const initial=evaluate(prior),candidate=evaluate(seed);
  let best=candidate.cost<initial.cost?candidate:initial;
  for(let pass=0;pass<iterations;pass++){
   const step=Math.max(.25,24*Math.pow(.82,pass));
   for(const n of [a,b]){
    // CCD candidate plus bounded local-axis search; every candidate is projected before FK evaluation.
    const w=best.w,from=m.sub(w[c].position,w[n].position),to=m.sub(target,w[n].position);
    if(m.len(from)>1e-9&&m.len(to)>1e-9){
     const j=defs.get(n),parent=w[j.parent].rotation,rest=m.qnorm(j.rest??I);
     const local=m.mul(m.inv(rest),m.mul(m.inv(parent),m.mul(m.aim(from,to),w[n].rotation)));
     const v=evaluate({...best.pose,[n]:project(n,local)});if(v.cost<best.cost-1e-13)best=v;
    }
    for(const axis of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1]){
     const q=m.mul(best.pose[n],aa(axis,sign*step)),v=evaluate({...best.pose,[n]:project(n,q)});
     if(v.cost<best.cost-1e-13)best=v;
    }
   }
  }
  const out={...best.pose};
  if(endRotation!==null){
   const j=defs.get(c),rest=m.qnorm(j.rest??I),desired=m.mul(m.inv(rest),m.mul(m.inv(best.w[b].rotation),m.qnorm(endRotation)));
   out[c]=project(c,desired);
  }
  const final=evaluate(out),orientationResidualDeg=endRotation===null?null:qerror(final.w[c].rotation,endRotation);
  return {pose:out,chain:plan.chain,end:final.w[c].position,mid:final.w[b].position,targetResidual:final.end,poleResidual:final.mid,orientationResidualDeg,initialCost:initial.cost,analyticProjectedCost:candidate.cost,cost:final.cost,tolerance:tol,geometricallyReachable:plan.reachable,targetReached:final.end<=tol,orientationReached:orientationResidualDeg===null?null:orientationResidualDeg<=1,limitsApplied:true,limitScope:plan.chain,meshVerified:false};
 }
 return {solve};
}

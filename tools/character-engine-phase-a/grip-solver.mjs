// A02d: capsule object grip and palm contact proxies, no force closure or mesh evidence.
export function gripMath(){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,k)=>a.map(x=>x*k),length=a=>Math.hypot(...a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const finite=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
 function unit(a){if(!finite(a)||length(a)<1e-10)throw Error("invalid direction");return scale(a,1/length(a));}
 function capsule(o){
  if(!o||!finite(o.a)||!finite(o.b)||!Number.isFinite(o.radius)||o.radius<=0)throw Error("invalid object capsule");
  return {a:[...o.a],b:[...o.b],radius:o.radius};
 }
 function nearest(p,o){const ab=sub(o.b,o.a),d=dot(ab,ab);return add(o.a,scale(ab,d?clamp(dot(sub(p,o.a),ab)/d,0,1):0));}
 function gap(p,r,o){return length(sub(p,nearest(p,o)))-r-o.radius;}
 function coupledAngles(curl,thumb=0.7,spread=0){
  if(![curl,thumb,spread].every(Number.isFinite)||curl<0||curl>1||thumb<0||thumb>1||Math.abs(spread)>1)throw Error("invalid grip synergy");
  return Object.fromEntries(["thumb","index","middle","ring","pinky"].map((f,i)=>{
   const c=f==="thumb"?curl*thumb:Math.min(1,curl*(.85+i*.055));
   const flex=f==="thumb"?[38,48,55]:[75,92,68];
   return [f,flex.map((v,k)=>[v*c,k===0?(f==="thumb"?-22*c:(2.5-i)*8*spread):0,k===0&&f==="thumb"?18*c:0])];
  }));
 }
 return {dot,sub,add,scale,length,clamp,finite,unit,capsule,nearest,gap,coupledAngles};
}
// A09c6: feasibility-first rank for bounded optional post-refinement.
export function gripContactRank(v,contactDigits,penTol){
 const gaps=contactDigits.map(d=>Math.abs(v.gaps[d]));
 const excess=[v.maxObjectOverlap,v.maxSelfPenetration].map(x=>Math.max(0,x-penTol));
 const rank=[excess.some(x=>x>0)?1:0,Math.max(...excess),excess.reduce((a,b)=>a+b,0),Math.max(...gaps),gaps.reduce((a,b)=>a+b*b,0),v.cost];
 if(!rank.every(Number.isFinite))throw Error("invalid contact rank");
 return rank;
}
export function betterGripRank(a,b){
 for(let j=0;j<a.length;j++){const eps=j<3?0:1e-12;if(a[j]<b[j]-eps)return true;if(a[j]>b[j]+eps)return false;}
 return false;
}
export function createGripSolver(def,skeleton,controls,fingers,geometryMath,math){
 const F=["thumb","index","middle","ring","pinky"],p=def.proportions,{add,sub,scale,length,dot,unit,clamp,capsule,nearest,gap,coupledAngles}=math;
 if(!Number.isFinite(p?.palm)||p.palm<=0||!Number.isFinite(p.digit)||p.digit<=0)throw Error("invalid proportions");
 // Palm proxy: volar contact sample and central collision capsule; not a skin surface.
 function palm(side,pose={},root=[0,0,0],object){
  const o=capsule(object),w=skeleton.forward(pose,root)["hand"+side];
  if(!w)throw Error("invalid side");
  const frame=controls.palmFrame(side,w.rotation),r=p.palm*(def.profile==="usagi"?.30:.22);
  const a=add(w.position,scale(frame.longitudinal,p.palm*.20)),b=add(w.position,scale(frame.longitudinal,p.palm*.76));
  const center=scale(add(a,b),.5),surface=add(center,scale(frame.normal,r)),toward=sub(nearest(surface,o),surface),n=length(toward);
  return {center,surface,normal:frame.normal,surfaceGap:gap(surface,0,o),normalAlignment:n>1e-10?dot(frame.normal,scale(toward,1/n)):null,penetration:Math.max(0,r+o.radius-geometryMath.segmentDistance(a,b,o.a,o.b)),radius:r};
 }
 function solve(side,{object,curl=.65,thumb=.7,spread=0,contactDigits=["thumb","index","middle","ring","pinky"],basePose={},root=[0,0,0],iterations=12,contactRefinementPasses=0}={}){
  const o=capsule(object);
  if(!["L","R"].includes(side)||!geometryMath.finite(root)||!Number.isInteger(iterations)||iterations<1||iterations>30||!Array.isArray(contactDigits)||!contactDigits.length||new Set(contactDigits).size!==contactDigits.length||contactDigits.some(f=>!F.includes(f)))throw Error("invalid grip settings");
  if(!Number.isInteger(contactRefinementPasses)||contactRefinementPasses<0||contactRefinementPasses>30)throw Error("invalid contact refinement budget");
  if(!basePose||typeof basePose!=="object"||Array.isArray(basePose)||Object.keys(basePose).some(n=>F.some(f=>[1,2,3].some(k=>n===f+k+side))))throw Error("base pose contains owned digit");
  const seed=coupledAngles(curl,thumb,spread),angles=JSON.parse(JSON.stringify(seed)),pal=palm(side,basePose,root,o);
  function evaluate(){
   const joints=controls.pose(side,{digits:angles}).joints,g=fingers.geometry(side,{...basePose,...joints},root),self=fingers.metrics(g);
   let contactError=0,objectOverlap=0,maxObjectOverlap=0,prior=0;
   const gaps={};
   for(const f of F){
    const chain=g.segments[f];
    for(const s of chain){const pen=Math.max(0,s.radius+o.radius-geometryMath.segmentDistance(s.a,s.b,o.a,o.b));objectOverlap+=pen*pen;maxObjectOverlap=Math.max(maxObjectOverlap,pen);}
    const end=chain[2];gaps[f]=gap(g.tips[f],end.radius,o);
    if(contactDigits.includes(f))contactError+=gaps[f]**2;
    for(let k=0;k<3;k++)for(let a=0;a<3;a++)prior+=((angles[f][k][a]-seed[f][k][a])/90)**2;
   }
   const cost=(contactError+8*objectOverlap+5*self.penetration)/(p.digit*p.digit)+.002*prior;
   return {joints,gaps,objectOverlap,maxObjectOverlap,selfPenetration:self.penetration,maxSelfPenetration:self.maxPenetration,cost};
  }
  let best=evaluate();const before={...best}; 
  for(let pass=0;pass<iterations;pass++){
   const step=Math.max(.7,16*Math.pow(.75,pass));
   // All digits may move to avoid intersections; the synergy is a soft preference, not a hard lock.
   for(const f of F)for(let k=0;k<3;k++)for(const a of (k===0?[0,1,2]:[0])){
    const old=angles[f][k][a],r=controls.ranges(f,k+1)[a];let chosen=old;
    for(const sign of [-1,1]){
     angles[f][k][a]=clamp(old+sign*step,...r);const v=evaluate();
     if(v.cost<best.cost-1e-12){best=v;chosen=angles[f][k][a];}
    }
    angles[f][k][a]=chosen;
   }
  }
  best=evaluate();
  const tol=p.digit*.15,penTol=p.digit*.02;
  const weightedBaseline=best;
  let acceptedRefinements=0;
  // Fixed wrist and palm; retain the weighted result as the initial candidate.
  // Never trade a feasible digit collision state for an infeasible state.
  let rank=gripContactRank(best,contactDigits,penTol);
  for(let pass=0;pass<contactRefinementPasses;pass++){
   const step=Math.max(.25,8*Math.pow(.72,pass));
   for(const f of F)for(let k=0;k<3;k++)for(const a of (k===0?[0,1,2]:[0])){
    const old=angles[f][k][a],range=controls.ranges(f,k+1)[a];let chosen=old;
    for(const sign of [-1,1]){
     angles[f][k][a]=clamp(old+sign*step,...range);
     if(angles[f][k][a]===old)continue;
     const v=evaluate(),next=gripContactRank(v,contactDigits,penTol);
     if(betterGripRank(next,rank)){best=v;rank=next;chosen=angles[f][k][a];acceptedRefinements++;}
    }
    angles[f][k][a]=chosen;
   }
  }
  best=evaluate();
  return {joints:best.joints,angles,before,after:best,palm:pal,tolerance:tol,penetrationTolerance:penTol,contactRefinement:{passes:contactRefinementPasses,accepted:acceptedRefinements,baselineRank:gripContactRank(weightedBaseline,contactDigits,penTol),finalRank:gripContactRank(best,contactDigits,penTol)},
   fingerContactReached:contactDigits.every(f=>Math.abs(best.gaps[f])<=tol),
   palmContactReached:Math.abs(pal.surfaceGap)<=tol&&pal.normalAlignment!==null&&pal.normalAlignment>=.7&&pal.penetration<=penTol,
   proxyCollisionWithinTolerance:best.maxObjectOverlap<=penTol&&best.maxSelfPenetration<=penTol&&pal.penetration<=penTol,
   gripForceVerified:false,meshCollisionVerified:false,wristAdjusted:false};
 }
 return {palm,solve};
}

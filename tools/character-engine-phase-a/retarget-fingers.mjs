// A07c: proportional digit targets and constrained, independent hand refinement.
export function fingerRetargetMath(m){
 function targetSegments(source,target,sourcePalm,targetPalm){
  if(!Array.isArray(source)||!Array.isArray(target)||source.length!==3||target.length!==3)throw Error("expected three digit segments");
  const q=m.qnorm(m.mul(m.qnorm(targetPalm),m.inv(m.qnorm(sourcePalm))));
  let point=[...target[0].a];const points=[point];
  for(let i=0;i<3;i++){
   const a=m.sub(source[i].b,source[i].a),b=m.sub(target[i].b,target[i].a),l=m.len(a),r=m.len(b);
   if(l<1e-10||r<1e-10||!Number.isFinite(l+r))throw Error("degenerate digit");
   point=m.add(point,m.scale(m.rotate(q,a),r/l));points.push(point);
  }
  return {points,tip:points[3]};
 }
 function angularError(a,b){a=m.qnorm(a);b=m.qnorm(b);const sign=m.dot(a,b)<0?-1:1;return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,sign)))/2));}
 // Decompose the hand controller's Ry * Rz * Rx convention; compare both Euler branches.
 function fit(side,digit,k,q,controls){
  if(!["L","R"].includes(side))throw Error("invalid hand side");
  q=m.qnorm(q);const d=side==="L"?1:-1,D=Math.PI/180,ex=m.rotate(q,[1,0,0]),ey=m.rotate(q,[0,1,0]),ez=m.rotate(q,[0,0,1]);
  const z=Math.asin(Math.max(-1,Math.min(1,ex[1]))),c=Math.cos(z),candidates=[];
  if(Math.abs(c)>1e-7){
   const y=Math.atan2(-ex[2],ex[0]),x=Math.atan2(-ez[1],ey[1]);
   candidates.push([z,y,x],[z>=0?Math.PI-z:-Math.PI-z,y+Math.PI,x+Math.PI]);
  }else{
   // At the Euler singularity only a coupled yaw/axial angle is observable.
   const coupled=Math.atan2(ez[0],ez[2]);
   for(const a of [-35,-15,0,15,35])candidates.push([z,coupled-Math.sign(z)*a*D,a*D]);
  }
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),ranges=controls.ranges(digit,k);
  let best=null;
  for(const [z,y,x] of candidates){
   const raw=[-d*wrap(z)/D,-d*wrap(y)/D,wrap(x)/D],angles=raw.map((v,i)=>Math.max(ranges[i][0],Math.min(ranges[i][1],v))),chain=[null,null,null];chain[k-1]=angles;
   const out=controls.pose(side,{digits:{[digit]:chain}}).joints[digit+k+side],error=angularError(out,q);
   if(!best||error<best.error)best={angles,error,q:out};
  }
  return best;
 }
 return {targetSegments,angularError,fit};
}
export function createFingerRetargeter({sourceSkeleton,targetSkeleton,sourceGeometry,targetGeometry,targetControls,math,m}){
 const digits=["thumb","index","middle","ring","pinky"],I=[0,0,0,1];
 function solve({side,sourcePose={},sourceRoot=[0,0,0],targetPose={},targetRoot=[0,0,0],active,iterations=10,collisionWeight=2}={}){
  if(!["L","R"].includes(side)||!Array.isArray(active)||!active.length||new Set(active).size!==active.length||active.some(f=>!digits.includes(f))||!Number.isInteger(iterations)||iterations<1||iterations>30||!Number.isFinite(collisionWeight)||collisionWeight<0)throw Error("invalid digit retarget request");
  const S=sourceSkeleton.forward(sourcePose,sourceRoot),T=targetSkeleton.forward(targetPose,targetRoot),sg=sourceGeometry.geometry(side,sourcePose,sourceRoot),tg=targetGeometry.geometry(side,targetPose,targetRoot),plans={},angles={},prior={},fitErrors={};
  for(const f of active){
   if([1,2,3].some(k=>!Object.hasOwn(sourcePose,f+k+side)))throw Error("explicit source digit required: "+f);
   plans[f]=math.targetSegments(sg.segments[f],tg.segments[f],S["hand"+side].rotation,T["hand"+side].rotation);
   const fits=[1,2,3].map(k=>math.fit(side,f,k,targetPose[f+k+side]??I,targetControls));
   angles[f]=fits.map(x=>[...x.angles]);prior[f]=fits.map(x=>[...x.angles]);fitErrors[f]=fits.map(x=>x.error*180/Math.PI);
  }
  const targets=Object.fromEntries(active.map(f=>[f,plans[f].tip]));
  function evaluate(){
   const joints=targetControls.pose(side,{digits:angles}).joints,pose={...targetPose,...joints},g=targetGeometry.geometry(side,pose,targetRoot),metrics=targetGeometry.metrics(g,targets);
   let shape=0,regularization=0;
   for(const f of active){
    const length=g.segments[f].reduce((s,v)=>s+m.len(m.sub(v.b,v.a)),0);
    for(let k=0;k<3;k++)shape+=(m.len(m.sub(g.segments[f][k].b,plans[f].points[k+1]))/length)**2;
    for(let k=0;k<3;k++)for(let j=0;j<3;j++)regularization+=((angles[f][k][j]-prior[f][k][j])/180)**2;
   }
   const length=active.reduce((s,f)=>s+g.segments[f].reduce((n,v)=>n+m.len(m.sub(v.b,v.a)),0),0)/active.length;
   return {pose,metrics,cost:shape+collisionWeight*metrics.penetration/(length*length)+.001*regularization};
  }
  let best=evaluate();const initial=best,trace=[best.cost];
  for(let pass=0;pass<iterations;pass++){
   const step=Math.max(.25,15*Math.pow(.7,pass));
   for(const f of active)for(let k=0;k<3;k++)for(let j=0;j<3;j++){
    const old=angles[f][k][j],range=targetControls.ranges(f,k+1)[j];let chosen=old;
    for(const sign of [-1,1]){
     angles[f][k][j]=Math.max(range[0],Math.min(range[1],old+sign*step));
     const v=evaluate();
     if(v.cost<best.cost-1e-12&&v.metrics.maxPenetration<=initial.metrics.maxPenetration+1e-9){best=v;chosen=angles[f][k][j];}
    }
    angles[f][k][j]=chosen;
   }
   trace.push(best.cost);
  }
  return {pose:best.pose,root:[...targetRoot],targets,fitErrorsDeg:fitErrors,before:initial.metrics,after:best.metrics,initialCost:initial.cost,cost:best.cost,costTrace:trace,active:[...active],meshVerified:false,contactVerified:false,sourceAccuracyVerified:false};
 }
 return {solve};
}

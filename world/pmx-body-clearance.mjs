// Character-calibrated conservative collision proxies for native humanoid rigs.
// Not a mesh collision solver: preserve authored contacts, native lengths and palm orientation.
export function capsulePenetration(T,point,a,b,radius,fallback){
 const axis=b.clone().sub(a),d=axis.lengthSq();
 const center=a.clone().addScaledVector(axis,d>1e-12?Math.max(0,Math.min(1,point.clone().sub(a).dot(axis)/d)):0);
 const delta=point.clone().sub(center),distance=delta.length();
 if(distance>=radius)return null;
 const normal=distance>1e-8?delta.multiplyScalar(1/distance):fallback.clone().normalize();
 return {depth:radius-distance,normal};
}
export function createPmxBodyClearance(T,rig,{sides,head,neck,pelvis,aimArm,headOnly=false}){
 if(!head||!neck||!pelvis||sides.length!==2)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 // The pose caller has updated world matrices; use one inverse per apply rather
 // than traversing each bone's ancestors and inverting the rig for every sample.
 const inverse=new T.Matrix4();
 const refresh=()=>{rig.updateWorldMatrix(true,true);inverse.copy(rig.matrixWorld).invert();};
 const p=b=>V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inverse);
 refresh();
 const midpoint=(a,b)=>a.clone().lerp(b,.5);
 const shoulderWidth=p(sides[0].arm[0]).distanceTo(p(sides[1].arm[0]));
 const hipWidth=p(sides[0].leg[0]).distanceTo(p(sides[1].leg[0]));
 const neckHeight=p(neck).distanceTo(p(head));
 if(![shoulderWidth,hipWidth,neckHeight].every(x=>Number.isFinite(x)&&x>1e-5))return null;
 const headRadius=Math.min(shoulderWidth*.25,neckHeight*.8);
 const trunkRadius=Math.min(shoulderWidth,hipWidth)*.28;
 const stats={frames:0,attempted:0,corrected:0,residual:0,maxBefore:0,maxAfter:0,maxCorrectionDegrees:0,maxCorrectionStepDegrees:0,resets:0,protected:0,clearFastPath:0,poseChecks:0,directionRejected:0,directionBackoffAccepted:0,directionBackoffTrials:0,totalBefore:0,totalAfter:0,maxAcceptedDirectionIncrease:0};
 function measure(side){
  stats.poseChecks++;
  const [upper,elbow,wrist]=side.arm;
  const u=p(upper),e=p(elbow),w=p(wrist);
  const finger=side.fingers[2]?.[0];
  const palm=finger?midpoint(w,p(finger)):w;
  const hips=midpoint(p(sides[0].leg[0]),p(sides[1].leg[0]));
  const shoulders=midpoint(p(sides[0].arm[0]),p(sides[1].arm[0]));
  const fallback=u.clone().sub(shoulders).normalize();
  const h=p(head),n=p(neck);
  const top=h.clone().addScaledVector(h.clone().sub(n),.55);
  const proxies=[[n.clone().lerp(h,.5),top,headRadius],[hips.clone().lerp(shoulders,.2),shoulders.clone().lerp(hips,.16),trunkRadius]];
  let deepest=null;
  const digitPoints=side.fingers.filter(chain=>chain.every(Boolean)).flatMap(chain=>[p(chain[1]),p(chain[2])]);
  for(const point of [e.clone().lerp(w,.4),w,palm,...digitPoints])for(const [a,b,r] of (headOnly?proxies.slice(0,1):proxies)){
   const hit=capsulePenetration(T,point,a,b,r,fallback);
   if(hit&&(!deepest||hit.depth>deepest.depth))deepest=hit;
  }
  return deepest;
 }
 // Limit only the additive collision correction, never the choreography itself.
 const history=new Map(),maxAngle=8*Math.PI/180,rate=180*Math.PI/180;
 let previous=null;
 function reset(){history.clear();previous=null;stats.resets++;}
 function apply(seconds,{protectSide=()=>false,directionScore=null,maxDirectionIncrease=2,strength=1}={}){
  const dt=previous===null?1/60:seconds-previous;
  if(!Number.isFinite(dt)||dt<0||dt>.15)reset();
  const step=rate*Math.max(0,Math.min(.05,previous===null?1/60:seconds-previous));
  previous=seconds;stats.frames++;refresh();
  for(const side of sides){
   const first=measure(side),depth=first?.depth??0;
   if(first){stats.attempted++;stats.totalBefore+=depth/shoulderWidth;stats.maxBefore=Math.max(stats.maxBefore,depth/shoulderWidth);}
   if(protectSide(side)){history.delete(side);if(first){stats.protected++;stats.residual++;stats.totalAfter+=depth/shoulderWidth;stats.maxAfter=Math.max(stats.maxAfter,depth/shoulderWidth);}continue;}
   const prior=history.get(side);
   // No candidate correction or carry-over: leave the sampled source pose untouched.
   if(!first&&(!prior||prior.every(q=>Math.abs(q.w)>=1-1e-12))){history.delete(side);stats.clearFastPath++;continue;}
   const [upper,elbow,wrist]=side.arm;
   const saved=side.arm.map(b=>b.quaternion.clone()),hand=wrist.getWorldQuaternion(Q());
   const beforeDirection=directionScore?.(side);
   const previousCorrection=prior??[Q(),Q()];
   const wanted=[Q(),Q()];
   if(first){
    const ratio=Math.min(1,depth/(shoulderWidth*.035)),weight=ratio*ratio*(3-2*ratio);
    const target=p(wrist).addScaledVector(first.normal,Math.min(depth*.85,shoulderWidth*.075)*weight*strength);
    aimArm(T,upper,elbow,wrist,rig.localToWorld(target),.8);
    for(let i=0;i<2;i++)wanted[i].copy(saved[i]).invert().multiply(side.arm[i].quaternion).normalize();
   }
   const proposed=wanted.map((q,i)=>previousCorrection[i].clone().rotateTowards(Q().rotateTowards(q,maxAngle*strength),step));
   let applied=proposed.map(q=>q.clone());
   function evaluate(correction){
    for(let i=0;i<2;i++)side.arm[i].quaternion.copy(saved[i]).multiply(correction[i]).normalize();
    upper.updateWorldMatrix(false,true);
    wrist.quaternion.copy(wrist.parent.getWorldQuaternion(Q()).invert().multiply(hand)).normalize();
    wrist.updateWorldMatrix(false,true);
    const remaining=measure(side)?.depth??0;
    const afterDirection=directionScore?.(side);
    const directionIncrease=beforeDirection&&afterDirection?Math.max(...afterDirection.map((v,i)=>v-beforeDirection[i])):0;
    const directionBad=!!directionScore&&(!Number.isFinite(directionIncrease)||directionIncrease>maxDirectionIncrease+1e-7);
    const valid=!directionBad&&Number.isFinite(remaining)&&remaining<=depth+1e-7&&(!first||remaining<depth-1e-7);
    return {remaining,directionIncrease,directionBad,valid};
   }
   let trial=evaluate(applied);
   // The original policy discarded the entire correction when the source
   // arm direction exceeded its 2-degree error budget. Try bounded fractions
   // of the very same candidate instead; no change for other dance callers.
   if(directionScore&&first&&!trial.valid){
    if(trial.directionBad)stats.directionRejected++;
    for(const fraction of [.5,.25,.125,.0625]){
     const partial=proposed.map(q=>Q().slerp(q,fraction));
     if(partial.some((q,i)=>q.angleTo(previousCorrection[i])>step+1e-7))continue;
     stats.directionBackoffTrials++;
     const result=evaluate(partial);
     if(result.valid){applied=partial;trial=result;stats.directionBackoffAccepted++;break;}
    }
   }else if(trial.directionBad)stats.directionRejected++;
   let remaining=trial.remaining;
   // Never trade collision safety for continuity; a rejected candidate reverts to source.
   if(!trial.valid){
    side.arm.forEach((b,i)=>b.quaternion.copy(saved[i]));upper.updateWorldMatrix(false,true);
    remaining=depth;applied.forEach(q=>q.identity());
   }else{if(first)stats.corrected++;stats.maxAcceptedDirectionIncrease=Math.max(stats.maxAcceptedDirectionIncrease,trial.directionIncrease);}
   stats.totalAfter+=remaining/shoulderWidth;
   if(first&&remaining>1e-6)stats.residual++;
   stats.maxAfter=Math.max(stats.maxAfter,remaining/shoulderWidth);
   for(let i=0;i<2;i++){
    stats.maxCorrectionDegrees=Math.max(stats.maxCorrectionDegrees,applied[i].angleTo(Q())*180/Math.PI);
    stats.maxCorrectionStepDegrees=Math.max(stats.maxCorrectionStepDegrees,applied[i].angleTo(previousCorrection[i])*180/Math.PI);
   }
   history.set(side,applied);
  }
 }

 return {apply,reset,stats};
}

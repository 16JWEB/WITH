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
export function createPmxBodyClearance(T,rig,{sides,head,neck,pelvis,aimArm}){
 if(!head||!neck||!pelvis||sides.length!==2)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const p=b=>rig.worldToLocal(b.getWorldPosition(V()));
 const midpoint=(a,b)=>a.clone().lerp(b,.5);
 const shoulderWidth=p(sides[0].arm[0]).distanceTo(p(sides[1].arm[0]));
 const hipWidth=p(sides[0].leg[0]).distanceTo(p(sides[1].leg[0]));
 const neckHeight=p(neck).distanceTo(p(head));
 if(![shoulderWidth,hipWidth,neckHeight].every(x=>Number.isFinite(x)&&x>1e-5))return null;
 const headRadius=Math.min(shoulderWidth*.25,neckHeight*.8);
 const trunkRadius=Math.min(shoulderWidth,hipWidth)*.28;
 const stats={frames:0,attempted:0,corrected:0,residual:0,maxBefore:0,maxAfter:0};
 function measure(side){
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
  for(const point of [e.clone().lerp(w,.4),w,palm])for(const [a,b,r] of proxies){
   const hit=capsulePenetration(T,point,a,b,r,fallback);
   if(hit&&(!deepest||hit.depth>deepest.depth))deepest=hit;
  }
  return deepest;
 }
 function apply(){
  stats.frames++;
  for(const side of sides){
   const first=measure(side);if(!first)continue;
   stats.attempted++;stats.maxBefore=Math.max(stats.maxBefore,first.depth/shoulderWidth);
   const [upper,elbow,wrist]=side.arm;
   const saved=side.arm.map(b=>b.quaternion.clone()),hand=wrist.getWorldQuaternion(Q());
   // Bound displacement relative to THIS character, then retain the palm's world orientation.
   const target=p(wrist).addScaledVector(first.normal,Math.min(first.depth*.85,shoulderWidth*.075));
   aimArm(T,upper,elbow,wrist,rig.localToWorld(target),.8);
   wrist.quaternion.copy(wrist.parent.getWorldQuaternion(Q()).invert().multiply(hand)).normalize();
   wrist.updateWorldMatrix(false,true);
   let remaining=measure(side)?.depth??0;
   // Never accept a correction that makes penetration worse or fails to improve it.
   if(!Number.isFinite(remaining)||remaining>=first.depth-1e-7){
    side.arm.forEach((b,i)=>b.quaternion.copy(saved[i]));upper.updateWorldMatrix(false,true);
    remaining=first.depth;
   }else stats.corrected++;
   if(remaining>1e-6)stats.residual++;
   stats.maxAfter=Math.max(stats.maxAfter,remaining/shoulderWidth);
  }
 }
 return {apply,stats};
}

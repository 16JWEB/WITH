// Admin-only, opt-in authored crosscheck. NOT recovered source motion.
// The exact validated baked clip remains the baseline for every seek.
import {reviewedFirestarterPose} from './usagi-firestarter-v2-admin.js';
// Shared authored reference, same source-second hypothesis; not video-verified JUNI timing.
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);},fade=(t,a,b,c,d)=>smooth((t-a)/(b-a))*smooth((d-t)/(d-c));
export function createPalmTurnCandidate(T,target,baked){
 const b=target.rig.bones,g=target.group,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),up=V(0,1,0),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const yaw=n=>{const v=V(0,0,1).applyQuaternion(wq(n));return Math.atan2(v.x,v.z);},diff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
 const update=()=>{g.updateMatrixWorld(true);target.rig.skeleton.update();};
 const world=(n,q)=>{n.quaternion.copy(wq(n.parent).invert().multiply(q)).normalize();n.updateMatrixWorld(true);};
 const setYaw=(n,a)=>world(n,Q().setFromAxisAngle(up,diff(a,yaw(n))).multiply(wq(n)));
 const blendYaw=(old,a,w)=>old+diff(a,old)*w;
 const body=['spine','spine2','chest','upperChest','neck','head'];
 function arm(side,goal,normal,finger,weight){
  const U=b['upperArm'+side],E=b['forearm'+side],H=b['hand'+side],sign=side==='R'?1:-1,o=pos(U),e=pos(E),h=pos(H),l1=o.distanceTo(e),l2=e.distanceTo(h),u0=wq(U),e0=wq(E),h0=wq(H);
  const direction=h.clone().lerp(goal,weight).sub(o),distance=clamp(direction.length(),Math.abs(l1-l2)+.008,l1+l2-.008);if(direction.lengthSq()<1e-10)return;direction.normalize();
  const pole=e.clone().sub(o);pole.addScaledVector(direction,-pole.dot(direction));if(pole.lengthSq()<1e-8){pole.copy(V(sign,-1,0));pole.addScaledVector(direction,-pole.dot(direction));}pole.normalize();
  const a=(l1*l1-l2*l2+distance*distance)/(2*distance),elbow=o.clone().addScaledVector(direction,a).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-a*a))),wrist=o.clone().addScaledVector(direction,distance);
  const oldUpper=e.clone().sub(o).normalize(),newUpper=elbow.clone().sub(o).normalize(),oldFore=h.clone().sub(e).normalize(),newFore=wrist.clone().sub(elbow).normalize();
  world(U,Q().setFromUnitVectors(oldUpper,newUpper).multiply(u0));
  world(E,Q().setFromUnitVectors(oldFore,newFore).multiply(e0));
  const z=normal.clone().normalize(),x=finger.clone().addScaledVector(z,-finger.dot(z)).normalize().multiplyScalar(sign),y=z.clone().cross(x).normalize();
  const desired=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)),along=V(sign,0,0).applyQuaternion(desired),bend=along.angleTo(newFore),cap=65*D;
  if(bend>cap){const limited=newFore.clone().lerp(along,cap/bend).normalize();desired.premultiply(Q().setFromUnitVectors(along,limited));}
  world(H,h0.slerp(desired,weight));
  for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++){
   const n=b[f+k+side],s=side==='L'?1:-1,i=['thumb','index','middle','ring','pinky'].indexOf(f);
   const q=Q().setFromEuler(new T.Euler(f==='thumb'&&k===1?s*8*D:0,k===1?s*(f==='thumb'?19:(i-2)*2)*D:0,s*(f==='thumb'?7:3)*D,'ZYX'));
   n.quaternion.slerp(q,weight);
  }
  g.updateMatrixWorld(true);
 }
 function apply(t,profile=false){
  const state=baked.apply(t),legacyTurn=fade(t,6.58,7.16,8.06,8.65),palm=fade(t,4.65,5.02,5.42,5.77);
  const shared=profile?fade(t,205/30,216/30,329/30,335/30):0,turn=Math.max(legacyTurn,shared);
  const ref=shared>0?reviewedFirestarterPose(t):null;
  // The live dancer stays in a negative side profile in this phrase. A raw
  // mirrored Usagi yaw can jump across the wrap seam; constrain and average
  // the heading cue before applying it to the full human skeleton.
  const refHeading=ref?[-2,-1,0,1,2].reduce((sum,k)=>{const r=reviewedFirestarterPose(t+k/30),a=blendYaw(-64*D,r.yaw+r.pelvisYaw*D,1);return sum+clamp(a,-95*D,-38*D);},0)/5:-64*D;
  if(turn>0){
   const old=yaw(b.pelvis),oldBody=body.map(n=>yaw(b[n])),targetYaw=ref?blendYaw(-64*D,refHeading,shared):-64*D;
   const l=pos(b.footL),r=pos(b.footR),w=smooth(.5+(r.y-l.y)/(ref?.30:.14)),pivot=r.clone().lerp(l,w),delta=diff(targetYaw,old)*turn,q=Q().setFromAxisAngle(up,delta);
   // Whole body, including feet: rotate around a continuous support-foot pivot.
   const newPosition=g.position.clone().sub(pivot).applyQuaternion(q).add(pivot);g.position.copy(newPosition);g.quaternion.premultiply(q).normalize();g.updateMatrixWorld(true);
   const offsets=[2,1,-2,-5,-7,-9];
   body.forEach((n,i)=>{
    const legacyGoal=targetYaw+offsets[i]*D;
    // Keep the authored human shoulder/chest isolation; add independent head gaze.
    const refGoal=ref?(i===5?ref.yaw+(ref.torsoYaw+ref.neck[1])*D: i===4?ref.yaw+(ref.torsoYaw+ref.neck[1]*.5)*D:targetYaw+diff(oldBody[i],old)):legacyGoal;
    const goal=ref?blendYaw(legacyGoal,refGoal,shared):legacyGoal;
    setYaw(b[n],blendYaw(oldBody[i],goal,turn));
   });
  }
  if(palm>0){
   const chest=b.upperChest,heading=Q().setFromAxisAngle(up,yaw(chest)),center=pos(chest),local=(x,y,z)=>V(x,y,z).applyQuaternion(heading),front=local(0,0,1);
   // Staggered open hands form two edges of a small rectangle; never lock
   // fingers together or replace the original gesture outside the blend.
   arm('R',center.clone().add(local(.105,.12,.30)),front,local(.18,.98,0),palm);
   arm('L',center.clone().add(local(-.125,-.075,.32)),front,local(-.18,.98,0),palm);
  }
  if(turn>0||palm>0)update();
  return {...state,phase:'교차검증 보정 후보 · '+(palm>0?'손바닥 프레임':turn>0?'전신 측면 회전':'기존 복구 안무'),turn,palm,profileWeight:shared,pelvisYaw:yaw(b.pelvis)/D,chestYaw:yaw(b.upperChest)/D,headYaw:yaw(b.head)/D};
 }
 return {apply};
}

// Shared source landmarks and rest-axis pose solving for all dance rigs.
// No avatar or dance IDs. All time samples are seek-independent.
const S=Object.freeze([
 Object.freeze({side:'L',shoulder:5,elbow:7,wrist:62,hip:9,knee:11,ankle:13,toe:15,heel:17,digit:42}),
 Object.freeze({side:'R',shoulder:6,elbow:8,wrist:41,hip:10,knee:12,ankle:14,toe:18,heel:20,digit:21})
]);
const cache=new WeakMap();
const delta=(a,b)=>b.clone().sub(a);
const mid=(a,b)=>a.clone().lerp(b,.5);
export const canonicalSides=S;

export function anatomicalBasis(T,along,across,minAxis=.5,invalidIdentity=true){
 const y=along.clone().normalize(),z=across.clone().cross(y).normalize(),x=y.clone().cross(z);
 if(Math.min(x.lengthSq(),y.lengthSq(),z.lengthSq())<minAxis)return invalidIdentity?new T.Quaternion():null;
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
// The same rotation solve for a rest-axis binding, a source frame or an IK swing.
// Both directions and the base rotation are expressed in the same space.
export function solveAxisRotation(T,from,to,base,result=new T.Quaternion()){
 return result.setFromUnitVectors(from,to).multiply(base);
}
export function frameTiming(clip,seconds){
 if(!Number.isFinite(seconds))throw Error('Invalid motion time');
 const time=Math.min(clip.count-1,Math.max(0,seconds*clip.fps)),frame=Math.floor(time);
 return {frame,next:clip.cuts?.includes(frame+1)?frame:Math.min(frame+1,clip.count-1),alpha:time-frame};
}
export function sampleCanonicalSupport(T,clip,seconds){
 if(!clip.support)return [0,0,0];
 const {frame,next,alpha}=frameTiming(clip,seconds);
 return [0,1,2].map(i=>T.MathUtils.lerp(clip.support[frame*3+i],clip.support[next*3+i],alpha)/255);
}
function readPoints(T,clip,frame,next,alpha,points,divide=false){
 for(let i=0;i<points.length;i++){
  const a=frame*210+i*3,b=next*210+i*3;
  const at=k=>{const v=T.MathUtils.lerp(clip.positions[a+k],clip.positions[b+k],alpha);return divide?v/10000:v*.0001;};
  points[i].set(at(0),at(1),at(2));
 }
 return points;
}
// Source-specific laws can consume the same named intent without knowing any
// landmark index or target bone name. The result is in source coordinates.
export function canonicalPose(points){
 const pelvis=mid(points[9],points[10]),chest=mid(points[5],points[6]);
 return {points,pelvis,chest,up:delta(pelvis,chest),hipAcross:delta(points[10],points[9]),shoulderAcross:delta(points[6],points[5]),headUp:delta(points[69],mid(points[1],points[2])),headAcross:delta(points[2],points[1]),
  limbs:S.map(s=>{
   const fingers=Array.from({length:5},(_,i)=>[3,2,1,0].map(j=>points[s.digit+i*4+j]));
   return {side:s.side,arm:[points[s.shoulder],points[s.elbow],points[s.wrist]],leg:[points[s.hip],points[s.knee],points[s.ankle]],
    upperArm:delta(points[s.shoulder],points[s.elbow]),forearm:delta(points[s.elbow],points[s.wrist]),thigh:delta(points[s.hip],points[s.knee]),shin:delta(points[s.knee],points[s.ankle]),foot:delta(points[s.ankle],points[s.toe]),sole:delta(points[s.heel],points[s.toe]),
    palmUp:delta(points[s.wrist],fingers[2][0]),palmAcross:delta(fingers[4][0],fingers[1][0]),fingers,fingerDirections:fingers.map(d=>d.slice(1).map((p,i)=>delta(d[i],p)))};
  })};
}
export function createCanonicalRetargetTimeline(T,clip){
 if(!Number.isInteger(clip?.count)||clip.count<1||!Number.isFinite(clip.fps)||clip.fps<=0||clip.positions?.length!==clip.count*210)throw Error('Invalid canonical motion');
 let clips=cache.get(T);if(!clips){clips=new WeakMap();cache.set(T,clips);}
 if(clips.has(clip))return clips.get(clip);
 const points=Array.from({length:70},()=>new T.Vector3());
 let previous=NaN;
 const samplePoints=seconds=>{
  if(seconds!==previous){const {frame,next,alpha}=frameTiming(clip,seconds);readPoints(T,clip,frame,next,alpha,points);previous=seconds;}
  return points;
 };
 // Exact stored frames for the historical export. Avoid time-to-frame rounding/Float32 drift.
 const sampleStoredFrame=frame=>canonicalPose(readPoints(T,clip,frame,frame,0,Array.from({length:70},()=>new T.Vector3()),true));
 const timeline=Object.freeze({samplePoints,sample:seconds=>canonicalPose(samplePoints(seconds)),sampleStoredFrame,support:seconds=>sampleCanonicalSupport(T,clip,seconds)});
 clips.set(clip,timeline);return timeline;
}

export function solveTwoLinkIK(T,upper,forearm,wrist,target,weight,elbowPole=null){
    upper.updateWorldMatrix(true,true);
    const origin=upper.getWorldPosition(new T.Vector3());
    const elbow=forearm.getWorldPosition(new T.Vector3());
    const hand=wrist.getWorldPosition(new T.Vector3());
    const a=elbow.distanceTo(origin),b=hand.distanceTo(elbow);
    const delta=target.clone().sub(origin);
    const length=delta.length();
    if(Math.min(a,b,length)<1e-5)return;
    const axis=delta.multiplyScalar(1/length);
    const reach=T.MathUtils.clamp(length,Math.abs(a-b)+1e-5,a+b-1e-5);
    const parallel=(a*a+reach*reach-b*b)/(2*reach);
    const plane=(elbowPole??elbow).clone().sub(origin);
    plane.addScaledVector(axis,-plane.dot(axis));
    if(plane.lengthSq()<1e-8){
        plane.set(0,0,-1).applyQuaternion(upper.parent.getWorldQuaternion(new T.Quaternion()));
        plane.addScaledVector(axis,-plane.dot(axis));
        if(plane.lengthSq()<1e-8)plane.set(1,0,0).cross(axis);
        if(plane.lengthSq()<1e-8)plane.set(0,1,0).cross(axis);
    }
    const solvedElbow=origin.clone().addScaledVector(axis,parallel)
        .addScaledVector(plane.normalize(),Math.sqrt(Math.max(0,a*a-parallel*parallel)));
    const solvedWrist=origin.clone().addScaledVector(axis,reach);

    function aim(bone,child,endpoint){
        const at=bone.getWorldPosition(new T.Vector3());
        const current=child.getWorldPosition(new T.Vector3()).sub(at).normalize();
        const desired=endpoint.clone().sub(at).normalize();
        if(!desired.lengthSq())return;
        const joint=bone.getWorldQuaternion(new T.Quaternion());
        solveAxisRotation(T,current,desired,joint.clone(),joint);
        const parent=bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
        bone.quaternion.slerp(parent.multiply(joint),weight);
        bone.updateWorldMatrix(false,true);
    }
    aim(upper,forearm,solvedElbow);
    aim(forearm,wrist,solvedWrist);
    return a+b;
}

import {compileCollapsedHandDirections} from './retarget-marker-confidence.mjs';
// Canonical input to every rig adapter. No avatar id, asset id, or accumulated
// playback state. A rig adapter maps these targets onto its own rest skeleton.
const frameSize=210, pointsPerFrame=70, unit=.0001;
const byMath=new WeakMap();
const sided=Object.freeze([
 Object.freeze({key:'L',arm:[5,7,62],leg:[9,11,13,15,17],fingers:42}),
 Object.freeze({key:'R',arm:[6,8,41],leg:[10,12,14,18,20],fingers:21})
]);
const mid=(a,b)=>a.clone().lerp(b,.5);
const dir=(a,b)=>b.clone().sub(a);
export function anatomicalBasis(T,up,across){
 const y=up.clone().normalize(),z=across.clone().cross(y).normalize();
 if(z.lengthSq()<.5)return new T.Quaternion();
 const x=y.clone().cross(z);
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
export function frameTiming(clip,seconds){
 if(!Number.isFinite(seconds))throw new TypeError('Invalid motion time');
 const phase=Math.min(clip.count-1,Math.max(0,seconds*clip.fps));
 const frame=Math.floor(phase);
 return {frame,next:clip.cuts?.includes(frame+1)?frame:Math.min(frame+1,clip.count-1),alpha:phase-frame};
}
export function sampleCanonicalSupport(T,clip,seconds){
 if(!clip.support)return [0,0,0];
 const {frame,next,alpha}=frameTiming(clip,seconds);
 return [0,1,2].map(i=>T.MathUtils.lerp(clip.support[frame*3+i],clip.support[next*3+i],alpha)/255);
}
export function createCanonicalRetargetTimeline(T,clip){
 if(!Number.isInteger(clip?.count)||clip.count<1||!Number.isFinite(clip.fps)||clip.fps<=0||clip.positions?.length!==frameSize*clip.count||clip.support&&clip.support.length!==3*clip.count)
  throw new TypeError('Invalid canonical motion');
 let byClip=byMath.get(T);if(!byClip){byClip=new WeakMap();byMath.set(T,byClip);}
 if(byClip.has(clip))return byClip.get(clip);
 const points=Array.from({length:pointsPerFrame},()=>new T.Vector3());
 const origin=new T.Vector3().fromArray(clip.positions,27).lerp(new T.Vector3().fromArray(clip.positions,30),.5).multiplyScalar(unit);
 const handRepairs=clip.repairMarkerCollapse?compileCollapsedHandDirections(T,clip,{bridge:clip.bridgeMarkerCollapse===true}):null;
 let previous=NaN;
 function samplePoints(seconds){
  if(seconds===previous)return points;
  const {frame,next,alpha}=frameTiming(clip,seconds);
  const a=frame*frameSize,b=next*frameSize;
  for(let i=0;i<points.length;i++){
   const at=j=>T.MathUtils.lerp(clip.positions[a+i*3+j],clip.positions[b+i*3+j],alpha)*unit;
   points[i].set(at(0),at(1),at(2));
  }
  previous=seconds;
  return points;
 }
 function sample(seconds){
  const p=samplePoints(seconds),time=handRepairs?frameTiming(clip,seconds):null;
  const pelvis=mid(p[9],p[10]),chest=mid(p[5],p[6]),neck=p[69].clone();
  return {points:p,pelvis,chest,neck,head:p[0].clone(),up:dir(pelvis,chest),
   hipAcross:dir(p[10],p[9]),shoulderAcross:dir(p[6],p[5]),rootDelta:dir(origin,pelvis),
   headUp:dir(neck,mid(p[1],p[2])),headAcross:dir(p[2],p[1]),
   support:sampleCanonicalSupport(T,clip,seconds),
   limbs:sided.map(({key,arm,leg,fingers},side)=>{
    const [a,b,c]=arm,[h,k,n,t,heel]=leg;
    const fingersByDigit=Array.from({length:5},(_,digit)=>[3,2,1,0].map(i=>p[fingers+digit*4+i]));
    const map=handRepairs?.[side],first=map?.get(time.frame),next=map?.get(time.next);
    function corrected(name,a,b){
     if(!first&&!next)return dir(p[a],p[b]);
     const at=(f,j)=>new T.Vector3().fromArray(clip.positions,f*frameSize+j*3).multiplyScalar(unit);
     const edge=f=>dir(at(f,a),at(f,b));
     return (first?.[name]?.clone()??edge(time.frame)).lerp(next?.[name]??edge(time.next),time.alpha);
    }
    return {key,upperArm:dir(p[a],p[b]),forearm:corrected('forearm',b,c),handConfidence:1-(first?1-time.alpha:0)-(next&&time.next!==time.frame?time.alpha:0),
     thigh:dir(p[h],p[k]),shin:dir(p[k],p[n]),foot:dir(p[n],p[t]),sole:dir(p[heel],p[t]),
     palmUp:corrected('palmUp',c,fingers+11),palmAcross:dir(fingersByDigit[4][0],fingersByDigit[1][0]),
     fingers:fingersByDigit.map(chain=>chain.slice(1).map((point,i)=>dir(chain[i],point)))};
   })};
 }
 const timeline=Object.freeze({samplePoints,sample,duration:clip.count/clip.fps});
 byClip.set(clip,timeline);
 return timeline;
}
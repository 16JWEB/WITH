import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
import {overheadFaceAccent,ARREST_OVERHEAD_MATCHES} from './arrest2-overhead-face-accent.mjs?v=1';
export const ARREST_HEAD_BEAT_REVISION='head-side-beat-test1';
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function arrestHeadBeat(seconds){
 const b=overheadFaceAccent(seconds);
 if(!b.weight)return null;
 let snap=0;
 for(const [i,t] of ARREST_OVERHEAD_MATCHES.entries()){
  const dt=seconds-t;
  const a=dt<0?smooth(1+dt/.075):1-smooth(dt/.145);
  snap+=(i%2?-1:1)*a;
 }
 return {...b,snap:clamp(snap,-1,1)};
}
export function bindArrestHeadBeat(T,rig,limbs=null){
 const m=resolveDanceSkeleton(rig).mapping;
 const isUsagi=limbs?.length===2;
 const arms=isUsagi?[...limbs].sort((a,b)=>b.side-a.side).map(l=>l.arm.bones.slice(0,3)):['L','R'].map(s=>['upperArm','lowerArm','hand'].map(k=>m[k+s]));
 if(!arms.every(a=>a?.length===3&&a.every(Boolean)))return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),p=o=>o.getWorldPosition(V()),q=o=>o.getWorldQuaternion(Q());
 const saved=new Map();
 const stats={frames:0,arms:0};
 const setQ=(obj,world)=>{obj.quaternion.copy(q(obj.parent).invert().multiply(world)).normalize();obj.updateWorldMatrix(false,true);};
 function clear(){if(saved.size){for(const [obj,r] of saved)obj.quaternion.copy(r);saved.clear();rig.updateWorldMatrix(true,true);}}
 function apply(seconds){
  const cue=arrestHeadBeat(seconds);if(!cue)return false;
  rig.updateWorldMatrix(true,true);
  const left=p(arms[0][0]),right=p(arms[1][0]),mid=left.clone().add(right).multiplyScalar(.5);
  const x=left.clone().sub(right),span=x.length(); if(!(span>.015))return false;x.multiplyScalar(1/span);
  const up=m.pelvis?p(m.neck??m.head??arms[0][0]).sub(p(m.pelvis)):V().set(0,1,0).applyQuaternion(q(rig));
  up.addScaledVector(x,-up.dot(x)).normalize();const forward=x.clone().cross(up).normalize();
  if(up.lengthSq()<.9||forward.lengthSq()<.9)return false;
  const head=m.head?p(m.head):mid.clone().addScaledVector(up,span*.57);
  const at=arms.map(a=>p(a[2]));
  // Preserve transitions from authored motion. Engage only while wrists are by the head, not lower poses.
  const near=at.map(v=>smooth((v.clone().sub(head).dot(up)/span+.54)/.34));
  if(Math.min(...near)<.025)return false;
  const diff=at[0].clone().sub(at[1]).dot(forward)/span;
  const depth=clamp(cue.depth-diff,-.24,.24)*cue.weight;
  for(const [i,arm] of arms.entries()){
   const [upper,elbow,wrist]=arm,sign=i===0?1:-1;
   const rel=at[i].clone().sub(head),strength=cue.weight*near[i],currentQ=q(wrist);
   const spread=clamp(.52-rel.dot(x)*sign,0,.26)*span*strength;
   const raise=clamp(span*.15-rel.dot(up),0,span*.18)*strength;
   const travel=forward.clone().multiplyScalar(sign*depth*span*.5+.050*cue.snap*span*strength).addScaledVector(x,sign*spread).addScaledVector(up,raise);
   const length=p(elbow).distanceTo(p(upper))+p(wrist).distanceTo(p(elbow));if(!(length>span*.20))continue;
   if(travel.length()>length*.20)travel.setLength(length*.20);
   for(const b of arm)saved.set(b,b.quaternion.clone());
   const goal=at[i].clone().add(travel);const pole=p(elbow);
   if(travel.length()>span*.002)aimArrest2Arm(T,upper,elbow,wrist,goal,1,pole);
   const axis=p(wrist).sub(p(elbow)).normalize();
   if(axis.lengthSq()>.8&&Math.abs(cue.snap)>.001)currentQ.premultiply(Q().setFromAxisAngle(axis,sign*cue.snap*strength*.27));
   setQ(wrist,currentQ);
   stats.arms++;
  }
  stats.frames++;
  rig.updateWorldMatrix(true,true);return true;
 }
 return {apply,clear,stats,revision:ARREST_HEAD_BEAT_REVISION};
}
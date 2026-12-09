// Stage 6: isolated source-PTS retarget candidate, existing 67-bone V2 rig.
// No calibrated root, absolute heading, wrist twist or physical laterality claim.
import {createMasterMotionV2,anatomy} from './master-motion-v2-admin.js?v=2';
import {wristSwing} from './ai-motion-wrist-admin.js';
import {fingerSwing,precisionBlocked,worseProximity} from './ai-motion-finger-swing-admin.js';
import {digitProximity,humanHandChains} from './ai-motion-continuity-admin.js';
const F=['thumb','index','middle','ring','pinky'], S=['L','R'];
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function createAIMotionReplay(T){
 const engine=createMasterMotionV2(T),V=a=>new T.Vector3(...a),Q=a=>a?new T.Quaternion().fromArray(a):new T.Quaternion();
 const usable=a=>finite(a,3)&&Math.hypot(...a)>1e-8;
 const fingers=S.flatMap(s=>F.flatMap(f=>[1,2,3].map(i=>f+i+s)));
 const map=S.flatMap((s,i)=>[
  ['upperArm'+s,i?'12-14':'11-13','forearm'+s],
  ['forearm'+s,i?'14-16':'13-15','hand'+s],
  ['thigh'+s,i?'24-26':'23-25','shin'+s],
  ['shin'+s,i?'26-28':'25-27','foot'+s],
  ['foot'+s,i?'30-32':'29-31','toe'+s]
 ]);
 function character(){return engine.character();}
 function validQ(a){return finite(a,4)&&Math.abs(Math.hypot(...a)-1)<.001;}
 function build(rows,trackId,{wristBend=false,fingerPrecision=false}={}){
  if(!Array.isArray(rows)||!rows.length||!trackId)throw Error('Invalid input');
  let prev=-Infinity;const keys=[];
  for(const [i,r] of rows.entries()){
   if(r.frame!==i||!Number.isFinite(r.relative_seconds)||r.relative_seconds<prev)throw Error('Invalid source timing');
   prev=r.relative_seconds;const c=r.motion_candidates?.find(v=>v.track_id===trackId);
   keys.push({t:prev,shot:r.shot_id,frame:i,c:c??null});
  }
  const first=keys.find(k=>k.c&&validQ(k.c.torso_quaternion_xyzw));
  if(!first)throw Error('No usable torso reference');
  const shot=first.shot,ref=Q(first.c.torso_quaternion_xyzw).invert();
  // Track IDs are shot-scoped. Do not fabricate cross-shot association.
  const scoped=keys.filter(k=>k.shot===shot);
  const begin=scoped.findIndex(k=>k.c&&validQ(k.c.torso_quaternion_xyzw));
  let finish=scoped.length-1;
  while(finish>begin&&!(scoped[finish].c&&validQ(scoped[finish].c.torso_quaternion_xyzw)))finish--;
  const segment=scoped.slice(begin,finish+1);
  return {trackId,keys:segment,reference:ref,start:segment[0].t,end:segment.at(-1).t,wristBend,fingerPrecision};
 }
 function applyKey(r,key,ref,wristBend=false,fingerPrecision=false){
  const c=key?.c,missing=[],applied={},I=Q();
  engine.apply(r,{}); // deterministic neutral preview; no invented observations
  if(!c||!validQ(c.torso_quaternion_xyzw))return {available:false,missing:['torso'],applied:[]};
  const torso=ref.clone().multiply(Q(c.torso_quaternion_xyzw)).normalize();
  // Torso relative to first observed torso; no global heading or translation.
  applied.pelvis=anatomy.constrain('pelvis',torso.toArray()).q;
  engine.apply(r,applied);
  function aim(name,dir,child){
   if(!usable(dir)){missing.push(name);return;}
   const b=r.bones[name],next=r.bones[child],parent=b.parent.getWorldQuaternion(Q());
   const target=V(dir).applyQuaternion(ref).applyQuaternion(parent.clone().invert()).normalize();
   const axis=next.position.clone().normalize();
   if(axis.lengthSq()<.99){missing.push(name);return;}
   const local=Q().setFromUnitVectors(axis,target);
   applied[name]=anatomy.constrain(name,local.toArray()).q;
   // Reapply existing anatomy controller so scapula/twist stay consistent.
   engine.apply(r,applied);
  }
  for(const [name,id,child] of map)aim(name,c.bone_direction_vectors?.[id],child);
  const wristApplied=[];
  for(const s of S){
   const side=s==='L'?'pose_left':'pose_right',name='hand'+s;
   if(wristBend&&applied['forearm'+s]){
    const bone=r.bones[name],axis=V(anatomy.rules[name].axis);
    const q=wristSwing(T,c.v8_wrist_candidates?.[side],ref,bone.parent.getWorldQuaternion(Q()),axis);
    if(q){applied[name]=anatomy.constrain(name,q.toArray()).q;wristApplied.push(side);}
   }
   const h=c.hand_geometry_separate_model_space?.find(h=>h.side===(s==='L'?'pose_left':'pose_right'));
   for(const f of F)for(let i=1;i<=3;i++){
    const name=f+i+s,a=h?.finger_angles_deg?.[f]?.[i-1];
    if(!Number.isFinite(a)||a<0||a>180){missing.push(name);continue;}
    // Interior angle -> bounded rig flex candidate, not measured axial twist/spread.
    const rule=anatomy.rules[name],deg=Math.max(0,Math.min(rule.vr[1],180-a));
    applied[name]=anatomy.constrain(name,anatomy.angleAxis(rule.v,deg)).q;
   }
  }
  engine.apply(r,applied);
  const precisionApplied=[],precisionRejected=[],precisionBaseline=fingerPrecision?Object.fromEntries(fingers.map(n=>[n,r.bones[n].quaternion.toArray()])):null;
  if(fingerPrecision)for(const s of S){
   const h=c.hand_geometry_separate_model_space?.find(v=>v.side===(s==='L'?'pose_left':'pose_right'));
   if(precisionBlocked(c,h)){precisionRejected.push({side:s,reason:'source_continuity_review'});continue;}
   const trial={};for(const f of F)for(let i=1;i<=3;i++){const n=f+i+s,q=fingerSwing(T,h,f,i,s);if(q&&applied[n])trial[n]=q;}
   if(!Object.keys(trial).length)continue;
   const before=digitProximity(T,humanHandChains(T,r,s),.012);
   engine.apply(r,{...applied,...trial});
   const after=digitProximity(T,humanHandChains(T,r,s),.012);
   if(worseProximity(before,after)){engine.apply(r,applied);precisionRejected.push({side:s,reason:'new_or_worse_centerline_proximity'});}
   else{Object.assign(applied,trial);precisionApplied.push(...Object.keys(trial));}
  }
  return {available:true,missing,applied:Object.keys(applied),wristApplied,precisionApplied,precisionRejected,precisionBaseline,wristTwist:'unresolved',root:'stationary_preview_only'};
 }
 function bake(clip){
  const r=character();
  try{return {...clip,keys:clip.keys.map(k=>{
   const status=applyKey(r,k,clip.reference,clip.wristBend,clip.fingerPrecision);
   return {...k,status,q:Object.fromEntries(r.skeleton.bones.map(b=>[b.name,b.quaternion.toArray()]))};
  })};}finally{r.dispose();}
 }
 function sample(r,clip,t){
  if(!Number.isFinite(t))throw Error('Invalid seek');
  const keys=clip.keys;
  if(t<clip.start||t>clip.end){engine.apply(r,{});return {available:false,reason:'outside_source_span'};}
  let lo=0,hi=keys.length-1;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(keys[m].t<=t)lo=m;else hi=m-1;}
  const a=keys[lo],b=keys[Math.min(lo+1,keys.length-1)];
  const blend=t>a.t&&b.t>a.t;
  if(!a.status.available||(blend&&(!b.status.available||b.frame!==a.frame+1||b.shot!==a.shot||b.t-a.t>.10))){
   engine.apply(r,{});return {available:false,reason:'missing_or_discontinuous_observation'};
  }
  if(blend&&clip.fingerPrecision&&[a,b].some(k=>k.c?.v4_track_evidence?.status==='spatial_jump_review')){engine.apply(r,{});return {available:false,reason:'spatial_continuity_review'};}
  const u=blend?(t-a.t)/(b.t-a.t):0;
  for(const bone of r.skeleton.bones){
   const n=bone.name;
   // Neutral channels are explicit fallback, not recovered motion.
   bone.quaternion.fromArray(a.q[n]);
   if(blend)bone.quaternion.slerp(Q(b.q[n]),u).normalize();
  }
  r.group.updateMatrixWorld(true);r.skeleton.update();
  const precisionMidpointFallback=[];
  if(blend&&clip.fingerPrecision&&a.status.precisionBaseline&&b.status.precisionBaseline){
   for(const s of S){
    const side=s==='L'?'pose_left':'pose_right',names=fingers.filter(n=>n.endsWith(s));
    if(![a,b].some(k=>k.status.precisionApplied?.some(n=>n.endsWith(s))))continue;
    const proposed=Object.fromEntries(names.map(n=>[n,r.bones[n].quaternion.clone()]));
    const after=digitProximity(T,humanHandChains(T,r,s),.012);
    for(const n of names)r.bones[n].quaternion.fromArray(a.status.precisionBaseline[n]).slerp(Q(b.status.precisionBaseline[n]),u).normalize();
    r.group.updateMatrixWorld(true);r.skeleton.update();
    const before=digitProximity(T,humanHandChains(T,r,s),.012);
    const flagged=[a,b].some(k=>precisionBlocked(k.c,k.c?.hand_geometry_separate_model_space?.find(h=>h.side===side)));
    if(flagged||worseProximity(before,after))precisionMidpointFallback.push({side:s,reason:flagged?'source_continuity_review':'new_or_worse_centerline_proximity'});
    else for(const n of names)r.bones[n].quaternion.copy(proposed[n]);
    r.group.updateMatrixWorld(true);r.skeleton.update();
   }
  }
  return {available:true,precisionMidpointFallback,missing:[...new Set([...a.status.missing,...(blend?b.status.missing:[])])],frame:a.frame,alpha:u};
 }
 return {character,build,bake,sample,fingers};
}

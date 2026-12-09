// M3 integration gate. Never treat screen-space evidence as playable 3D motion.
import {compileClip,names} from './master-motion-admin.js';
import {createUsagiRetargeter} from './usagi-retarget-admin.js';
import {createUsagiMotionV2} from './usagi-motion-v2-admin.js';
import {createFaceGestureGuard} from './usagi-face-gesture-guard-admin.js';
import {createFaceGestureGuardV3} from './usagi-face-gesture-guard-v3-admin.js';
export const M3_SOURCE=Object.freeze({sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',frames:1236,fps:30,cut:350,member:'M3'});
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function importM3Clip(data){
 if(data?.sourceSha256!==M3_SOURCE.sha256||data.member!=='M3'||data.fps!==30||data.cutFrame!==350||data.status!=='reviewed-3d-retarget'||data.frames?.length!==1236)throw Error('M3 전신 3D 안무 검수 데이터가 필요합니다. 1C 화면 좌표는 재생할 수 없습니다.');
 for(let i=0;i<data.frames.length;i++){const f=data.frames[i];if(f.frame!==i||!finite(f.root,3)||!finite(f.contact,2)||!f.joints||names.some(n=>!finite(f.joints[n],4)||Math.hypot(...f.joints[n])<1e-8))throw Error('M3 누락된 3D 프레임/관절: '+i);}
 return compileClip({id:'arrest-M3-reviewed',source:'human-estimate',fps:30,frames:data.frames});
}
export function createM3Player(T,target,clip){
 if(clip?.id!=='arrest-M3-reviewed'||clip.frameCount!==1236)throw Error('Reviewed M3 clip required');
 const ctl=createUsagiRetargeter(T,target);
 return {apply(t){t=Math.max(0,Math.min(clip.duration,t));return ctl.apply(clip.sample(t),{time:t});},reset:()=>ctl.reset()};
}
// Separate silent cartoon gesture study, never inserted into M3 timing.
// Screen-side examples observed at 15.6/16.2 and 19.2/19.8 in the short cartoon,
// not synchronized to the 41.2 s human reference. Cross/point are capability tests.
const cues=[['neutral','neutral'],['open','ok'],['ok','open'],['cross','point'],['point','cross'],['neutral','neutral']];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function gestureAt(t){
 const x=Math.max(0,Math.min(5,Number.isFinite(t)?t:0)),i=Math.min(4,Math.floor(x)),mix=smooth((x-i)/.64);
 return [0,1].map(s=>({from:cues[i][s],to:cues[i+1][s],mix}));
}
export function createArrestGestureStudy(T,{rig,limbs,hands,bodyClearance=null,quality='v3'}){
 const motion=createUsagiMotionV2(limbs),origin=rig.position.clone(),q=rig.quaternion.clone(),guard=bodyClearance?(quality==='legacy'?createFaceGestureGuard:createFaceGestureGuardV3)(T,{rig,limbs,bodyClearance}):null;let diagnostics=[];
 // Fixed-time pose knots make the nonlinear clearance solver independent of
 // playback FPS and seeking. Cache only arm transforms, not skinned geometry.
 const knots=new Map(),knotRate=8;
 function applyRaw(t,solveGuard=true){
  guard?.reset?.();const cue=gestureAt(t),poses={},reach=[],okAccents=[];
  for(let i=0;i<2;i++){
   const l=limbs[i],a=cue[i],s=l.side;
   const active=(a.from==='neutral'?0:1)*(1-a.mix)+(a.to==='neutral'?0:1)*a.mix;
   // Reach toward the outer lower cheek with the original shoulder attachment.
   // Short limb cannot be guaranteed to touch the eye/cheek on all body shapes.
   const accent=(a.from==='ok'?1:0)*(1-a.mix)+(a.to==='ok'?1:0)*a.mix;
   poses[s<0?'left':'right']={arm:{length:1+.25*active,spread:s*(22+112*active),pitch:-28*active,yaw:s*12*active,flex:-8-(35+20*accent)*active,roll:s*18*active,tipPitch:-12*active,tipTwist:s*35*active,tipSide:s*15*active},leg:{flex:7+6*active}};
   reach[i]=active;okAccents[i]=accent;const phase=quality==='legacy'?a.mix:a.from==='neutral'?smooth((a.mix-.24)/.76):a.to==='neutral'?smooth(a.mix/.76):a.mix;hands[i].blend(a.from,a.to,phase);
  }
  motion.apply(poses);rig.position.copy(origin);rig.quaternion.copy(q);rig.rotateZ(.035*Math.sin(Math.PI*t)*Math.sin(Math.PI*Math.min(5,Math.max(0,t))/5));rig.updateMatrixWorld(true);
  diagnostics=guard&&solveGuard?limbs.map((l,i)=>guard.apply(l,quality==='legacy'?hands[i].amount:reach[i],okAccents[i])):[];
  const low=Math.min(...limbs.map(l=>l.leg.minY()));rig.position.y+=.012-low;rig.updateMatrixWorld(true);
  return cue;
 }
 function knot(index){
  if(!knots.has(index)){
   applyRaw(index/knotRate);
   knots.set(index,limbs.map(l=>({position:l.arm.group.position.clone(),rotations:l.arm.bones.map(b=>b.quaternion.clone())})));
  }
  return knots.get(index);
 }
 function apply(t){
  if(!guard||quality==='legacy')return applyRaw(t);
  const time=Math.max(0,Math.min(5,Number.isFinite(t)?t:0)),x=time*knotRate,lo=Math.floor(x),hi=Math.min(5*knotRate,lo+1),mix=x-lo;
  const a=knot(lo),b=mix>1e-9?knot(hi):a;
  // Preserve the continuous authored limb lengths, hand morph and root motion
  // at the requested time. Only the solved arm orientation/anchor is interpolated.
  const cue=applyRaw(time,false);
  const before=limbs.map(l=>({metric:guard.inspect(l),position:l.arm.group.position.clone()}));
  limbs.forEach((l,i)=>{
   l.arm.group.position.copy(a[i].position).lerp(b[i].position,mix);
   l.arm.bones.forEach((bone,j)=>bone.quaternion.copy(a[i].rotations[j]).slerp(b[i].rotations[j],mix));
  });
  rig.updateMatrixWorld(true);
  // Measure the actual interpolated mesh, not the cached endpoint metrics.
  diagnostics=limbs.map((l,i)=>{const m=guard.inspect(l);return {before:before[i].metric.max,after:m.max,samples:m.count,fingerDepth:m.fingerMax,fingerVisible:m.fingers?m.visible/m.fingers:0,meanY:m.meanY,meanZ:m.meanZ,anchorShift:l.arm.group.position.distanceTo(before[i].position)};});
  return cue;
 }
 function reset(){guard?.reset?.();motion.reset();hands.forEach(h=>h.reset());rig.position.copy(origin);rig.quaternion.copy(q);rig.updateMatrixWorld(true);}
 return {apply,reset,get diagnostics(){return diagnostics;}};
}

import {aimArrest2Arm} from './arrest2-quick-fix.mjs';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';
import {requireDanceRigProfile} from './dance-rig-profiles.mjs';
import {createNeutralSoleDriver,createStandingSoleSampler} from './firestarter-standing-soles.mjs';

// One short support sequence on each side of the edited splice. Times are
// shared beats on the song clock. The target is the character's sampled
// landing, not a foot from another dancer or an absolute map coordinate.
const schedule={
 'duet-a':[
  {side:1,in:22.31,load:22.40,ref:22.43,release:22.48,out:22.58},
  {side:0,in:22.49,load:22.65,ref:22.75,release:22.84,out:22.99},
  {side:1,in:22.79,load:22.99,ref:23.08,release:23.16,out:23.28},
 ],
 'duet-b':[
  {side:1,in:22.25,load:22.43,ref:22.48,release:22.85,out:23.06,anchor:.65,transfer:true},
  {side:0,in:22.82,load:22.98,ref:23.10,release:23.24,out:23.37,anchor:.7},
 ],
};
const ease=(v)=>{const u=Math.max(0,Math.min(1,v));return u*u*u*(10+u*(-15+6*u));};
const weight=(t,r)=>ease((t-r.in)/(r.load-r.in))*(1-ease((t-r.release)/(r.out-r.release)));

export function bindNeonWalkoffPlant(T,{id,original,characterId,limbs,floorRoot,groundHeightAt,pose}){
 const events=schedule[id];if(!events||typeof groundHeightAt!=='function')return null;
 const profile=requireDanceRigProfile(characterId),compact=profile.family==='compact';
 const m=resolveDanceSkeleton(original,profile.mapping).mapping;
 const carrier=compact?original:floorRoot??original.parent;
 const holder=carrier?.parent;
 if(!holder)return null;
 const v=()=>new T.Vector3(),quat=()=>new T.Quaternion();
 const legs=['L','R'].map((s,i)=>{
  if(compact){
   const part=limbs?.find(l=>l.side===(i===0?1:-1))?.leg;
   if(!part?.skin)return null;
   return {chain:part.bones.slice(0,3),skin:part.skin};
  }
  const chain=['thigh','shin','foot'].map(k=>m[k+s]);
  if(chain.some(b=>!b))return null;
  return {chain,toe:m['toe'+s],orient:createNeutralSoleDriver(T,chain[2],m['toe'+s])};
 });
 if(legs.some(l=>!l||l.chain.length!==3))return null;
 const sampler=compact?null:createStandingSoleSampler(T,original,legs.map(l=>({ankle:l.chain[2]})),{syncAttachedBind:true});
 if(!compact&&!sampler)return null;
 const scratch=v();
 function sole(i){
  if(sampler)return sampler(i);
  const mesh=legs[i].skin;mesh.updateMatrixWorld(true);
  let min=Infinity;
  for(let k=0;k<mesh.geometry.attributes.position.count;k+=3){
   mesh.getVertexPosition(k,scratch).applyMatrix4(mesh.matrixWorld);
   min=Math.min(min,scratch.y);
  }
  return min;
 }
 const anchors=[];
 for(const event of events){
  pose.apply(event.ref); original.updateWorldMatrix(true,true);
  const ankle=legs[event.side].chain[2];
  anchors.push(holder.worldToLocal(ankle.getWorldPosition(v())));
 }
 pose.apply(0);
 const current=v(),target=v(),world=v(),shift=v(),knee=v(),fore=v(),hip=v(),rawQ=quat(),normal=quat(),local=quat();
 // Plant B on its first outsole contact and let the hips travel over it. The
 // look-ahead curve spreads the small reach correction into the loading phase.
 const heelGap=.003;
 const correctionFor=(plans,lower)=>{
  const push=v();
  for(const {e,w,target} of plans){if(!e.transfer)continue;
   const [a,b,c]=legs[e.side].chain;
   a.getWorldPosition(hip);b.getWorldPosition(knee);c.getWorldPosition(current);
   const radius=hip.distanceTo(knee)+knee.distanceTo(current)-.075;
   const r=Math.hypot(target.x-hip.x,target.z-hip.z),dy=Math.max(0,hip.y-lower-target.y);
   const fit=Math.sqrt(Math.max(0,radius*radius-dy*dy));
   if(r>fit&&r>1e-6){const amount=Math.min(.28, (r-fit)*2)*w;push.set((target.x-hip.x)*amount/r,0,(target.z-hip.z)*amount/r);}
  }
  push.y=-lower;return push;
 };
 const solve=(t,collect=false)=>{
  if(t<22.25||t>23.37)return;
  original.updateWorldMatrix(true,true);
  const plans=[];
  let lower=0;
  for(const [j,e] of events.entries()){
   const w=weight(t,e);if(w<=0)continue;
   const l=legs[e.side],[a,b,c]=l.chain;
   c.getWorldPosition(current);b.getWorldPosition(knee);a.getWorldPosition(hip);
   target.copy(anchors[j]);holder.localToWorld(target);
   const maxShift=e.transfer ? .27 : .105;shift.copy(target).sub(current);shift.y=0;shift.clampLength(0,maxShift);
   target.copy(current).addScaledVector(shift,w*(e.transfer?.9:e.anchor??1));
   rawQ.copy(c.quaternion);
   if(l.toe){
    fore.copy(l.toe.getWorldPosition(world)).sub(current);
    l.orient?.(fore,0,w*(e.anchor?.26:.66));
   }
   const ground=groundHeightAt(target.x,target.z),skinY=sole(e.side);
   const rotation=c.getWorldQuaternion(quat());
   c.quaternion.copy(rawQ);c.updateWorldMatrix(false,true);
   if(!Number.isFinite(ground+skinY))continue;
   const correction=Math.max(-.13,Math.min(.075,ground+heelGap-skinY));
   target.y=current.y+correction*w;
   const radius=hip.distanceTo(knee)+knee.distanceTo(current)-.002;
   const run=Math.hypot(target.x-hip.x,target.z-hip.z);
   const rise=Math.sqrt(Math.max(0,radius*radius-run*run));
   if(e.anchor!==undefined)lower=Math.max(lower,w*Math.min(.062,Math.max(0,hip.y-target.y-rise)));
   plans.push({e,w,target:target.clone(),rotation});
  }
  if(collect)return correctionFor(plans,lower);
  const idx=t*60-start,lo=Math.floor(idx),mix=idx-lo;
  if(corrections.length&&idx>=0&&lo+1<corrections.length){
   shift.copy(corrections[lo]).lerp(corrections[lo+1],mix);
   lower=Math.max(0,-shift.y);
   if(shift.lengthSq()>1e-10){
    carrier.getWorldPosition(world);world.add(shift);
    carrier.position.copy(holder.worldToLocal(world));carrier.updateWorldMatrix(false,true);
   }
  } else if(lower>.00005){
   carrier.getWorldPosition(world);world.y-=lower;
   carrier.position.copy(holder.worldToLocal(world));carrier.updateWorldMatrix(false,true);
  }
  for(const {e,target,rotation,w} of plans){
   const l=legs[e.side],[a,b,c]=l.chain;
   a.getWorldPosition(hip);b.getWorldPosition(knee);c.getWorldPosition(current);
   const radius=hip.distanceTo(knee)+knee.distanceTo(current)-.001;
   const dy=Math.max(-radius+.001,Math.min(radius-.001,target.y-hip.y));
   target.y=hip.y+dy;
   const horizon=Math.sqrt(Math.max(0,radius*radius-dy*dy)),dx=target.x-hip.x,dz=target.z-hip.z,run=Math.hypot(dx,dz);
   if(run>horizon){target.x=hip.x+dx*horizon/run;target.z=hip.z+dz*horizon/run;}
   aimArrest2Arm(T,a,b,c,target,1,knee);
   c.quaternion.copy(c.parent.getWorldQuaternion(local).invert().multiply(rotation));
   c.updateWorldMatrix(false,true);
  }
  // During B's reach adjustment do not lower the opposite swing shoe into the floor.
  if(lower>.00005)for(let i=0;i<2;i++){
   if(plans.some(p=>p.e.side===i))continue;
   const l=legs[i],[a,b,c]=l.chain;
   c.getWorldPosition(current);
   const diff=groundHeightAt(current.x,current.z)+heelGap-sole(i);
   if(!Number.isFinite(diff)||diff<=0)continue;
   b.getWorldPosition(knee);c.getWorldQuaternion(normal);
   target.copy(current);target.y+=Math.min(.07,diff);
   aimArrest2Arm(T,a,b,c,target,1,knee);
   c.quaternion.copy(c.parent.getWorldQuaternion(local).invert().multiply(normal));c.updateWorldMatrix(false,true);
  }
  original.skeleton?.update();
 };
 const start=1324,end=1408,corrections=[];
 if(events.some(e=>e.transfer)){
  const raw=[];
  for(let f=start;f<=end;f++){
   pose.apply(f/60);raw.push(solve(f/60,true)||v());
  }
  for(let i=0;i<raw.length;i++){
    const average=v();let sum=0;const R=8;
    for(let j=-R;j<=R;j++){const w=.5+.5*Math.cos(Math.PI*j/(R+1));average.addScaledVector(raw[i+j]??v(),w);sum+=w;}
    corrections.push(average.divideScalar(sum));
  }
  // At the observed toe-off, carry the current correction into the swing and let
  // it fade through the next step. Switching back to the raw knee here would snap.
  pose.apply(1371/60);solve(1371/60);
  const planted=legs[1].chain.map(b=>b.quaternion.clone());
  pose.apply(1371/60);
  const from=legs[1].chain.map((b,i)=>b.quaternion.clone().invert().multiply(planted[i]));
  pose.apply(0);
  return t=>{
   const raw=legs[1].chain.map(b=>b.quaternion.clone());
   solve(t);
   const frame=t*60;
   if(frame<1371 || frame>1400)return;
   const fade=1-ease((frame-1371)/18);
   const strength=ease((frame-1371)/3)*ease((1400-frame)/7);
   if(strength<1e-5)return;
   const [a,b,c]=legs[1].chain;
   for(const [j,bone] of [a,b,c].entries()){
    const q=raw[j].multiply(quat().slerp(from[j],fade));
    bone.quaternion.slerp(q,strength);
   }
   a.updateWorldMatrix(false,true);
   c.getWorldPosition(current);
   const gap=groundHeightAt(current.x,current.z)+heelGap-sole(1);
   if(Number.isFinite(gap)&&gap>0){
    b.getWorldPosition(knee);c.getWorldQuaternion(normal);target.copy(current);target.y+=gap;
    aimArrest2Arm(T,a,b,c,target,1,knee);
    c.quaternion.copy(c.parent.getWorldQuaternion(local).invert().multiply(normal));
    c.updateWorldMatrix(false,true);
   }
   original.skeleton?.update();
  };
 }
 return solve;
}

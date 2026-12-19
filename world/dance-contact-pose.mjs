import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';

// Sample the actual rendered pose after the retargeter updates it, independent of dance ID.
export function createDanceContactPose(T,{player,compactRig,contacts}){
 const rigs=new WeakMap(),center=new T.Vector3(),playerWorld=new T.Vector3(),point=new T.Vector3();
 const compact=contacts.map(c=>c.children[0]).filter(Boolean);
 const compactEntry={center:compactRig,feet:compact,toes:[],heights:compact.map(()=>0)};
 function entry(rig){
  if(rig===compactRig)return compactEntry;
  if(!rigs.has(rig)){
   const m=resolveDanceSkeleton(rig).mapping;
   rigs.set(rig,{center:m.pelvis??rig,feet:[m.footL??m.toeL,m.footR??m.toeR],toes:[m.toeL,m.toeR],heights:[],calibrated:false});
  }
  return rigs.get(rig);
 }
 function readFoot(e,i){
  const foot=e.feet[i];if(!foot)return null;
  foot.getWorldPosition(point);
  const x=point.x,z=point.z;
  let y=point.y;
  if(e.toes[i]&&e.toes[i]!==foot)y=Math.min(y,e.toes[i].getWorldPosition(point).y);
  return [x,y,z].every(Number.isFinite)?{x,y,z}:null;
 }
 return {
  calibrate(rig){
   if(!rig||rig===compactRig)return;
   const e=entry(rig);if(e.calibrated)return;
   player.getWorldPosition(playerWorld);
   const heights=e.feet.map((_,i)=>{
    const f=readFoot(e,i);return f?Math.min(.34,Math.max(-.1,f.y-playerWorld.y)):null;
   });
   if(heights.some(Number.isFinite)){e.heights=heights;e.calibrated=true;}
  },
  sample(rig){
   if(!rig)return null;
   const e=entry(rig);e.center.getWorldPosition(center);
   if(![center.x,center.z].every(Number.isFinite))return null;
   const feet=e.feet.map((_,i)=>{
    const foot=readFoot(e,i),height=e.heights[i];
    return foot&&Number.isFinite(height)?{x:foot.x,z:foot.z,y:foot.y-height}:null;
   }).filter(Boolean);
   return {x:center.x,z:center.z,feet};
  }
 };
}

// Use the posed surface. Keep the pelvis primary through cross-steps and kicks.
export function chooseDanceReceiver(pose,floorAt){
 if(!pose)return null;
 const base=floorAt(pose.x,pose.z);
 if(!Number.isFinite(base))return null;
 let min=Infinity,sx=0,sz=0,n=0;
 const feet=[];
 for(const foot of pose.feet){
  const floor=floorAt(foot.x,foot.z);
  if(!Number.isFinite(floor)||Math.abs(floor-base)>.33)continue;
  const gap=foot.y-floor;min=Math.min(min,gap);feet.push([foot,gap]);
 }
 for(const [foot,gap] of feet){
  if(gap>min+.12)continue;
  sx+=foot.x;sz+=foot.z;n++;
 }
 const dx=n?sx/n-pose.x:0,dz=n?sz/n-pose.z:0;
 const t=Math.min(.22,.12/(Math.hypot(dx,dz)||1));
 const x=pose.x+dx*t,z=pose.z+dz*t;
 const adjusted=floorAt(x,z);
 const useBias=Number.isFinite(adjusted)&&Math.abs(adjusted-base)<=.16;
 return {x:useBias?x:pose.x,z:useBias?z:pose.z,floor:useBias?adjusted:base,gap:Number.isFinite(min)?min:null};
}

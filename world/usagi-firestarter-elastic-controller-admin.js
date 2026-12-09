// Isolated USAGI MOTION V2 stage 4 derivative of firestarter-preview-dance.js; legacy controller remains unchanged.
// WITH Mojiri stage 6 — original comedy dance inspired by the supplied still pose.
const DURATION=3.2,TAU=Math.PI*2,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function mojiriDancePose(seconds){
 const t=((seconds%DURATION)+DURATION)%DURATION,phase=t/DURATION*TAU;
 const sway=Math.sin(phase*2),beat=Math.sin(phase*4+.35),pulse=.5-.5*Math.cos(phase*8);
 const legs=[-1,1].map(side=>{
  const lift=smooth(Math.max(0,side*sway));
  return [-42*lift+5,12+67*lift,-9-15*lift];
 });
 const arms=[-1,1].map(side=>{
  const cross=.5+.5*side*beat;
  return [mix(72,-38,cross),mix(-24,-61,cross),mix(72,96,cross),side*(9+7*pulse)];
 });
 return {roll:.13*sway,tilt:-.045+.035*beat,yaw:.10*sway,bob:.028*pulse,arms,legs,ear:.045*beat};
}
// FIRESTARTER only. Keep coupled garment layers on the same attenuation
// factor. A zero-morph retry is needed only if the current surface clips.
// Never replace a better moving pose with a worse static one.
export function settleFirestarterCostumes(meshes,sampleLow,clearance=.012){
 let low=sampleLow(),gain=1,passes=1;
 if(!Number.isFinite(low)||low>=clearance-.004)return {low,gain,passes};
 const saved=[];
 for(const mesh of meshes){
  const u=mesh.userData||{},w=mesh.morphTargetInfluences;
  if(!mesh.isSkinnedMesh&&w?.length&&(u.elsaClothMotion||u.elsaBraidMotion||u.scarfMotionEight)&&w.some(v=>Number.isFinite(v)&&Math.abs(v)>1e-5))saved.push([w,w.slice()]);
 }
 if(!saved.length)return {low,gain,passes};
 const apply=f=>{for(const [w,old] of saved)for(let i=0;i<w.length;i++)w[i]=old[i]*f;};
 const original=low;apply(0);const neutral=sampleLow();passes++;
 if(!Number.isFinite(neutral)||neutral<=original){apply(1);return {low,gain,passes};}
 gain=clamp((neutral-clearance)/(neutral-original),0,1);
 if(gain>0){apply(gain);low=sampleLow();passes++;if(!Number.isFinite(low)||low<neutral&&low<clearance-.004){apply(0);gain=0;low=neutral;}}
 else low=neutral;
 return {low,gain,passes};
}
// Dance-only visual contact. Never move the character to support a long train.
// Work on a reusable private geometry, retaining source geometry and morphs.
// Ground projection is not a cloth physics simulation; it fixes the visible
// below-ground vertices while the existing limb capsule guard handles motion.
export function createFirestarterGarmentFloor(T,heightAt,guard=null){
 const states=new Map(),box=new T.Box3(),matrix=new T.Matrix4(),v=new T.Vector3(),local=new T.Vector3(),world=new T.Vector3(),delta=new T.Vector3(),target=new T.Vector3();
 const indexed=new WeakMap();let reuse=new WeakMap();
 function indices(g){let a=indexed.get(g);if(a)return a;const p=g.attributes.position;if(g.index)a=Uint32Array.from(new Set(g.index.array));else a=Uint32Array.from({length:p.count},(_,i)=>i);indexed.set(g,a);return a;}
 function restore(){for(const [mesh,s] of states)if(mesh.geometry===s.live){mesh.geometry=s.source;mesh.frustumCulled=s.culled;}}
 function clear(){restore();for(const s of states.values())s.live.dispose();states.clear();reuse=new WeakMap();}
 function project(mesh,force=false,stableKey=null){
  if(!mesh?.geometry?.attributes?.position||mesh.isSkinnedMesh||!mesh.getVertexPosition)return {changed:0,visited:0};
  let s=states.get(mesh);if(s&&mesh.geometry!==s.source){if(mesh.geometry===s.live){mesh.geometry=s.source;mesh.frustumCulled=s.culled;}else{s.live.dispose();states.delete(mesh);s=null;}}
  const g=mesh.geometry,source=g.attributes.position;
  // Opt-in only for a fixed terrain and exactly repeated pose. The caller
  // includes rig transform, neck angles and appearance mode in stableKey.
  const key=stableKey==null?null:JSON.stringify([stableKey,mesh.matrixWorld.elements,source.version,mesh.morphTargetInfluences??[],(g.morphAttributes.position??[]).map(a=>a.version)]);
  const cached=key===null?null:reuse.get(mesh);
  if(cached&&cached.g===g&&cached.key===key){
   if(cached.changed&&s){mesh.geometry=s.live;mesh.frustumCulled=false;}
   return {changed:cached.changed,visited:0,rebuilt:false,reused:true};
  }
  // A conservative broad phase for normal upright movement. Floor phases
  // scan every referenced vertex, including the seams, at either mesh LOD.
  if(!force){
   if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
   let high=-Infinity;for(const x of [box.min.x,box.max.x,(box.min.x+box.max.x)/2])for(const z of [box.min.z,box.max.z,(box.min.z+box.max.z)/2])high=Math.max(high,heightAt(x,z));
   if(box.min.y>high+.15)return {changed:0,visited:0};
  }
  const ids=indices(g);let changed=0;matrix.copy(mesh.matrixWorld).invert();
  const u=mesh.userData||{},guardLoose=force&&guard&&(u.elsaClothMotion||u.elsaBraidMotion||u.scarfMotionEight);
  let base=1;if(!g.morphTargetsRelative&&mesh.morphTargetInfluences)base-=mesh.morphTargetInfluences.reduce((a,b)=>a+b,0);
  if(Math.abs(base)<1e-5)return {changed:0,visited:0};
  for(const i of ids){
   mesh.getVertexPosition(i,v);world.copy(v).applyMatrix4(mesh.matrixWorld);
   const gap=heightAt(world.x,world.z)+.012-world.y;
   if(!Number.isFinite(gap))continue;
   target.copy(world);if(gap>0)target.y+=gap;
   if(guardLoose)guard(world,target);
   if(target.distanceToSquared(world)<1e-12)continue;
   if(!s){const live=g.clone();s={source:g,live,culled:mesh.frustumCulled,next:new Float32Array(source.array.length)};states.set(mesh,s);}
   if(!changed)s.next.set(source.array);
   // A displacement vector uses the inverse linear transform only; no
   // repeated homogeneous point transform for a pure world-height offset.
   const m=matrix.elements,dx=target.x-world.x,dy=target.y-world.y,dz=target.z-world.z,k=i*3;
   s.next[k]=source.getX(i)+(m[0]*dx+m[4]*dy+m[8]*dz)/base;
   s.next[k+1]=source.getY(i)+(m[1]*dx+m[5]*dy+m[9]*dz)/base;
   s.next[k+2]=source.getZ(i)+(m[2]*dx+m[6]*dy+m[10]*dz)/base;changed++;
  }
  let rebuilt=false;
  if(changed){const a=s.live.attributes.position.array;let dirty=false;
   for(let i=0;i<a.length;i++)if(a[i]!==s.next[i]){dirty=true;break;}
   if(dirty){a.set(s.next);s.live.attributes.position.needsUpdate=true;s.live.computeVertexNormals();rebuilt=true;}
   mesh.geometry=s.live;mesh.frustumCulled=false;
  }
  if(key!==null)reuse.set(mesh,{g,key,changed});else reuse.delete(mesh);
  return {changed,visited:ids.length,rebuilt};
 }
 return {project,restore,clear};
}
export function createMojiriDance(T,{rig,limbs,ears,heightAt,footMeshes=()=>[],pose=mojiriDancePose,duration=DURATION,advancedContact=false,bodyClearance=null,bodyGroundPoints=null,oneShot=false,headRig=null,moveRoot=null,floorMeshes=()=>[],canFloor=null,onFloorBlocked=null,isFloorCostume=null,updateFloorCostumes=null,floorCacheKey=null,elasticLimbs=false}){
 const bones=limbs.flatMap(l=>[...l.arm.bones,...l.leg.bones]);
 // Group transforms are saved only for the advanced dance; cancellation must restore attachment roots too.
 const groups=advancedContact?limbs.flatMap(l=>[l.arm.group,l.leg.group]):[],nodes=[rig,...groups,...bones,...ears];
 const temp=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
 let rest=null,time=0,entry=0,stopping=false,exit=0,exitWeight=0,exitPose=null,lastFloor=0,exitHead=null,previousTravel=null,rootSpeed=0,travelTime=0,floorApproved=false,lastYaw=0;
 const anchor=new T.Vector3(),footPoint=new T.Vector3();
 const motion={speed:0,yaw:0,vy:0,air:false,landing:false,turn:0,floor:0,recovering:false,reset:false};let previousMotion=null;
 const contactSamples=new WeakMap(),contactSkins=[],floorSamples=new WeakMap(),deferredFloorMeshes=[],floorSeen=new Set();let costumesUpdated=false;
 const clothInv=new T.Matrix4(),clothP=new T.Vector3(),clothTry=new T.Vector3(),clothBest=new T.Vector3(),clothDirection=new T.Vector3(),clothCenter=new T.Vector3();
 // Resolve bounded overlap on loose cloth in floor poses; leave fitted
 // neckline meshes, skin weights and intended contact seams alone.
 function guardGarmentFloor(original,target){
  // Ignore the fitted seams and sub-.02 intersections. Only loose cloth
  // reaches this guard. A small radial correction never scales bones.
  const penetration=v=>{clothP.copy(v).applyMatrix4(clothInv);if(headRig?.active)headRig.unpose(clothP);return Math.max(0,bodyClearance(clothP.x,clothP.y,clothP.z,0));};
  let best=penetration(target);if(best<=.02)return;
  clothBest.copy(target);
  const radius=Math.hypot(clothP.x,clothP.z);
  if(radius>1e-5){
   const push=Math.min(.06,best+.003);
   clothTry.copy(clothP);clothTry.x+=clothP.x/radius*push;clothTry.z+=clothP.z/radius*push;
   if(headRig?.active)headRig.point(clothTry);clothTry.applyMatrix4(rig.matrixWorld);
   clothTry.y=Math.max(clothTry.y,heightAt(clothTry.x,clothTry.z)+.012);
   const p=penetration(clothTry);if(p<best-1e-5){best=p;clothBest.copy(clothTry);}
  }
  if(best>.02&&target.y>original.y+1e-5){
   clothDirection.copy(target).sub(clothCenter);clothDirection.y=0;if(clothDirection.lengthSq()<1e-8)clothDirection.set(1,0,0);else clothDirection.normalize();
   for(const distance of [.06,.12,.18]){
    clothTry.copy(target).addScaledVector(clothDirection,distance);clothTry.y=Math.max(target.y,heightAt(clothTry.x,clothTry.z)+.012);
    const p=penetration(clothTry);if(p<best-1e-5){best=p;clothBest.copy(clothTry);}if(best<=.02)break;
   }
  }
  target.copy(clothBest);
 }
 const garmentFloor=advancedContact&&updateFloorCostumes?createFirestarterGarmentFloor(T,heightAt,bodyClearance?guardGarmentFloor:null):null;
 const handAxis=new T.Vector3(1,0,0),handBase=new T.Quaternion(),handQ=new T.Quaternion(),recoveryQ=new T.Quaternion();
 const handOffsets=[-24,-12,12,24];
 const guardHistory=new Map(),guardTarget=new T.Quaternion(),guardInverse=new T.Quaternion();
 const palmSamples=new WeakMap(),palmHistory=new Map();
 const palmV=new T.Vector3(),palmDown=new T.Vector3(),palmInverse=new T.Quaternion(),palmFrom=new T.Vector3(),palmTo=new T.Vector3(),palmRot=new T.Quaternion(),palmTarget=new T.Quaternion(),palmCorrection=new T.Quaternion();
 const palmReach=[0,.12,.24,.36,.42],palmSides=[-.12,0,.05],palmFlares=[.18,.45];
 const reachBase=new T.Vector3(),reachBest=new T.Vector3(),reachCandidate=new T.Quaternion(),reachRotation=new T.Quaternion(),reachSide=new T.Vector3(0,0,1);
 const reachAxes=[handAxis,reachSide];
 const guardAxes=[[new T.Vector3(0,0,1),1],[new T.Vector3(0,0,1),-1],[new T.Vector3(0,1,0),1],[new T.Vector3(0,1,0),-1]];
 const armOffsets=[8,16,24,32],legOffsets=[6,12,18];
 const axis=new T.Vector3(),delta=new T.Vector3(),rotation=new T.Quaternion(),baseJoint=new T.Quaternion(),bestJoint=new T.Quaternion(),candidateJoint=new T.Quaternion();
 // FIRESTARTER only: parent-space swing, local axial twist and independent distal joints.
 const yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1),axisQ=new T.Quaternion(),groupQ=new T.Quaternion(),weightVector=new T.Vector3();
 // The face is painted on one seamless head/body mesh. Root heading steers the face;
 // rotate the shoulder and hip attachment rings relative to it, without splitting the mesh.
 function rotateAttachment(group,degrees,w,limit){
  const a=angle(degrees,-limit,limit)*rad*w;
  groupQ.setFromAxisAngle(yAxis,a);group.position.applyQuaternion(groupQ);
  group.quaternion.premultiply(groupQ).normalize();
 }
 const angle=(value,min,max,fallback=0)=>clamp(Number.isFinite(value)?value:fallback,min,max);
 function aim(node,pitch,spread,yaw,twist,w,order){
  e.set(pitch*rad,0,spread*rad,order);q.setFromEuler(e);
  q.premultiply(axisQ.setFromAxisAngle(yAxis,yaw*rad));
  q.multiply(axisQ.setFromAxisAngle(yAxis,twist*rad)).normalize();
  node.quaternion.slerp(q,w);
 }
 function validChain(limb){
  const [a,b,c]=limb.bones||[];
  return !!(a&&b&&c&&limb.group&&limb.skin&&a.parent===limb.skin&&limb.skin.parent===limb.group&&b.parent===a&&c.parent===b&&
   b.position.y<0&&c.position.y<0&&limb.skin.skeleton?.bones[0]===a&&limb.skin.skeleton.bones[1]===b&&limb.skin.skeleton.bones[2]===c);
 }
 function retargetLimb(l,p,i,w){
  const side=l.side,[spread,shoulder,elbow,wrist]=p.arms[i],[hip,knee,ankle]=p.legs[i];
  // Stage 4: longitudinal bone translation only; restore() returns the bind lengths each tick.
  if(elasticLimbs){const floor=smooth((p.floor||0)/.65),armGain=w*(.25*smooth((spread-40)/100)*(1-.65*smooth((elbow-25)/95))*(1-floor)+.20*floor*smooth(p.handPlant||0)),legGain=w*.15*smooth((-hip-40)/85)*(1-smooth((knee-15)/85));for(const [limb,gain,len] of [[l.arm,armGain,.50],[l.leg,legGain,.43]]){const b=limb.bones,ratio=1+gain*len/(-b[1].position.y-b[2].position.y);b[1].position.y*=ratio;b[2].position.y*=ratio;}}
  // Yaw is applied before swing so it rotates the reach direction, not just the bone's long axis.
  aim(l.arm.bones[0],angle(shoulder,-125,100),side*angle(spread,-35,175),angle(p.armYaw?.[i],-100,100),angle(p.upperArmTwist?.[i],-80,80),w,'ZXY');
  // FIRESTARTER raised-paw clearance: preserve short bones and the embedded shoulder seam.
  const reach=advancedContact?w*smooth((spread-80)/60)*(1-smooth((p.floor||0)/.12)):0;
  if(reach&&bodyClearance){
   const g=l.arm.group;const x=g.position.x,y=g.position.y,z=g.position.z;
   for(const gain of [1,.75,.5,.25,0]){
    g.position.set(x+side*.20*reach*gain,y+.19*reach*gain,z+.12*reach*gain);
    if(bodyClearance(g.position.x,g.position.y,g.position.z,0)>=.015||gain===0)break;
   }
  }
  // Elbow/knee flex only; forearm roll is a separate axial channel, not sideways elbow bending.
  joint(l.arm.bones[1],-angle(elbow,0,145),angle(p.forearmTwist?.[i],-85,85),0,w,'XYZ');
  joint(l.arm.bones[2],angle(wrist,-85,85),angle(p.wristTwist?.[i],-35,35),angle(p.wristSide?.[i],-40,40),w,'XYZ');
  // Short mochi limbs need a limited extra lift for the source's straight high kicks.
  // The amount is continuous, absent in floor poses, and never scales the bones.
  const kick=advancedContact?(1-smooth((p.floor||0)/.12))*smooth((-hip-95)/24)*smooth((24-knee)/16):0;
  const sideKick=kick*smooth(((p.hipSpread?.[i]??0)-15)/30);
  if(kick){l.leg.group.position.x+=side*.115*kick*w;l.leg.group.position.z+=.12*kick*w;}
  aim(l.leg.bones[0],angle(mix(hip-19*kick,-50,sideKick),-142,65),side*angle(mix(p.hipSpread?.[i]??3.15,120,sideKick),-30,150),angle(p.hipYaw?.[i],-50,50),angle(p.thighTwist?.[i],-35,35),w,'XYZ');
  joint(l.leg.bones[1],angle(knee,0,140),0,0,w);
  joint(l.leg.bones[2],angle(ankle,-55,45),angle(p.ankleYaw?.[i],-25,25),angle(p.ankleRoll?.[i],-30,30),w,'XYZ');
 }
 function resetMotion(){previousMotion=null;Object.assign(motion,{speed:0,yaw:0,vy:0,air:false,landing:false,turn:0,floor:0,recovering:false,reset:true});}
 function driveMotion(p,dt){if(!advancedContact)return;
  motion.floor=clamp(p?.floor??lastFloor,0,1);motion.recovering=!p;motion.reset=!previousMotion;axis.set(0,0,1).applyQuaternion(rig.quaternion);const yaw=p?.retarget&&Number.isFinite(p.yaw)?p.yaw:Math.atan2(axis.x,axis.z),air=(p?.air||0)>.008;
  if(!previousMotion)previousMotion={x:rig.position.x,y:rig.position.y,z:rig.position.z,yaw,air,activity:0};
  const old=previousMotion,d=Math.max(.008,dt),turn=Math.atan2(Math.sin(yaw-old.yaw),Math.cos(yaw-old.yaw))/d;
  const speed=Math.hypot(rig.position.x-old.x,rig.position.z-old.z)/d+rootSpeed;
  const activity=p?Math.max(Math.abs(p.arms[0][0]-p.arms[1][0])/140,Math.abs(p.legs[0][0]-p.legs[1][0])/100)*.42:0;
  const blend=1-Math.exp(-d*10);motion.speed+=(clamp(speed*.8+Math.abs(turn)*.15+activity,0,.85)-motion.speed)*blend;
  motion.yaw=yaw;motion.vy=clamp((rig.position.y-old.y)/d,-2.8,2.8);motion.turn=clamp(turn/5,-1,1);motion.landing=(old.air&&!air)||(p?.landing||0)>.45;motion.air=air;
  old.x=rig.position.x;old.y=rig.position.y;old.z=rig.position.z;old.yaw=yaw;old.air=air;
 }
 // Rig-local distal center samples. Exclude the intentional embedded shoulder/hip seam.
 // Search only a few bounded outward corrections, accepting only lower penetration scores.
 function clearanceScore(limb,isArm){
  const group=limb.group,bones=limb.bones;if(!group||!bodyClearance)return 0;
  axis.copy(group.position);rotation.copy(group.quaternion);
  let score=0;for(let k=0;k<3;k++){
   const bone=bones[k];delta.copy(bone.position).applyQuaternion(rotation);axis.add(delta);rotation.multiply(bone.quaternion);
   if(k===0)continue;
   const length=k===1?(isArm?.169:.150):(isArm?.112:.105);
   // Sample the actual thick rounded skin envelope, not just a thin center line.
   // Distal tip tapers to zero; the middle and bend are the broadest points.
   for(let j=0;j<3;j++){const u=j===0?.15:j===1?.55:1,r=k===1?(isArm?.095:.100):(j===2?.025:.085);delta.set(0,-length*u,!isArm&&k===2?.028:0).applyQuaternion(rotation).add(axis);if(headRig?.active)headRig.unpose(delta);const d=bodyClearance(delta.x,delta.y,delta.z,r);score+=Math.max(0,d)**2;}
  }return score;
 }
 function guardLimb(l,isArm,p,i,w,dt){const limb=isArm?l.arm:l.leg,node=limb.bones[0];let score=clearanceScore(limb,isArm);
  let previous=guardHistory.get(node);if(!previous){previous=new T.Quaternion();guardHistory.set(node,previous);}
  baseJoint.copy(node.quaternion);bestJoint.copy(baseJoint);
  // Preserve the authored gesture: search bounded parent-space offsets around the current joint.
  // Do not replace the arm with an unrelated fixed shoulder pose when it crosses the chest.
  const strength=w*smooth((score-.0016)/.008),originalScore=score;
  let bestCost=score;
  const offsets=isArm?armOffsets:legOffsets;
  if(strength>0)for(const deg of offsets)for(const [ax,sign] of guardAxes){
   candidateJoint.setFromAxisAngle(ax,sign*deg*rad*strength).multiply(baseJoint);
   node.quaternion.copy(candidateJoint);
   const penetration=clearanceScore(limb,isArm),cost=penetration+originalScore*.08*(deg/32)**2;
   if(cost+1e-7<bestCost){bestCost=cost;bestJoint.copy(node.quaternion);}
  }
  // Smooth the correction relative to the authored joint, not the motion itself.
  // Reject a smoothed correction if it worsens penetration. Severe collisions
  // may use the bounded instantaneous fallback rather than pass through skin.
  guardInverse.copy(baseJoint).invert();
  guardTarget.copy(bestJoint).multiply(guardInverse).normalize();
  previous.slerp(guardTarget,1-Math.exp(-Math.max(0,dt)*24));
  node.quaternion.copy(previous).multiply(baseJoint).normalize();
  const corrected=clearanceScore(limb,isArm);
  if(corrected>originalScore+1e-7||(originalScore>.025&&corrected>bestCost+.004)){
   node.quaternion.copy(bestJoint);previous.copy(guardTarget);
  }
 }let planted=-1,lockWeight=0,correctionX=0,correctionZ=0;
 function clearLock(){planted=-1;lockWeight=correctionX=correctionZ=0;guardHistory.clear();palmHistory.clear();}
 const snapshot=()=>nodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}));
 const restore=()=>{if(rest)nodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.quaternion.copy(rest[i].q);n.scale.copy(rest[i].s);});};
 function joint(node,x,y,z,w,order='XYZ'){
  e.set(x*rad,y*rad,z*rad,order);q.setFromEuler(e);node.quaternion.slerp(q,w);
 }
 // Approximate horizontal sole locking on one supporting leg, bounded to avoid body teleportation.
 // Work in the player's local coordinate system so a rotated player still dances in place.
 function supportContact(p,w,dt){
  const weights=p.support||[0,0],candidate=weights[0]>=weights[1]?0:1;
  const release=1-smooth(Math.max((p.air||0)/.012,(p.floor||0)/.12));
  if(planted>=0&&(weights[planted]<.55||p.air>.009||p.floor>.01||w<.7))planted=-1;
  if(planted<0&&weights[candidate]>.78&&p.air<=.009&&(p.floor||0)<=.01&&w>.85){
   planted=candidate;lockWeight=0;
   footLocation(planted,anchor);
   anchor.x+=correctionX*release;anchor.z+=correctionZ*release;
  }
  const target=planted>=0?smooth((weights[planted]-.55)/.45)*w:0;
  lockWeight+=(target-lockWeight)*(1-Math.exp(-dt*16));
  let x=0,z=0;
  if(planted>=0){
   footLocation(planted,footPoint);
   x=anchor.x-footPoint.x;z=anchor.z-footPoint.z;
   const len=Math.hypot(x,z),gain=len>1e-8?.075*Math.tanh(len/.075)/len:1;x*=gain*lockWeight;z*=gain*lockWeight;
  }
  const blend=1-Math.exp(-dt*(planted>=0?22:12));
  correctionX=mix(correctionX,x,blend);correctionZ=mix(correctionZ,z,blend);
  rig.position.x+=correctionX*release;rig.position.z+=correctionZ*release;
 }
 function footLocation(i,out){
  rig.parent?.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);
  const bone=limbs[i].leg.bones[2];
  out.set(0,-.075,.036).applyMatrix4(bone.matrixWorld);
  if(rig.parent?.worldToLocal)rig.parent.worldToLocal(out);
  return out;
 }
 // Index-only sampling: shoes retain the original leg vertex buffer but render
 // only their lower rings. Unreferenced vertices must not contribute to contact.
 function indicesFor(geometry){
  let cached=contactSamples.get(geometry);if(cached)return cached;
  const pos=geometry.attributes.position,count=pos.count,index=geometry.index;
  const used=new Uint8Array(count);if(index){for(let i=0;i<index.count;i++)used[index.getX(i)]=1;}else used.fill(1);
  const list=[];let seen=0,last=-1;
  for(let i=0;i<count;i++)if(used[i]){last=i;
   // Include every distal ring vertex, and subsample upper surfaces.
   if(pos.getY(i)<-.30||seen++%3===0)list.push(i);
  }
  if(last>=0&&list[list.length-1]!==last)list.push(last);
  cached=Uint32Array.from(list);contactSamples.set(geometry,cached);return cached;
 }
 // Additional visible costume/body surfaces, only in the new floor phase.
// Use the rendered indexed vertices (including active morphs/skinning) rather
// than a costume bounding box that includes empty space.
 function floorIndices(geometry){
  let v=floorSamples.get(geometry);if(v)return v;
  const count=geometry.attributes.position.count,index=geometry.index,used=new Uint8Array(count);
  if(index)for(let i=0;i<index.count;i++)used[index.getX(i)]=1;else used.fill(1);
  const list=[],extrema=[-1,-1,-1,-1,-1,-1],values=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity],pos=geometry.attributes.position;
  let seen=0;
  for(let i=0;i<count;i++)if(used[i]){
   if(seen++%4===0)list.push(i);
   const xyz=[pos.getX(i),pos.getY(i),pos.getZ(i)];
   for(let j=0;j<3;j++){if(xyz[j]<values[j*2]){values[j*2]=xyz[j];extrema[j*2]=i;}if(xyz[j]>values[j*2+1]){values[j*2+1]=xyz[j];extrema[j*2+1]=i;}}
  }
  v=Uint32Array.from(new Set([...list,...extrema.filter(i=>i>=0)]));floorSamples.set(geometry,v);return v;
 }
 function meshLow(mesh,indices,low){
  for(const i of indices){mesh.getVertexPosition(i,temp);temp.applyMatrix4(mesh.matrixWorld);low=Math.min(low,temp.y-heightAt(temp.x,temp.z));}
  return low;
 }
 // Limited continuous shoulder correction to reach the support plane without
 // forcing a short Usagi hand through its belly or lifting the whole body.
 // The hand tip proxy is approximate; final contact still uses skin vertices.
 // Actual distal skin sample points: the arm ends at y=-.50; select the
 // last rings, including the tip, and exclude unused index-buffer vertices.
 function palmIndices(geometry){
  let list=palmSamples.get(geometry);if(list)return list;
  const p=geometry.attributes.position;list=indicesFor(geometry).filter(i=>p.getY(i)<=-.405);
  palmSamples.set(geometry,list);return list;
 }
 function assistHands(low,amount,dt){
  if(!Number.isFinite(low)||amount<=.001){palmHistory.clear();return;}
  // Follow the real support plane in rig coordinates rather than always moving
  // the shoulder backwards. Preserve bone translations/lengths and scale.
  const strength=smooth(amount/.72);
  rig.getWorldQuaternion(palmInverse).invert();palmDown.set(0,-1,0).applyQuaternion(palmInverse);
  for(const l of limbs){
   const limb=l.arm,node=limb.bones[0],group=limb.group;
   const sample=()=>{group.updateMatrixWorld(true);return meshLow(limb.skin,palmIndices(limb.skin.geometry),Infinity);};
   const baseline=sample(),basePen=clearanceScore(limb,true);
   handBase.copy(node.quaternion);reachBase.copy(group.position);reachBest.copy(reachBase);reachRotation.copy(handBase);
   const attached=()=>{
    if(!bodyClearance)return true;
    palmV.copy(group.position);if(headRig?.active)headRig.unpose(palmV);
    if(bodyClearance(palmV.x,palmV.y,palmV.z,0)<(elasticLimbs?.065:-.015))return false;
    if(!elasticLimbs)return true;
    // Check the rendered proximal cap as well as the invisible joint anchor.
    // A rotated shoulder can expose the cap even when its anchor is buried.
    group.updateMatrixWorld(true);
    limb.skin.getVertexPosition(0,palmV).applyMatrix4(limb.skin.matrixWorld);
    rig.worldToLocal(palmV);if(headRig?.active)headRig.unpose(palmV);
    return bodyClearance(palmV.x,palmV.y,palmV.z,0)>=.015;
   };
   const score=()=>{const gap=sample()-low,pen=clearanceScore(limb,true);return gap*gap*(gap<0?8:1)+Math.max(0,pen-basePen)*8+pen*.3;};
   const baselineCost=(baseline-low)**2*(baseline<low?8:1)+basePen*.3;
   let best=baselineCost;
   limb.bones[2].getWorldPosition(palmFrom);node.getWorldPosition(palmTo);palmFrom.sub(palmTo).applyQuaternion(palmInverse).normalize();
   const test=(reach,sideShift,flare,blend)=>{
    group.position.copy(reachBase).addScaledVector(palmDown,reach*strength);group.position.x+=l.side*sideShift*strength;
    if(!attached())return;
    palmTo.copy(palmDown);palmTo.x+=l.side*flare;palmTo.normalize();
    palmRot.setFromUnitVectors(palmFrom,palmTo);node.quaternion.copy(handBase).slerp(palmRot.multiply(handBase),blend*strength);
    const cost=score()+.025*reach*reach+.004*blend*blend+.01*sideShift*sideShift;
    if(cost<best){best=cost;reachBest.copy(group.position);reachRotation.copy(node.quaternion);}
   };
   for(const reach of palmReach)for(const sideShift of palmSides)for(const flare of palmFlares)test(reach,sideShift,flare,1);
   for(let i=0;i<4;i++)test(palmReach[i],0,.45,.5);
   let history=palmHistory.get(node);if(!history){history={position:new T.Vector3(),rotation:new T.Quaternion()};palmHistory.set(node,history);}
   palmTarget.copy(handBase).invert();palmCorrection.copy(reachRotation).multiply(palmTarget).normalize();
   palmV.copy(reachBest).sub(reachBase);
   // Smooth the correction, not the authored gesture. Fall back to a tested
   // attached solution if blending would make the palm or body overlap worse.
   const blend=1-Math.exp(-Math.max(0,dt)*24);
   history.position.lerp(palmV,blend);history.rotation.slerp(palmCorrection,blend);
   group.position.copy(reachBase).add(history.position);node.quaternion.copy(history.rotation).multiply(handBase).normalize();
   if(!attached()||score()>baselineCost+1e-7){
    group.position.copy(reachBest);node.quaternion.copy(reachRotation);
    history.position.copy(reachBest).sub(reachBase);history.rotation.copy(palmCorrection);
   }
   group.updateMatrixWorld(true);
  }
 }
 function contact(air=0,floor=0,handPlant=0,preciseFloor=false,dt=0){
  deferredFloorMeshes.length=0;floorSeen.clear();
  rig.parent?.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);
  let low=Infinity;
  const skins=contactSkins;skins.length=0;for(const l of limbs)skins.push(l.leg.skin);for(const skin of footMeshes())if(!skins.includes(skin))skins.push(skin);
  // As soon as the floor transition begins, include hand and body surfaces.
  // This avoids switching to a different support surface halfway through the drop.
  const floorContact=advancedContact?floor>0:floor>.01;
  if(floorContact&&!preciseFloor)for(const l of limbs)skins.push(l.arm.skin);
  for(const skin of skins){
   if(!skin?.isSkinnedMesh)continue;
   const count=skin.geometry.attributes.position.count;
   if(!count)continue;
   if(advancedContact){
    for(const i of indicesFor(skin.geometry)){
     skin.getVertexPosition(i,temp);temp.applyMatrix4(skin.matrixWorld);
     low=Math.min(low,temp.y-heightAt(temp.x,temp.z));
    }
   }else{
    for(let i=0;i<count;i+=3){skin.getVertexPosition(i,temp);temp.applyMatrix4(skin.matrixWorld);low=Math.min(low,temp.y-heightAt(temp.x,temp.z));}
    skin.getVertexPosition(count-1,temp);temp.applyMatrix4(skin.matrixWorld);low=Math.min(low,temp.y-heightAt(temp.x,temp.z));
   }
  }
  if(floorContact&&bodyGroundPoints&&!preciseFloor){for(const point of bodyGroundPoints()){temp.set(...point);if(headRig?.active)headRig.point(temp);temp.applyMatrix4(rig.matrixWorld);low=Math.min(low,temp.y-heightAt(temp.x,temp.z));}for(const ear of ears){for(const m of ear.children){const pos=m.geometry?.attributes?.position;if(!pos)continue;for(let j=0;j<pos.count;j+=12){temp.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld);low=Math.min(low,temp.y-heightAt(temp.x,temp.z));}}}}
  if((floorContact&&preciseFloor)||garmentFloor){
   for(const mesh of floorMeshes()){
    if(floorSeen.has(mesh))continue;floorSeen.add(mesh);
    if(!mesh?.geometry?.attributes?.position||!mesh.getVertexPosition||skins.includes(mesh)||limbs.some(l=>l.arm.skin===mesh))continue;
    if(garmentFloor&&!mesh.isSkinnedMesh&&isFloorCostume?.(mesh)){deferredFloorMeshes.push(mesh);continue;}
    if(floorContact&&preciseFloor)low=meshLow(mesh,floorIndices(mesh.geometry),low);
   }
   if(floorContact&&preciseFloor){assistHands(low,handPlant,dt);
   for(const l of limbs)low=meshLow(l.arm.skin,indicesFor(l.arm.skin.geometry),low);}
  }
  if(Number.isFinite(low)){const bound=floorContact?1.45:.32;
   // Apply one correction to the lowest sampled visible surface. Air is actual
   // clearance, not an extra root offset that would be cancelled by ground IK.
   rig.position.y+=clamp(.012+clamp(air,0,.10)-low,-bound,bound);rig.updateMatrixWorld(true);}
 }
 // After the rigid-body/palm solve, update garments exactly once and sample
 // their CURRENT pose, not last frame's morphs. Do not pull the body down.
 function finishFloorCostumes(dt,floor){
  if(!garmentFloor||!deferredFloorMeshes.length)return;
  updateFloorCostumes(dt,motion);costumesUpdated=true;
  rig.updateMatrixWorld(true);
  clothInv.copy(rig.matrixWorld).invert();clothCenter.set(0,1.1,0).applyMatrix4(rig.matrixWorld);
  const terrainKey=floor>.99&&!motion.recovering?floorCacheKey?.():null;
  const key=terrainKey==null?null:[terrainKey,rig.matrixWorld.elements,headRig?.angles??[]];
  for(const mesh of deferredFloorMeshes)garmentFloor.project(mesh,floor>0,key);
 }
 // Root travel is an absolute authored track in the initial player's frame.
 // Consume only per-frame deltas; blocked displacement is discarded, not banked.
 function advanceRoot(p,dt,at){
  rootSpeed=0;if(!moveRoot||!p.rootTravel?.every(Number.isFinite))return;
  if(at<=travelTime||dt<=0)return;
  const mediaStep=at-travelTime;travelTime=at;const next=p.rootTravel,prev=previousTravel;previousTravel=next.slice();
  if(!prev)return;
  let x=next[0]-prev[0],z=next[1]-prev[1],len=Math.hypot(x,z);
  // Allow ordinary quantized media-clock steps without discarding valid travel.
  // A seek or long stall still has a strict .09-unit displacement cap.
  const cap=.75*Math.min(Math.max(dt,mediaStep),.12);
  if(len>cap&&len>0){x*=cap/len;z*=cap/len;}
  if(Math.hypot(x,z)<1e-8)return;
  const moved=moveRoot(x,z);
  if(!moved||!Number.isFinite(moved.x)||!Number.isFinite(moved.z))return;
  rootSpeed=Math.hypot(moved.x,moved.z)/Math.max(dt,.008);
  // Keep the planted sole's anchor in world space by offsetting its local
  // coordinates by the actual (collision-resolved) player displacement.
  if(planted>=0){anchor.x-=moved.x;anchor.z-=moved.z;}
 }
 function start(){if(rest)return false;
  if(advancedContact&&!limbs.every(l=>validChain(l.arm)&&validChain(l.leg))){console.warn('FIRESTARTER: invalid articulated limb hierarchy');return false;}
  if(headRig&&!headRig.start())return false;
  rest=snapshot();time=entry=exit=exitWeight=0;stopping=false;exitPose=exitHead=null;lastFloor=0;previousTravel=moveRoot?pose(0).rootTravel?.slice()??null:null;rootSpeed=travelTime=0;floorApproved=false;lastYaw=0;clearLock();resetMotion();return true;}
 function stop(immediate=false){
  if(!rest)return false;
  if(immediate){garmentFloor?.clear();restore();headRig?.stop();previousTravel=null;rootSpeed=0;rest=null;stopping=false;exitPose=exitHead=null;clearLock();resetMotion();rig.updateMatrixWorld(true);}
  else if(!stopping){stopping=true;exit=0;exitWeight=smooth(entry/.25);if(advancedContact){exitPose=snapshot();exitHead=headRig?.angles??null;clearLock();}}
  return true;
 }
 function tick(dt,elapsed=dt,audioTime=null){
  if(!rest)return false;
  costumesUpdated=false;garmentFloor?.restore();
  dt=clamp(Number.isFinite(dt)?dt:0,0,.04);
  const clock=advancedContact?clamp(Number.isFinite(elapsed)?elapsed:dt,0,.20):dt;
  if(advancedContact&&elapsed>.20){clearLock();resetMotion();}
  const exitDuration=oneShot&&lastFloor>.01?1.05:.24;if(stopping){exit+=clock;if(exit>=exitDuration){stop(true);return false;}}
  if(advancedContact&&stopping&&exitPose){rootSpeed=0;const u=smooth(exit/exitDuration);nodes.forEach((n,i)=>{n.position.copy(exitPose[i].p).lerp(rest[i].p,u);n.quaternion.copy(exitPose[i].q).slerp(rest[i].q,u);n.scale.copy(exitPose[i].s).lerp(rest[i].s,u);});if(exitHead)headRig.apply(exitHead,1-u,false);
   if(floorApproved&&lastFloor>.50){
    // Rise toward upright while still facing the final heading, then turn
    // back only after the body is nearly vertical.
    const phase=exit/exitDuration;
    e.set(0,lastYaw,0,'YXZ');recoveryQ.setFromEuler(e);
    if(phase<.72)rig.quaternion.copy(exitPose[0].q).slerp(recoveryQ,smooth(phase/.72));
    else rig.quaternion.copy(recoveryQ).slerp(rest[0].q,smooth((phase-.72)/.28));
   }
   contact(0,lastFloor*(1-u),0,floorApproved);driveMotion(null,clock);motion.floor=lastFloor*(1-u);finishFloorCostumes(dt,motion.floor);return true;}
  const oldTime=time;const mediaClock=advancedContact&&Number.isFinite(audioTime)&&audioTime>=0;
  // Follow the registered media clock exactly. Silent preview is frame-independent
  // even after a slow frame; smoothing/contact dt stays separately bounded.
  const elapsedClock=advancedContact?Math.max(0,Number.isFinite(elapsed)?elapsed:dt):dt;
  const nextTime=mediaClock?audioTime:time+elapsedClock;time=oneShot?clamp(nextTime,0,duration):nextTime%duration;
  // During media startup/buffering, the entry blend follows the same source clock.
  // Silent preview retains the original elapsed-time entry and legacy Mojiri is unchanged.
  entry=mediaClock?Math.max(entry,Math.min(time,.25)):entry+clock;
  const w=stopping?exitWeight*(1-smooth(exit/.24)):smooth(entry/.25),p=pose(time);
  if(advancedContact&&p.handPlant!==undefined&&(p.floor||0)>.025&&!floorApproved){
   if(canFloor&&!canFloor()){onFloorBlocked?.();stop(false);return true;}
   floorApproved=true;
  }
  lastFloor=p.floor||0;lastYaw=p.yaw;
  if(advancedContact&&Number.isFinite(audioTime)&&Math.abs(time-oldTime-clock)>.25){clearLock();resetMotion();}
  if(advancedContact&&time<oldTime){clearLock();resetMotion();}
  if(advancedContact)advanceRoot(p,clock,time);
  restore();
  e.set(p.tilt,p.yaw,p.roll,p.retarget?'YXZ':'XYZ');q.setFromEuler(e);rig.quaternion.slerp(q,w);rig.position.y+=p.bob*w;
  // Optional retarget channels belong to the FIRESTARTER track only. Legacy dance is unchanged.
  if(p.retarget&&p.shift){
   // Existing translation is player-local; the new weight channel follows the face heading.
   weightVector.set(angle(p.weightShift?.[0],-.05,.05),0,angle(p.weightShift?.[1],-.03,.03));
   weightVector.applyQuaternion(groupQ.setFromAxisAngle(yAxis,p.yaw));
   rig.position.x+=clamp(p.shift[0]+weightVector.x,-.09,.09)*w;
   rig.position.z+=clamp(p.shift[1]+weightVector.z,-.09,.09)*w;
  }
  for(let i=0;i<2;i++){
   const l=limbs[i],side=l.side,[spread,shoulder,elbow,wrist]=p.arms[i],[hip,knee,ankle]=p.legs[i];
   if(p.retarget){
    if(advancedContact){rotateAttachment(l.arm.group,p.torsoYaw,w,12);rotateAttachment(l.leg.group,p.pelvisYaw,w,15);}
    retargetLimb(l,p,i,w);
   }
   else{
    joint(l.arm.bones[0],shoulder,0,side*spread,w,'ZXY');
    joint(l.arm.bones[1],-elbow,0,0,w);joint(l.arm.bones[2],wrist,0,0,w);
    joint(l.leg.bones[0],hip,0,side*3.15,w);joint(l.leg.bones[1],knee,0,0,w);joint(l.leg.bones[2],ankle,0,0,w);
   }
   ears[i].rotateZ(side*p.ear*w+p.roll*.24*w);
   if(p.retarget){ears[i].rotateX(angle(p.earPitch,-4,4)*rad*w);ears[i].rotateY(angle(p.earFollow,-4,4)*rad*w);}
  }
  if(advancedContact&&p.handPlant!==undefined&&lastFloor>0){
   // Soft ear fold lifts the long ears and attached hats away from the floor.
   const fold=14*rad*smooth(lastFloor)*smooth((-p.tilt-.35)/1.15)*w;
   for(const ear of ears)ear.rotateX(fold);
  }
  if(headRig?.active)headRig.apply(p.neck,w);
  if(advancedContact&&bodyClearance&&p.retarget){for(let i=0;i<2;i++){guardLimb(limbs[i],true,p,i,w,clock);guardLimb(limbs[i],false,p,i,w,clock);}}
  if(advancedContact&&p.contactV3) supportContact(p,w,clock);
  contact((p.air||0)*w,lastFloor,(p.handPlant||0)*w,floorApproved,clock);driveMotion(p,clock);finishFloorCostumes(dt,lastFloor);if(oneShot&&time>=duration&&!stopping)stop(false);return true;
 }
 return {get active(){return !!rest;},get stopping(){return stopping;},get costumesUpdated(){return costumesUpdated;},get motion(){return advancedContact&&rest?motion:null;},start,stop,tick};
}

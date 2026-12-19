// Map the authored Mojiri dance to existing VRM/PMX skeletons. Never resize
// native bones, change player position, or mutate skin/geometry.
import {mojiriDancePose} from './mojiri-dance-admin.js?v=25';
import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=common-dance-369';
const rad=Math.PI/180;
const aliases={pelvis:'Hips',chest:'Chest',head:'Head',upperArm:'UpperArm',lowerArm:'LowerArm',hand:'Hand',thigh:'UpperLeg',shin:'LowerLeg',foot:'Foot',toe:'Toe',middle:'Middle1'};

export function createMojiriHumanoid(T,{rig,floorRoot,sourceRig=null,sourceLimbs=null}){
 const found=resolveDanceSkeleton(rig).mapping;
 const get=(kind,side)=>rig.getObjectByName('J_Bip_'+(side||'C')+'_'+aliases[kind])||found[kind+(side||'')];
 const required=['upperArm','lowerArm','hand','thigh','shin','foot'];
 for(const side of ['L','R'])if(required.some(k=>!get(k,side)))throw Error('Mojiri humanoid requires complete arm and leg chains');
 const rootY=floorRoot.position.y,p=new T.Vector3(),q=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3();
 const inv=new T.Quaternion(),avatarQ=new T.Quaternion(),sourceQ=new T.Quaternion(),tempQ=new T.Quaternion(),deltaQ=new T.Quaternion(),euler=new T.Euler();
 const down=new T.Vector3(0,-1,0);
 floorRoot.updateWorldMatrix(true,true);
 const saved=new Map(),save=n=>{if(n&&!saved.has(n))saved.set(n,n.quaternion.clone());};
 const pelvis=get('pelvis'),chest=get('chest');save(pelvis);save(chest);
 const chains=[];
 function define(n,end,fallback){
  save(n);
  const axis=end?n.worldToLocal(end.getWorldPosition(new T.Vector3())).normalize():fallback;
  if(!axis||axis.lengthSq()<.8)throw Error('Mojiri humanoid found degenerate bone direction');
  return {n,axis};
 }
 for(const side of ['L','R']){
  const [a,b,c,d,e,f]=required.map(k=>get(k,side));
  a.getWorldPosition(p);b.getWorldPosition(q);v.copy(q).sub(p).applyQuaternion(floorRoot.getWorldQuaternion(inv).invert());
  const sign=Math.sign(v.x)||(side==='L'?1:-1),toe=get('toe',side),middle=get('middle',side)||found['Middle1'+side];
  const forward=f.getWorldQuaternion(tempQ).invert().multiply(floorRoot.getWorldQuaternion(inv)).clone();
  chains.push({sign,foot:f,arm:[define(a,b),define(b,c),define(c,middle,new T.Vector3(sign,0,0).applyQuaternion(c.getWorldQuaternion(tempQ).invert().multiply(floorRoot.getWorldQuaternion(inv))))],leg:[define(d,e),define(e,f),define(f,toe,new T.Vector3(0,0,1).applyQuaternion(forward))]});
 }
 function anchorY(){return floorRoot.parent?.getWorldPosition(w).y||0;}
 function lowest(){return Math.min(...chains.map(c=>c.foot.getWorldPosition(p).y));}
 const bindContact=lowest()-anchorY();
 function restore(){floorRoot.position.y=rootY;for(const [n,r] of saved)n.quaternion.copy(r);floorRoot.updateWorldMatrix(true,true);}
 function aim({n,axis},direction){
  if(direction.lengthSq()<1e-7)return;
  const rest=saved.get(n);n.parent.getWorldQuaternion(inv).invert();
  v.copy(direction).normalize().applyQuaternion(inv);
  p.copy(axis).applyQuaternion(rest);
  n.quaternion.copy(deltaQ.setFromUnitVectors(p,v)).multiply(rest).normalize();
  n.updateWorldMatrix(false,false);
 }
 const useLive=!!sourceRig?.parent&&Array.isArray(sourceLimbs)&&sourceLimbs.length===2;
 const fallback=(entry,angles,arm)=>{
  const {sign}=entry;
  if(arm){
   const [spread,shoulder,elbow,wrist]=angles;
   sourceQ.setFromEuler(euler.set(shoulder*rad,0,sign*spread*rad,'ZXY'));
   aim(entry.arm[0],q.copy(down).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
   sourceQ.multiply(tempQ.setFromEuler(euler.set(-elbow*rad,0,0)));
   aim(entry.arm[1],q.copy(down).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
   sourceQ.multiply(tempQ.setFromEuler(euler.set(wrist*rad,0,0)));
   aim(entry.arm[2],q.copy(down).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
  }else{
   const [hip,knee,ankle]=angles;
   sourceQ.setFromEuler(euler.set(hip*rad,0,sign*3.15*rad,'XYZ'));
   aim(entry.leg[0],q.copy(down).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
   sourceQ.multiply(tempQ.setFromEuler(euler.set(knee*rad,0,0)));
   aim(entry.leg[1],q.copy(down).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
   sourceQ.multiply(tempQ.setFromEuler(euler.set(ankle*rad,0,0)));
   aim(entry.leg[2],q.set(0,0,1).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
  }
 };
 function sample(time){
  if(!Number.isFinite(time))return false;
  restore();floorRoot.getWorldQuaternion(avatarQ);
  const pose=mojiriDancePose(time);
  if(pelvis){pelvis.quaternion.multiply(tempQ.setFromEuler(euler.set(pose.tilt*.45,pose.yaw*.55,pose.roll*.6,'YXZ')));}
  if(chest){chest.quaternion.multiply(tempQ.setFromEuler(euler.set(pose.tilt*.55,pose.yaw*.45,pose.roll*.4,'YXZ')));}
  floorRoot.updateWorldMatrix(true,true);
  if(useLive){
   sourceRig.updateWorldMatrix(true,true);sourceRig.parent.getWorldQuaternion(sourceQ).invert();
   for(const entry of chains){
    const source=sourceLimbs.find(s=>s.side===entry.sign);
    if(!source)continue;
    for(const key of ['arm','leg']){
     const bones=source[key].bones;
     for(let i=0;i<2;i++)aim(entry[key][i],bones[i+1].getWorldPosition(q).sub(bones[i].getWorldPosition(w)).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
     bones[2].getWorldQuaternion(tempQ);
     aim(entry[key][2],(key==='arm'?q.copy(down):q.set(0,0,1)).applyQuaternion(tempQ).applyQuaternion(sourceQ).applyQuaternion(avatarQ));
    }
   }
  }else for(const entry of chains){const i=entry.sign<0?0:1;fallback(entry,pose.arms[i],true);fallback(entry,pose.legs[i],false);}
  floorRoot.updateWorldMatrix(true,true);
  const dy=bindContact+anchorY()-lowest(),scale=floorRoot.parent?.getWorldScale(w).y||1;
  if(Number.isFinite(dy))floorRoot.position.y=rootY+Math.max(-.38,Math.min(.38,dy))/scale;
  floorRoot.updateWorldMatrix(true,true);
  return true;
 }
 return {sample,restore,dispose:restore};
}

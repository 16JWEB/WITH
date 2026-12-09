// Stage 7: isolated short-limb retarget preview. No production imports or rig replacement.
import {makeLimb} from './rig-v3.js';
import {createUsagiMotionV2} from './usagi-motion-v2-admin.js';
import {createDynamicHand,DIGITS} from './usagi-dynamic-hand-admin.js';
import {createAIMotionReplay} from './ai-motion-replay-admin.js';
import {wristSwing} from './ai-motion-wrist-admin.js';
const S=['left','right'],D=180/Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
export function createAIUsagiReplay(T){
 const human=createAIMotionReplay(T),Q=a=>a?new T.Quaternion().fromArray(a):new T.Quaternion(),V=a=>new T.Vector3(...a);
 const down=V([0,-1,0]);
 function character(){
  const rig=new T.Group(),material=new T.MeshStandardMaterial({color:0xf5e6cc});
  const limbs=[-1,1].map(side=>({side,arm:makeLimb(T,material,{side,kind:'arm'}),leg:makeLimb(T,material,{side,kind:'leg'})}));
  for(const l of limbs)rig.add(l.arm.group,l.leg.group);
  rig.updateMatrixWorld(true);
  const motion=createUsagiMotionV2(limbs),hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side));
  const parts=limbs.flatMap(l=>[l.arm,l.leg]);
  return {rig,limbs,hands,parts,motion,dispose(){
   for(const h of hands){const g=h.geometry;h.reset();g.dispose();}
   for(const p of parts){p.skin.geometry.dispose();p.skin.skeleton.dispose();}
   material.dispose();rig.removeFromParent();
  }};
 }
 function dir(c,key,ref,body){
  const a=c.bone_direction_vectors?.[key];
  if(!finite(a,3)||Math.hypot(...a)<1e-8)return null;
  return V(a).normalize().applyQuaternion(ref).applyQuaternion(body.clone().invert());
 }
 function limb(a,b,kind){
  if(!a||!b)return null;
  const arm=kind==='arm', y=a.clone().negate(),z=b.clone().addScaledVector(a,-b.dot(a));
  let q=Q().setFromUnitVectors(down,a),plane=false;
  if(z.lengthSq()>1e-5){
   z.normalize().multiplyScalar(arm?1:-1);
   const x=y.clone().cross(z).normalize();
   q.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));plane=true;
  }
  const e=new T.Euler().setFromQuaternion(q,'ZXY');
  const bend=a.angleTo(b)*D;
  return {length:1,pitch:clamp(e.x*D,-125,125),yaw:clamp(e.y*D,-65,65),spread:clamp(e.z*D,-150,150),
          flex:clamp((arm?-1:1)*bend,arm?-125:0,arm?0:135),plane};
 }
 function keyPose(k,ref){
  const c=k.c;
  if(!c||!finite(c.torso_quaternion_xyzw,4)||Math.abs(Math.hypot(...c.torso_quaternion_xyzw)-1)>.001)return {available:false};
  const target=ref.clone().multiply(Q(c.torso_quaternion_xyzw)).normalize();
  const body=Q().slerp(target,Math.min(1,.70/Math.max(1e-8,Q().angleTo(target))));
  const pose={},hands=[],missing=[];
  for(const [i,s] of S.entries()){
   const ids=i?['12-14','14-16','24-26','26-28']:['11-13','13-15','23-25','25-27'];
   const d=ids.map(n=>dir(c,n,ref,body));
   pose[s]={};
   for(const [kind,a,b] of [['arm',d[0],d[1]],['leg',d[2],d[3]]]){
    const v=limb(a,b,kind);
    if(v)pose[s][kind]=v;else missing.push(s+'_'+kind);
   }
   const h=c.hand_geometry_separate_model_space?.find(h=>h.side==='pose_'+s);
   const angles=[],valid=[];
   for(const f of DIGITS)for(let j=0;j<3;j++){
    const a=h?.finger_angles_deg?.[f]?.[j],ok=Number.isFinite(a)&&a>=0&&a<=180;
    valid.push(ok);angles.push([ok?-clamp((180-a)*Math.PI/180,0,1.35):0,0,0]);
    if(!ok)missing.push(s+'_'+f+'_'+(j+1));
   }
   hands.push({amount:valid.every(Boolean)?1:0,angles,valid});
  }
  return {available:true,body:body.toArray(),pose,hands,missing};
 }
 function build(rows,id,{softHands=false,wristBend=false}={}){
  const clip=human.build(rows,id);
  const r=character();
  try{
   const keys=clip.keys.map(k=>{
    const status=keyPose(k,clip.reference);
    r.motion.reset();r.rig.quaternion.identity();
    if(status.available){
     r.rig.quaternion.fromArray(status.body);r.motion.apply(status.pose);r.rig.updateMatrixWorld(true);
     status.wristApplied=[];
     if(wristBend)for(const [i,l] of r.limbs.entries()){
      const side='pose_'+S[i],bone=l.arm.bones[2];
      if(!status.pose[S[i]].arm)continue;
      const q=wristSwing(T,k.c.v8_wrist_candidates?.[side],clip.reference,bone.parent.getWorldQuaternion(Q()),down);
      if(q){bone.quaternion.copy(q);status.wristApplied.push(side);}
     }
    }
    return {...k,status,limbs:r.parts.map(p=>p.bones.map(b=>b.quaternion.toArray())),body:r.rig.quaternion.toArray()};
   });
   return {...clip,keys,softHands,wristBend};
  }finally{r.dispose();}
 }
 function reset(r){r.motion.reset();r.rig.quaternion.identity();r.hands.forEach(h=>h.reset());r.rig.updateMatrixWorld(true);}
 function sample(r,clip,t){
  if(!Number.isFinite(t))throw Error('Invalid seek');
  if(t<clip.start||t>clip.end){reset(r);return {available:false};}
  const keys=clip.keys;let lo=0,hi=keys.length-1;
  while(lo<hi){const m=Math.ceil((lo+hi)/2);if(keys[m].t<=t)lo=m;else hi=m-1;}
  const a=keys[lo],b=keys[Math.min(lo+1,keys.length-1)],blend=t>a.t&&b.t>a.t;
  if(!a.status.available||(blend&&(!b.status.available||b.frame!==a.frame+1||b.shot!==a.shot||b.t-a.t>.1))){reset(r);return {available:false};}
  const u=blend?(t-a.t)/(b.t-a.t):0;
  r.motion.restoreLengths();
  r.rig.quaternion.fromArray(a.body).slerp(Q(b.body),u);
  for(const [i,p] of r.parts.entries())for(const [j,bone] of p.bones.entries()){
   bone.quaternion.fromArray(a.limbs[i][j]).slerp(Q(b.limbs[i][j]),u).normalize();
  }
  for(const [i,h] of r.hands.entries()){
   const x=a.status.hands[i],y=blend?b.status.hands[i]:x;
   // Optional visual fade at observed/missing hand boundaries. It does not fill missing data.
   const f=u*u*(3-2*u),amount=clip.softHands?x.amount+(y.amount-x.amount)*f:(x.amount&&y.amount?1:0);
   const angles=clip.softHands&&x.amount!==y.amount?(x.amount?x.angles:y.angles):x.angles.map((v,j)=>v.map((n,k)=>n+(y.angles[j][k]-n)*u));
   h.applyJointPose(amount,angles);
  }
  r.rig.updateMatrixWorld(true);for(const p of r.parts)p.skin.skeleton.update();
  return {available:true,missing:[...new Set([...a.status.missing,...(blend?b.status.missing:[])])],frame:a.frame,alpha:u,
    root:'stationary_preview_only',contact:'uncalibrated',handShape:'existing_rounded_dynamic_hand'};
 }
 return {character,build,sample,reset};
}

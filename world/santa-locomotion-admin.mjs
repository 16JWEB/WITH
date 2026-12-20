// Santa V4: distance-based ground gait, with mesh-sole contact in bind space.
import {createFelixLocomotion} from './felix-locomotion-admin.mjs?v=santa-skeleton-alias-406';
import {humanGroundDashCycle,humanGroundDashFoot,solveHumanLeg} from './human-ground-dash.mjs';
export function createSantaLocomotion(T,{mesh,group,freshRig=false}){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),X=V().set(1,0,0);
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
 const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 const aliases=freshRig?{"\u8170": "Waist", "\u4e0b\u534a\u8eab": "Hips", "\u4e0a\u534a\u8eab": "Spine", "\u4e0a\u534a\u8eab2": "UpperChest", "\u982d": "Head", "\u9996": "Neck", "\u5de6\u8155": "UpperArmL", "\u5de6\u3072\u3058": "LowerArmL", "\u5de6\u624b\u9996": "wristL", "\u5de6\u8db3D": "ThighL", "\u5de6\u3072\u3056D": "ShinL", "\u5de6\u8db3\u9996D": "FootL", "\u5de6\u8db3\u5148EX": "ToeL", "\u53f3\u8155": "UpperArmR", "\u53f3\u3072\u3058": "LowerArmR", "\u53f3\u624b\u9996": "wristR", "\u53f3\u8db3D": "ThighR", "\u53f3\u3072\u3056D": "ShinR", "\u53f3\u8db3\u9996D": "FootR", "\u53f3\u8db3\u5148EX": "ToeR"}:{};
 const bone=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));const get=n=>{const b=bone.get(aliases[n]??n);if(!b)throw Error('Santa missing joint '+n);return b;};
 const [waist,hips,spine,chest,head]=['\u8170','\u4e0b\u534a\u8eab','\u4e0a\u534a\u8eab','\u4e0a\u534a\u8eab2','\u982d'].map(get);
 const baseY=group.position.y, g=mesh.geometry.attributes.position;
 const native=createFelixLocomotion(T,{mesh,group,dashAerial:'stock',boneAliases:aliases});
 const sides=['\u5de6','\u53f3'].map((s,i)=>({sign:i===0?1:-1,h:get(s+'\u8db3D'),k:get(s+'\u3072\u3056D'),f:get(s+'\u8db3\u9996D'),t:get(s+'\u8db3\u5148EX'),a:get(s+'\u8155'),e:get(s+'\u3072\u3058'),w:get(s+'\u624b\u9996')}));
 const controlled=[waist,hips,spine,chest,head,...sides.flatMap(s=>[s.h,s.k,s.f,s.t,s.a,s.e,s.w])];
 const bind=new Map(controlled.map(b=>[b,{q:b.quaternion.clone(),p:b.position.clone()}]));
 const pv=V(),sv=V(),qv=Q();
 const pos=b=>mesh.worldToLocal(b.getWorldPosition(V()));
 const axis=(b,c)=>c.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize().applyQuaternion(b.getWorldQuaternion(Q()).invert());
 mesh.updateWorldMatrix(true,true);mesh.geometry.computeBoundingBox();
 const bb=mesh.geometry.boundingBox, floor=bb.min.y,H=bb.max.y-floor;
 const front=Math.sign(sides.reduce((n,s)=>n+pos(s.t).z-pos(s.f).z,0))||1;
 for(const s of sides){
  s.restFoot=pos(s.f);s.restFootQ=mesh.getWorldQuaternion(Q()).invert().multiply(s.f.getWorldQuaternion(Q()));
  s.axes=[axis(s.h,s.k),axis(s.k,s.f),axis(s.a,s.e),axis(s.e,s.w)];
  s.L=pos(s.h).distanceTo(pos(s.k));s.M=pos(s.k).distanceTo(s.restFoot);
  s.sole=[];
  for(let i=0;i<g.count;i++){
   const u=pv.fromBufferAttribute(g,i);
   if(Math.sign(u.x)===Math.sign(s.restFoot.x)&&u.y<floor+.032*H)s.sole.push(u.clone().sub(s.restFoot));
  }
  if(!s.sole.length||Math.min(s.L,s.M)<.05*H)throw Error('Santa invalid foot geometry');
 }
 function aim(b,restAxis,target){
  b.updateWorldMatrix(true,false);
  const d=target.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());
  b.quaternion.multiply(Q().setFromUnitVectors(restAxis,d)).normalize();b.updateWorldMatrix(false,true);
 }
 const rotate=(b,x,y=0,z=0)=>b.quaternion.copy(bind.get(b).q).multiply(Q().setFromEuler(new T.Euler(x,y,z))).normalize();
 const rest=()=>{for(const [b,r] of bind){b.position.copy(r.p);b.quaternion.copy(r.q);}group.position.y=baseY;};
 function place(s,goal,pitch){
  const h=pos(s.h);
  const {knee,ankle}=solveHumanLeg(T,{hip:h,ankle:goal,thigh:s.L,shin:s.M,front,side:s.sign});
  aim(s.h,s.axes[0],knee.clone().sub(h));aim(s.k,s.axes[1],ankle.sub(knee));
  const t=mesh.getWorldQuaternion(Q()).multiply(Q().setFromAxisAngle(X,pitch)).multiply(s.restFootQ);
  s.f.quaternion.copy(s.f.parent.getWorldQuaternion(Q()).invert().multiply(t)).normalize();
  s.f.updateWorldMatrix(false,true);
 }
 let phase=0,amp=0,fast=0,groundBlend=1,wasGround=true,landingFrom=null,landingAge=0;
 function reset(){native.reset();rest();phase=amp=fast=0;wasGround=true;groundBlend=1;landingFrom=null;landingAge=0;group.updateWorldMatrix(true,true);}
 function update(dt,m={}){
  dt=clamp(Number(dt)||0,0,.05);
  const speed=Math.max(0,Number(m.speed)||0),ground=!m.blocked&&!m.air&&!m.dashJump;
  if(!ground){
   rest();native.update(dt,m);amp=fast=0;groundBlend=0;wasGround=false;return;
  }
  if(!wasGround){landingFrom=controlled.map(b=>b.quaternion.clone());landingAge=0;phase=0;native.reset();wasGround=true;}
  groundBlend=lerp(groundBlend,1,1-Math.exp(-15*dt));
  const active=speed>.09;
  if(!landingFrom&&!active&&amp<.001){rest();group.updateWorldMatrix(true,true);return;}
  amp=lerp(amp,active?1:0,1-Math.exp(-(active?11:13)*dt));
  fast=lerp(fast,m.dash?1:0,1-Math.exp(-9*dt));
  rest();group.updateWorldMatrix(true,true);
  const scale=mesh.getWorldScale(V()).y;
  // Width of one foot's support trajectory, in units of character height.
  // Spatial phase (rather than time only) keeps the grounded foot from sliding
  // forward when movement slows or gets blocked.
  const {stance,travel}=humanGroundDashCycle(H,fast);
  // Santa's available barefoot reach is narrower than the standard run profile.
  const stride=Math.min(travel,H*lerp(.300,.380,fast)),cycle=stride*scale/stance;
  if(active)phase=(phase+Math.min(speed*dt/Math.max(.001,cycle),.17))%1;
  const gain=amp*groundBlend,swing=Math.cos(phase*2*Math.PI);
  const stepPhase=(phase*2)%1,flightPhase=clamp((stepPhase-2*stance)/Math.max(.001,1-2*stance));
  const bodyFlight=stance<.5?Math.sin(Math.PI*flightPhase)**2*H*.012*fast*gain:0;
  const bodyDrop=H*(.027+.011*fast+.008*(.5+.5*Math.cos(phase*4*Math.PI)))*gain;
  const waistDrop=H*(.003+.007*(.5+.5*Math.cos(phase*4*Math.PI)))*gain;
  waist.position.y-=waistDrop;
  hips.position.y-=bodyDrop-waistDrop;
  rotate(hips,0,swing*.035*gain,-swing*.020*gain);
  rotate(spine,front*(.030+.090*fast)*gain,-swing*.036*gain,swing*.009*gain);
  rotate(chest,0,-swing*.025*gain);
  rotate(head,-front*.03*fast*gain);
  group.updateWorldMatrix(true,true);
  for(const [i,s] of sides.entries()){
   const {slide,lift:liftRatio,pitch:footPitch,armDrive}=humanGroundDashFoot(phase,i,fast);
   const lift=liftRatio*H,pitch=front*footPitch*gain;
   qv.setFromAxisAngle(X,pitch);
   let min=Infinity;for(const v of s.sole)min=Math.min(min,sv.copy(v).applyQuaternion(qv).y);
   const ankle=s.restFoot.clone();ankle.y=floor-min+lift*gain;ankle.z+=front*slide*stride*gain;
   place(s,ankle,pitch);
   if(gain>.001){
    const swingArm=lerp(-slide*.51,armDrive*.47,fast)*gain;
    const a=s.axes[2].clone().applyQuaternion(bind.get(s.a).q).add(V().set(s.sign*.045*gain,0,front*swingArm));
    const e=s.axes[3].clone().applyQuaternion(bind.get(s.e).q).add(V().set(s.sign*.025*gain,0,front*(swingArm+lerp(.14,.44,fast)*gain)));
    aim(s.a,s.axes[2],a);aim(s.e,s.axes[3],e);
   }
  }
  group.position.y=baseY+bodyFlight*group.scale.y;
  // Keep the torso and arms continuous across the air-to-ground handoff.
  // Legs continue to solve directly against the sole targets.
  if(landingFrom){
   landingAge+=dt;
   const w=smooth(landingAge/.14);
   for(const b of [waist,spine,chest,head,...sides.flatMap(s=>[s.a,s.e,s.w])]){
    b.quaternion.copy(landingFrom[controlled.indexOf(b)].clone().slerp(b.quaternion,w)).normalize();
   }
   if(w>=1)landingFrom=null;
  }
  group.updateWorldMatrix(true,true);
 }
 return {update,reset,dispose:reset};
}

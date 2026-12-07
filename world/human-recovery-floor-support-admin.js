// Offline support-shape experiment. Uses the already reviewed floor cue,
// not measured human joint coordinates. No runtime changes.
import {angularMetrics} from './human-recovery-floor-contact-admin.js';
export function buildFloorSupport(T,target,raw,apply,surface,palmHeight,{spread,drop}){
 const poses=raw.poses.slice(),{rate,stride,names}=raw;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),b=target.rig.bones;
 const pos=n=>n.getWorldPosition(V()),ori=n=>n.getWorldQuaternion(Q());
 const update=()=>{target.group.updateMatrixWorld(true);target.rig.skeleton.update();};
 const setWorld=(n,q)=>{n.quaternion.copy(ori(n.parent).invert().multiply(q)).normalize();n.updateMatrixWorld(true);};
 const align=(n,ch,goal)=>{const a=pos(ch).sub(pos(n)),z=goal.clone().sub(pos(n));if(a.lengthSq()>1e-10&&z.lengthSq()>1e-10)setWorld(n,Q().setFromUnitVectors(a.normalize(),z.normalize()).multiply(ori(n)));};
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const start=13.48,end=14.30;
 for(let i=Math.ceil(start*rate);i<=Math.floor(end*rate);i++){
  const t=i/rate,w=ease((t-start)/.30)*ease((end-t)/.30);if(w<1e-8)continue;
  apply(t);
  // Horizontal direction follows the actual left/right shoulder separation.
  const side=pos(b.upperArmR).sub(pos(b.upperArmL));side.y=0;if(side.lengthSq()<1e-8)continue;side.normalize();
  const baseline=surface();
  for(const s of ['L','R']){
   const U=b['upperArm'+s],E=b['forearm'+s],H=b['hand'+s],nodes=[U,E,H],saved=nodes.map(n=>n.quaternion.clone());
   const origin=pos(U),elbow=pos(E),hand=pos(H),hq=ori(H),l1=origin.distanceTo(elbow),l2=elbow.distanceTo(hand);
   const y=palmHeight(s);
   // One smooth envelope, no frame-dependent binary contact snap.
   const goal=hand.clone().addScaledVector(side,(s==='R'?1:-1)*spread*w);goal.y-=Math.min(drop,Math.max(0,y-.005))*w;
   const dir=goal.clone().sub(origin),dist=dir.length();if(dist<1e-8)continue;dir.divideScalar(dist);
   const reach=Math.max(Math.abs(l1-l2)+.003,Math.min(l1+l2-.003,dist)),tip=origin.clone().addScaledVector(dir,reach);
   const pole=elbow.clone().sub(origin);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-8)continue;pole.normalize();
   const a=(l1*l1-l2*l2+reach*reach)/(2*reach),mid=origin.clone().addScaledVector(dir,a).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-a*a)));
   align(U,E,mid);align(E,H,tip);setWorld(H,hq);update();
   // The candidate is scored as a whole, never accepted frame by frame.
   // Keep changes bounded by blending all three local joints together.
   const goals=nodes.map(n=>n.quaternion.clone()),max=Math.max(...goals.map((q,k)=>q.angleTo(saved[k]))),gain=Math.min(1,35*Math.PI/180/Math.max(max,1e-9));
   nodes.forEach((n,k)=>n.quaternion.copy(saved[k]).slerp(goals[k],gain).normalize());update();
   for(const n of nodes){const k=names.indexOf(n.name);if(k<0)throw Error('missing '+n.name);n.quaternion.toArray(poses,i*stride+k*10+3);}
  }
 }
 return {...raw,mode:'v4floor-support-evidence',poses,floor:raw.floor.slice()};
}
